import type { ClipDelivery, PuzzleClientProps } from '@split-signal/shared';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { playClip, type Playback } from '../lib/audio';
import { RecordButton } from '../lib/RecordButton';
import styles from './client.module.css';
import type { Action, PickerView, RevealView, View } from './types';

type Props = PuzzleClientProps<View, Action>;
type NameOf = (id: string | undefined) => string;

export default function PassItOn({ view, send, clips, team, me }: Props) {
  const nameOf: NameOf = (id) =>
    id === me.id ? 'You' : (team.players.find((p) => p.id === id)?.name ?? 'Someone');
  const phrase = view.role === 'reveal' ? 0 : view.phraseNumber;
  const incoming = useClipsSince(phrase, clips?.incoming ?? []);
  if (view.role === 'reveal') return <Reveal view={view} />;

  const at = view.chain.indexOf(me.id);
  const prev = view.chain[at - 1];
  const next = view.chain[at + 1];
  const picker = view.chain.at(-1);
  const record = clips && (
    <RecordButton
      recording={clips.recording}
      maxSeconds={5}
      onRecord={() => void clips.record()}
      onStop={clips.stop}
    />
  );

  return (
    <div className={styles.root}>
      <p className={styles.score}>
        Phrase {view.phraseNumber} · {view.right} right · {view.misses} wrong ·{' '}
        <strong>
          {view.points} {Math.abs(view.points) === 1 ? 'point' : 'points'}
        </strong>
      </p>
      {view.last && (
        <p key={view.phraseNumber} className={styles.flash} role="status">
          ✓ Got it: “{view.last.phrase}”{view.last.wrong > 0 && ` (after ${view.last.wrong} wrong)`}
          . The line moves along.
        </p>
      )}
      <Line chain={view.chain} me={me.id} nameOf={nameOf} />

      {view.role === 'source' && (
        <section className={styles.panel}>
          <span className={styles.label}>Your phrase</span>
          <p className={styles.phrase}>“{view.phrase}”</p>
          <p className={styles.note}>
            Hold the button and say it for <strong>{nameOf(next)}</strong>. It reaches them chopped
            into pieces and shuffled, so speak slowly and clearly. You can send it again.
          </p>
          {record}
          {view.wrongNow > 0 && (
            <p className={styles.warn}>
              {nameOf(picker)} has guessed wrong {view.wrongNow}{' '}
              {view.wrongNow === 1 ? 'time' : 'times'}. Send it again?
            </p>
          )}
        </section>
      )}

      {view.role === 'relay' && (
        <section className={styles.panel}>
          <p className={styles.note}>
            Listen to <strong>{nameOf(prev)}</strong> (it arrives scrambled), work out the phrase,
            then record it for <strong>{nameOf(next)}</strong>.
          </p>
          <Incoming clips={incoming} nameOf={nameOf} />
          {record}
          {view.wrongNow > 0 && (
            <p className={styles.warn}>
              {nameOf(picker)} has guessed wrong {view.wrongNow}{' '}
              {view.wrongNow === 1 ? 'time' : 'times'}.
            </p>
          )}
        </section>
      )}

      {view.role === 'picker' && (
        <Picker view={view} send={send} prev={nameOf(prev)}>
          <Incoming clips={incoming} nameOf={nameOf} />
        </Picker>
      )}
    </div>
  );
}

/** Clips received since the current phrase started; older ones belong to earlier phrases. */
function useClipsSince(phrase: number, clips: ClipDelivery[]): ClipDelivery[] {
  const [since, setSince] = useState({ phrase, afterId: 0 });
  if (since.phrase !== phrase) setSince({ phrase, afterId: clips.at(-1)?.id ?? 0 });
  return clips.filter((c) => c.id > since.afterId);
}

/** The line of players, first to last, with you marked. */
function Line({ chain, me, nameOf }: { chain: string[]; me: string; nameOf: NameOf }) {
  return (
    <ol className={styles.line} aria-label="The line">
      {chain.map((id, i) => [
        i > 0 && (
          <li key={`to-${id}`} className={styles.arrow} aria-hidden="true">
            →
          </li>
        ),
        <li key={id} className={`${styles.player} ${id === me ? styles.me : ''}`}>
          <span className={styles.who}>{nameOf(id)}</span>
          <small>
            {i === 0 ? 'sees the phrase' : i === chain.length - 1 ? 'picks' : 'passes it on'}
          </small>
        </li>,
      ])}
    </ol>
  );
}

function Picker({
  view,
  send,
  prev,
  children,
}: {
  view: PickerView;
  send: Props['send'];
  prev: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.panel}>
      <p className={styles.note}>
        Listen to <strong>{prev}</strong> (it arrives scrambled), then pick the phrase:{' '}
        <strong>+1</strong> if you&apos;re right, <strong>-1</strong> for each wrong guess.
      </p>
      {children}
      <ol className={styles.options}>
        {view.options.map((option, i) => {
          const wrong = view.wrong.includes(i);
          return (
            <li key={option}>
              <button
                className={`${styles.option} ${wrong ? styles.wrong : ''}`}
                disabled={wrong}
                onClick={() => send({ type: 'pick', option: i })}
              >
                {option}
              </button>
            </li>
          );
        })}
      </ol>
      {view.wrongNow > 0 && (
        <p className={styles.warn} role="status">
          Wrong{view.wrongNow > 1 ? ` ${view.wrongNow} times` : ''}: -{view.wrongNow}.
        </p>
      )}
    </section>
  );
}

/** Plays each new clip as it arrives, and lets you hear recent ones again. */
function Incoming({ clips, nameOf }: { clips: ClipDelivery[]; nameOf: NameOf }) {
  const heard = useRef(clips.at(-1)?.id ?? 0);
  const current = useRef<Playback | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);

  const play = useCallback(async (clip: ClipDelivery) => {
    current.current?.stop();
    const playback = await playClip(clip);
    if (!playback) return;
    current.current = playback;
    setPlaying(clip.id);
    await playback.done;
    if (current.current === playback) {
      current.current = null;
      setPlaying(null);
    }
  }, []);

  useEffect(() => {
    const latest = clips.at(-1);
    if (!latest || latest.id <= heard.current) return;
    heard.current = latest.id;
    const start = setTimeout(() => void play(latest).catch(() => {}), 0);
    return () => clearTimeout(start);
  }, [clips, play]);

  useEffect(() => () => current.current?.stop(), []);

  if (clips.length === 0) return <p className={styles.waiting}>Waiting for a clip…</p>;
  return (
    <ol className={styles.clips} reversed>
      {[...clips]
        .reverse()
        .slice(0, 5)
        .map((clip) => (
          <li key={clip.id}>
            <span>From {nameOf(clip.from)}</span>
            <button
              className="secondary"
              onClick={() => void play(clip).catch(() => {})}
              disabled={playing === clip.id}
            >
              {playing === clip.id ? 'Playing…' : '▶ Play again'}
            </button>
          </li>
        ))}
    </ol>
  );
}

function Reveal({ view }: { view: RevealView }) {
  return (
    <div className={styles.root}>
      <p className={styles.score}>
        {view.done.length} right · {view.misses} wrong ·{' '}
        <strong>
          {view.points} {Math.abs(view.points) === 1 ? 'point' : 'points'}
        </strong>
      </p>
      <ol className={styles.options}>
        {view.done.map((result) => (
          <li key={result.phrase} className={`${styles.option} ${styles.answer}`}>
            ✓ {result.phrase}
            {result.wrong > 0 && <small> after {result.wrong} wrong</small>}
          </li>
        ))}
        {view.unfinished && (
          <li className={`${styles.option} ${styles.unfinished}`}>
            {view.unfinished} (still going when time ran out)
          </li>
        )}
      </ol>
    </div>
  );
}
