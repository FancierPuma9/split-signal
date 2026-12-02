import type { PuzzleClientProps } from '@split-signal/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useHoldRepeat } from '../lib/useHoldRepeat';
import styles from './client.module.css';
import { BUDGET_MS } from './manifest';
import type { Action, Dir, NavigatorView, TalkView, WalkerView, View } from './types';

type Timer = PuzzleClientProps<View, Action>['timer'];

const TILE = 20;
const FLOOR_NAMES = ['Ground floor', 'First floor', 'Second floor'];
const floorName = (f: number) => FLOOR_NAMES[f] ?? `Floor ${f}`;

const FILL: Record<string, string> = {
  '#': '#14161c',
  '.': '#3a404d',
  ',': '#56607a',
  '+': '#a0714f',
  '^': '#3a404d',
  v: '#3a404d',
  E: '#2e7d4f',
};

export default function Airtime({ view, send, timer }: PuzzleClientProps<View, Action>) {
  return view.role === 'navigator' ? (
    <Navigator view={view} send={send} timer={timer} />
  ) : (
    <Walker view={view} send={send} timer={timer} />
  );
}

/** Airtime left right now: counts down locally while the mic is open. Display only. */
function leftNow(talk: TalkView, timer: Timer): number {
  if (talk.since === null) return talk.leftMs;
  const elapsed = timer.totalMs - timer.remainingMs;
  return Math.max(0, talk.leftMs - Math.max(0, elapsed - talk.since));
}

const seconds = (ms: number) => Math.ceil(ms / 1000);

/**
 * Push-to-talk: hold the button (or T on a keyboard) to open your mic. The server opens and closes
 * it, and shuts it when your 30 seconds are gone.
 */
function TalkBar({
  talk,
  partner,
  send,
  timer,
}: {
  talk: { me: TalkView; partner: TalkView };
  partner: string;
  send: (action: Action) => void;
  timer: Timer;
}) {
  const [holding, setHolding] = useState(false);
  const held = useRef(false);
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });
  const press = useCallback(() => {
    if (held.current) return;
    held.current = true;
    setHolding(true);
    sendRef.current({ type: 'talk', on: true });
  }, []);
  const release = useCallback(() => {
    if (!held.current) return;
    held.current = false;
    setHolding(false);
    sendRef.current({ type: 'talk', on: false });
  }, []);

  // T to talk on a keyboard. Letting go anywhere, or leaving the tab, closes the mic.
  useEffect(() => {
    const isT = (e: KeyboardEvent) =>
      (e.key === 't' || e.key === 'T') &&
      !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement);
    const down = (e: KeyboardEvent) => {
      if (!isT(e)) return;
      e.preventDefault();
      if (!e.repeat) press();
    };
    const up = (e: KeyboardEvent) => {
      if (isT(e)) release();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
      release();
    };
  }, [press, release]);

  const mine = leftNow(talk.me, timer);
  const theirs = leftNow(talk.partner, timer);
  const live = talk.me.since !== null;
  const out = mine <= 0 && !live;
  const partnerLive = talk.partner.since !== null;

  return (
    <div className={styles.talk}>
      <button
        className={`${styles.talkButton} ${live ? styles.talkLive : ''}`}
        disabled={out}
        aria-pressed={live || holding}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          try {
            // Keeps the release coming here even if the finger slides off the button.
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Synthetic events have no active pointer; the hold still works without capture.
          }
          press();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onContextMenu={(e) => e.preventDefault()}
      >
        {out
          ? '🤐 Out of airtime'
          : live
            ? `🎙 Talking… ${seconds(mine)}s left`
            : holding
              ? '🎙 Opening your mic…'
              : `🎙 Hold to talk · ${seconds(mine)}s`}
      </button>
      <div className={styles.meters}>
        <Meter label="You" ms={mine} live={live} />
        <Meter label={partner} ms={theirs} live={partnerLive} />
      </div>
      <p className={styles.talkHint}>
        {partnerLive
          ? `${partner} is talking`
          : out
            ? theirs > 0
              ? `You're out of talk. ${partner} can still talk.`
              : 'No talk left for either of you.'
            : 'Hold the button, or T on a keyboard'}
      </p>
    </div>
  );
}

function Meter({ label, ms, live }: { label: string; ms: number; live: boolean }) {
  return (
    <div className={`${styles.meter} ${live ? styles.meterLive : ''}`}>
      <span>
        {live ? '🎙 ' : ''}
        {label}: {seconds(ms)}s
      </span>
      <span className={styles.meterTrack} aria-hidden="true">
        <span style={{ width: `${(ms / BUDGET_MS) * 100}%` }} />
      </span>
    </div>
  );
}

function Navigator({
  view,
  send,
  timer,
}: {
  view: NavigatorView;
  send: (action: Action) => void;
  timer: Timer;
}) {
  return (
    <div className={styles.root}>
      <p className={styles.hint}>
        Guide the Walker to each objective in order, then back to the exit.
        {view.walker ? '' : " You can't see them: ask where they are."}
      </p>
      <TalkBar talk={view.talk} partner="Walker" send={send} timer={timer} />
      <div className={styles.floors}>
        {view.floors.map((rows, f) => (
          <figure key={f} className={styles.floor}>
            <figcaption>{floorName(f)}</figcaption>
            <svg
              viewBox={`0 0 ${rows[0]!.length * TILE} ${rows.length * TILE}`}
              role="img"
              aria-label={`Map of the ${floorName(f).toLowerCase()}`}
            >
              {rows.map((row, y) =>
                [...row].map((t, x) => (
                  <rect
                    key={`${x}:${y}`}
                    x={x * TILE}
                    y={y * TILE}
                    width={TILE}
                    height={TILE}
                    fill={FILL[t]}
                  />
                )),
              )}
              {rows.map((row, y) =>
                [...row].map((t, x) =>
                  t === '^' || t === 'v' || t === 'E' ? (
                    <text
                      key={`s${x}:${y}`}
                      x={x * TILE + TILE / 2}
                      y={y * TILE + TILE * 0.72}
                      className={styles.mark}
                    >
                      {t === '^' ? '▲' : t === 'v' ? '▼' : 'EXIT'}
                    </text>
                  ) : null,
                ),
              )}
              {view.rooms
                .filter((r) => r.floor === f)
                .map((r) => (
                  <text
                    key={r.name}
                    x={r.x * TILE + 3}
                    y={r.y * TILE + 9}
                    className={styles.roomName}
                  >
                    {r.name}
                  </text>
                ))}
              {view.objectives.map((o, i) =>
                o.floor === f ? (
                  <g
                    key={i}
                    className={o.done ? styles.done : i === view.current ? styles.current : ''}
                  >
                    <circle cx={o.x * TILE + TILE / 2} cy={o.y * TILE + TILE / 2} r={TILE * 0.42} />
                    <text x={o.x * TILE + TILE / 2} y={o.y * TILE + TILE * 0.68}>
                      {o.done ? '✓' : i + 1}
                    </text>
                  </g>
                ) : null,
              )}
              {view.walker?.floor === f && (
                <circle
                  className={styles.walkerDot}
                  cx={view.walker.x * TILE + TILE / 2}
                  cy={view.walker.y * TILE + TILE / 2}
                  r={TILE * 0.3}
                />
              )}
            </svg>
          </figure>
        ))}
      </div>
      <Objectives items={view.objectives} current={view.current} numbered />
    </div>
  );
}

function Objectives({
  items,
  current,
  numbered,
}: {
  items: Array<{ label: string; done: boolean }>;
  current: number;
  numbered?: boolean;
}) {
  const allDone = current >= items.length;
  return (
    <ol className={styles.objectives}>
      {items.map((o, i) => (
        <li key={i} className={o.done ? styles.doneItem : i === current ? styles.currentItem : ''}>
          {numbered ? `${i + 1}. ` : ''}
          {o.label}
          {o.done && ' ✓'}
        </li>
      ))}
      <li className={allDone ? styles.currentItem : ''}>Get back out</li>
    </ol>
  );
}

const TILE_CLASS: Record<string, string | undefined> = {
  '#': styles.wall,
  '.': styles.corridor,
  ',': styles.roomFloor,
  '+': styles.door,
  '^': styles.corridor,
  v: styles.corridor,
  E: styles.exit,
};

const KEYS: Record<string, 'n' | 's' | 'e' | 'w'> = {
  ArrowUp: 'n',
  ArrowDown: 's',
  ArrowLeft: 'w',
  ArrowRight: 'e',
  w: 'n',
  s: 's',
  a: 'w',
  d: 'e',
  W: 'n',
  S: 's',
  A: 'w',
  D: 'e',
};
/** Held keys repeat at this pace. */
const REPEAT_MS = 150;

function Walker({
  view,
  send,
  timer,
}: {
  view: WalkerView;
  send: (action: Action) => void;
  timer: Timer;
}) {
  const use = (): Action | null =>
    view.canInteract
      ? { type: 'interact' }
      : view.stairs
        ? { type: 'move', dir: view.stairs }
        : null;
  const useAction = use();

  // Keyboard: arrows or WASD to move, E, Enter or Space to use.
  const latest = useRef({ send, useAction });
  useEffect(() => {
    latest.current = { send, useAction };
  });
  useEffect(() => {
    let last = 0;
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const dir = KEYS[e.key];
      if (dir) {
        e.preventDefault();
        const now = performance.now();
        if (now - last < REPEAT_MS) return;
        last = now;
        latest.current.send({ type: 'move', dir });
      } else if (e.key === 'e' || e.key === 'E' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat && latest.current.useAction) latest.current.send(latest.current.useAction);
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  const move = (dir: Dir) => send({ type: 'move', dir });
  // Held pads repeat at the same pace as held keys.
  const hold = useHoldRepeat(REPEAT_MS);

  return (
    <div className={styles.root}>
      <p className={styles.hint}>
        {floorName(view.floor)}
        {view.floors > 1 ? ` of ${view.floors}` : ''}
        {view.room ? ` · ${view.room}` : ' · corridor'}
      </p>
      <div className={styles.fog} role="img" aria-label="What you can see">
        {view.around.map((row, dy) =>
          [...row].map((t, dx) => {
            const thing = view.things.find((o) => o.dx === dx - 1 && o.dy === dy - 1);
            const centre = dx === 1 && dy === 1;
            return (
              <div key={`${dx}:${dy}`} className={`${styles.cell} ${TILE_CLASS[t] ?? ''}`}>
                {t === '^' && <span className={styles.sign}>▲ stairs up</span>}
                {t === 'v' && <span className={styles.sign}>▼ stairs down</span>}
                {t === 'E' && <span className={styles.sign}>EXIT</span>}
                {thing && (
                  <span className={thing.current ? styles.thingCurrent : styles.thing}>
                    {thing.icon}
                  </span>
                )}
                {centre && <span className={styles.me}>🧍</span>}
              </div>
            );
          }),
        )}
      </div>
      <div className={styles.controls}>
        <div className={styles.dpad}>
          <button
            className={`${styles.pad} ${styles.up}`}
            aria-label="North"
            {...hold(() => move('n'))}
          >
            ▲
          </button>
          <button
            className={`${styles.pad} ${styles.left}`}
            aria-label="West"
            {...hold(() => move('w'))}
          >
            ◀
          </button>
          <button
            className={`${styles.pad} ${styles.right}`}
            aria-label="East"
            {...hold(() => move('e'))}
          >
            ▶
          </button>
          <button
            className={`${styles.pad} ${styles.down}`}
            aria-label="South"
            {...hold(() => move('s'))}
          >
            ▼
          </button>
        </div>
        <button
          className={styles.use}
          disabled={!useAction}
          onClick={() => useAction && send(useAction)}
        >
          {view.canInteract
            ? 'Do it'
            : view.stairs === 'up'
              ? 'Go up'
              : view.stairs === 'down'
                ? 'Go down'
                : 'Use'}
        </button>
      </div>
      <TalkBar talk={view.talk} partner="Navigator" send={send} timer={timer} />
      <Objectives items={view.objectives} current={view.current} />
    </div>
  );
}
