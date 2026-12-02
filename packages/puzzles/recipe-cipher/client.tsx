import type { PuzzleClientProps } from '@split-signal/shared';
import { useEffect, useRef, useState } from 'react';
import { GlyphSvg } from '../lib/GlyphSvg';
import { playSound } from '../lib/sounds';
import styles from './client.module.css';
import { preppedName } from './recipe';
import {
  HEATS,
  PREP_MS,
  type Action,
  type Glyph,
  type Item,
  type LogEntry,
  type View,
} from './types';

type Props = PuzzleClientProps<View, Action>;
type Kind = LogEntry['kind'];

const ICONS: Record<Kind, string> = {
  prep: '🔪',
  discard: '🗑️',
  heat: '🔥',
  add: '🍳',
  stir: '🥄',
  plate: '🍽️',
};

/** What the cook hears for each right step (a wrong one buzzes). */
const SOUNDS: Partial<Record<Kind, string>> = {
  heat: 'TICK',
  add: 'SPLAT',
  stir: 'WHOOSH',
  plate: 'DING',
  prep: 'TICK',
};

export default function RecipeCipher({ view, send, timer }: Props) {
  const glyphById = new Map(view.glyphs.map((g) => [g.id, g]));
  const roundElapsed = timer.totalMs - timer.remainingMs;
  // Only what happens after this screen opened animates (not the log you join to).
  const [openedAt] = useState(() => view.log.at(-1)?.id ?? 0);
  const latest = view.log.at(-1);
  const fresh = latest && latest.id > openedAt ? latest : null;
  useCookSounds(fresh, view.stove !== null);

  return (
    <div className={styles.root}>
      <Progress view={view} />
      {!view.stove && <KitchenLog log={view.log} since={openedAt} />}
      <div className={styles.panels}>
        {view.lines && (
          <Instructions
            lines={view.lines}
            glyphById={glyphById}
            progress={view.progress}
            totalSteps={view.totalSteps}
          />
        )}
        {view.key && <Key entries={view.key} glyphById={glyphById} />}
        {view.prep && <Prep view={view} send={send} now={roundElapsed} since={openedAt} />}
        {view.stove && <Stove view={view} send={send} now={roundElapsed} since={openedAt} />}
      </div>
    </div>
  );
}

/** The newest entry from one station, if it happened since the screen opened. */
function newest(log: LogEntry[], station: LogEntry['station'], since: number) {
  const entry = log.findLast((e) => e.station === station);
  return entry && entry.id > since ? entry : null;
}

/** The cook hears every stove action land (and feels a wrong one, on phones that can buzz). */
function useCookSounds(fresh: LogEntry | null, isCook: boolean) {
  const played = useRef(fresh?.id ?? 0);
  useEffect(() => {
    if (!isCook || !fresh || fresh.id <= played.current) return;
    played.current = fresh.id;
    if (!fresh.ok) {
      playSound('BUZZ', 0.5);
      navigator.vibrate?.(200);
      return;
    }
    // A new item on the tray gets a quiet tick; the cook's own steps are louder.
    const sound = fresh.station === 'stove' ? SOUNDS[fresh.kind] : SOUNDS.prep;
    if (sound) playSound(sound, fresh.station === 'stove' ? 0.6 : 0.3);
  }, [fresh, isCook]);
}

function Progress({ view }: { view: View }) {
  return (
    <div className={styles.progressBox}>
      <p className={styles.progress}>
        {view.solved
          ? 'Dish served!'
          : `Cooking: ${view.progress} of ${view.totalSteps} steps done`}
        {view.mistakes > 0 && ` · ${view.mistakes} mistake${view.mistakes === 1 ? '' : 's'}`}
      </p>
      <ol className={styles.pips} aria-hidden="true">
        {Array.from({ length: view.totalSteps }, (_, i) => (
          <li
            key={i}
            className={
              i < view.progress ? styles.pipDone : i === view.progress ? styles.pipNext : ''
            }
          />
        ))}
      </ol>
    </div>
  );
}

/** The latest things the prep station and the cook did, newest first. */
function KitchenLog({ log, since, limit = 4 }: { log: LogEntry[]; since: number; limit?: number }) {
  const latest = log.at(-1);
  return (
    <section className={styles.log} aria-label="Kitchen log">
      {log.length === 0 ? (
        <p className={styles.hint}>
          Nothing has happened in the kitchen yet. Every prep and stove action shows up here.
        </p>
      ) : (
        <ol role="log" aria-live="polite">
          {[...log]
            .reverse()
            .slice(0, limit)
            .map((entry) => (
              <li
                key={entry.id}
                className={[
                  styles.entry,
                  !entry.ok ? styles.entryBad : entry.station === 'stove' ? styles.entryOk : '',
                  entry === latest && entry.id > since ? styles.entryNew : '',
                ].join(' ')}
              >
                <span className={styles.entryIcon} aria-hidden="true">
                  {entry.ok ? ICONS[entry.kind] : '💨'}
                </span>
                <span>
                  <span className={styles.station}>
                    {entry.station === 'stove' ? 'Cook' : 'Prep'}
                  </span>{' '}
                  {entry.ok && entry.station === 'stove' && '✓ '}
                  {entry.text}
                </span>
              </li>
            ))}
        </ol>
      )}
    </section>
  );
}

function Instructions({
  lines,
  glyphById,
  progress,
  totalSteps,
}: {
  lines: string[][];
  glyphById: Map<string, Glyph>;
  progress: number;
  totalSteps: number;
}) {
  // Pencilled-in guesses: pick a glyph, type a letter. Kept on this device only.
  const [guesses, setGuesses] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  // The prep lines come first; each line after them is one cooking step, in order.
  const prepLines = lines.length - totalSteps;

  const note = (letter: string) => {
    if (!selected) return;
    setGuesses((g) => ({ ...g, [selected]: letter }));
    setSelected(null);
  };

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[a-z]$/i.test(e.key)) {
        setGuesses((g) => ({ ...g, [selected]: e.key.toLowerCase() }));
        setSelected(null);
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        setGuesses((g) => ({ ...g, [selected]: '' }));
        setSelected(null);
      } else if (e.key === 'Escape') {
        setSelected(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  return (
    <section className={styles.panel}>
      <h4>The recipe</h4>
      <p className={styles.hint}>
        Only you can see this. Describe the glyphs to whoever has the key. Tap a glyph, then a
        letter, to note your guess. Cooking lines get a ✓ once the cook has done them.
      </p>
      <ol className={styles.lines}>
        {lines.map((line, i) => {
          const step = i - prepLines;
          const done = step >= 0 && step < progress;
          const next = step >= 0 && step === progress;
          return (
            <li
              key={i}
              className={`${styles.line} ${done ? styles.lineDone : ''} ${next ? styles.lineNext : ''}`}
            >
              {line.map((id, j) =>
                id === ' ' ? (
                  <span key={j} className={styles.gap} />
                ) : (
                  <button
                    key={j}
                    className={`${styles.glyphButton} ${selected === id ? styles.selected : ''}`}
                    onClick={() => setSelected(selected === id ? null : id)}
                    aria-label={`Glyph${guesses[id] ? `, noted as ${guesses[id]}` : ''}`}
                  >
                    <GlyphSvg glyph={glyphById.get(id)} />
                    <span className={styles.guess}>{guesses[id] ?? ''}</span>
                  </button>
                ),
              )}
              {done && (
                <span className={styles.lineMark} aria-label="done">
                  ✓
                </span>
              )}
              {next && <span className={styles.lineMark}>← next</span>}
            </li>
          );
        })}
      </ol>
      {selected && (
        // On-screen letters, so noting works without a keyboard (phones). Typing works too.
        <div className={styles.letterPicker} role="group" aria-label="Note a letter">
          {[...'abcdefghijklmnopqrstuvwxyz'].map((letter) => (
            <button key={letter} onClick={() => note(letter)}>
              {letter}
            </button>
          ))}
          <button className={styles.pickerWide} onClick={() => note('')}>
            Clear
          </button>
          <button className={styles.pickerWide} onClick={() => setSelected(null)}>
            Cancel
          </button>
        </div>
      )}
    </section>
  );
}

function Key({
  entries,
  glyphById,
}: {
  entries: Array<{ glyph: string; letter: string }>;
  glyphById: Map<string, Glyph>;
}) {
  return (
    <section className={styles.panel}>
      <h4>The key</h4>
      <p className={styles.hint}>
        Only you have this. Match the glyphs your teammate describes to letters.
      </p>
      <div className={styles.key}>
        {entries.map((entry) => (
          <div key={entry.glyph} className={styles.keyCell}>
            <GlyphSvg glyph={glyphById.get(entry.glyph)} size={34} />
            <span className={styles.keyLetter}>{entry.letter}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

type StationProps = { view: View; send: Props['send']; now: number; since: number };

function Prep({ view, send, now, since }: StationProps) {
  const prep = view.prep;
  if (!prep) return null;
  const busy = now < prep.lockedUntil;
  const full = prep.tray.length >= prep.trayLimit;
  const last = newest(view.log, 'prep', since);
  const made = last?.kind === 'prep' ? last.item : undefined;
  return (
    <section className={styles.panel}>
      <h4>Prep station</h4>
      <p className={styles.hint}>
        Prep ingredients the way the recipe says; they go straight to the cook&apos;s tray (holds{' '}
        {prep.trayLimit}).
      </p>
      <div className={styles.pantry}>
        {prep.pantry.map(({ ingredient, methods }) => (
          <div key={ingredient} className={styles.ingredient}>
            <span className={styles.ingredientName}>{ingredient}</span>
            {methods.map((method) => {
              const lit = made?.ingredient === ingredient && made.method === method;
              return (
                <button
                  key={lit ? `${method}-${last?.id}` : method}
                  className={`secondary ${styles.small} ${lit ? styles.litOk : ''}`}
                  disabled={busy || full || view.solved}
                  onClick={() => send({ type: 'prep', ingredient, method })}
                >
                  {method}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {busy && (
        <div className={styles.knife} role="status">
          <span
            key={prep.lockedUntil}
            className={styles.knifeBar}
            style={{ animationDuration: `${PREP_MS}ms` }}
          />
          <span className={styles.knifeLabel}>
            {made ? `✓ ${preppedName(made)} sent to the tray` : 'Chopping…'}
          </span>
        </div>
      )}
      {full && !busy && <p className={styles.hint}>The tray is full: the cook needs to use it.</p>}
      <Tray items={prep.tray} send={send} />
    </section>
  );
}

function Tray({
  items,
  send,
  onAdd,
  addDisabled = false,
}: {
  items: Item[];
  send: Props['send'];
  onAdd?: (item: Item) => void;
  addDisabled?: boolean;
}) {
  if (items.length === 0) return <p className={styles.hint}>The tray is empty.</p>;
  return (
    <ul className={styles.tray} aria-label="Tray">
      {items.map((item) => (
        <li key={item.id} className={styles.item}>
          {preppedName(item)}
          {onAdd && (
            <button className={styles.small} disabled={addDisabled} onClick={() => onAdd(item)}>
              Add
            </button>
          )}
          <button
            className={`secondary ${styles.small}`}
            onClick={() => send({ type: 'discard', itemId: item.id })}
            aria-label={`Throw away ${preppedName(item)}`}
          >
            ✕
          </button>
        </li>
      ))}
    </ul>
  );
}

/** What each stove button says for a moment after it's pressed. */
const DONE: Partial<Record<Kind, string>> = { stir: 'Stirred!', plate: 'Plated!' };

function Stove({ view, send, now, since }: StationProps) {
  const stove = view.stove;
  if (!stove) return null;
  const smoky = now < stove.lockedUntil;
  const disabled = smoky || view.solved;
  const last = newest(view.log, 'stove', since);
  const lit = (kind: Kind) => (last?.kind === kind ? (last.ok ? styles.litOk : styles.litBad) : '');
  // Re-keyed per action so its animation plays again.
  const again = (name: string, kind: Kind) => (last?.kind === kind ? `${name}-${last.id}` : name);

  const motion = !last
    ? ''
    : !last.ok
      ? styles.shake
      : last.kind === 'stir'
        ? styles.swirl
        : last.kind === 'plate'
          ? styles.served
          : '';
  const flames = HEATS.indexOf(stove.heat);

  const action = (kind: 'stir' | 'plate', label: string, extra = '') => (
    <button
      key={again(kind, kind)}
      className={`${styles.stoveButton} ${extra} ${lit(kind)}`}
      disabled={disabled}
      onClick={() => send({ type: kind })}
    >
      <span className={styles.buttonLabel}>{label}</span>
      {last?.kind === kind && (
        <span className={styles.buttonFlash} aria-hidden="true">
          {last.ok ? `✓ ${DONE[kind]}` : '💨 Not yet!'}
        </span>
      )}
    </button>
  );

  return (
    <section className={styles.panel}>
      <h4>Stove</h4>
      <p className={styles.hint}>
        Follow the steps in order. A wrong step fills the kitchen with smoke for a few seconds.
      </p>
      <div className={styles.heat} role="group" aria-label="Heat">
        {HEATS.map((level) => {
          const on = stove.heat === level;
          return (
            <button
              key={on ? again(level, 'heat') : level}
              className={`${styles.small} ${on ? styles.heatOn : 'secondary'} ${on ? lit('heat') : ''}`}
              disabled={disabled}
              aria-pressed={on}
              onClick={() => send({ type: 'heat', level })}
            >
              {level}
            </button>
          );
        })}
      </div>
      <div className={styles.stoveTop}>
        <div className={`${styles.pan} ${flames > 0 ? styles.hot : ''}`} aria-label="Pan">
          <div key={last?.id ?? 0} className={`${styles.contents} ${motion}`}>
            {stove.pan.length === 0 ? (
              <span className={styles.empty}>empty pan</span>
            ) : (
              stove.pan.map((item, i) => (
                <span
                  key={item.id}
                  className={`${styles.food} ${
                    last?.kind === 'add' && last.ok && i === stove.pan.length - 1
                      ? styles.dropIn
                      : ''
                  }`}
                >
                  {preppedName(item)}
                </span>
              ))
            )}
          </div>
          {last?.ok && last.kind === 'stir' && (
            <span key={`spoon-${last.id}`} className={styles.spoon} aria-hidden="true">
              🥄
            </span>
          )}
          {last && !last.ok && (
            <span key={`puff-${last.id}`} className={styles.puff} aria-hidden="true">
              💨
            </span>
          )}
          {/* Inside the pan, so nothing below jumps while the smoke clears. */}
          {smoky && (
            <div className={styles.smoke} role="status">
              Smoke! Wrong step.
              <br />
              Stove back in {Math.ceil((stove.lockedUntil - now) / 1000)}s
            </div>
          )}
        </div>
        <div
          key={again('flames', 'heat')}
          className={`${styles.flames} ${last?.kind === 'heat' ? styles.flare : ''}`}
          aria-label={`Heat: ${stove.heat}`}
        >
          {flames === 0 ? (
            <span className={styles.off}>burner off</span>
          ) : (
            Array.from({ length: flames }, (_, i) => (
              <span key={i} className={styles.flame} style={{ animationDelay: `${i * 0.15}s` }}>
                🔥
              </span>
            ))
          )}
        </div>
      </div>
      <Tray
        items={stove.tray}
        send={send}
        onAdd={(item) => send({ type: 'add', itemId: item.id })}
        addDisabled={disabled}
      />
      <div className={styles.actions}>
        {action('stir', 'Stir', 'secondary')}
        {action('plate', 'Plate it')}
      </div>
      <KitchenLog log={view.log} since={since} limit={3} />
    </section>
  );
}
