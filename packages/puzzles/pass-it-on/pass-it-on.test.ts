import { describe, expect, it } from 'vitest';
import { startPuzzle, type HiddenInfo, type PuzzleDriver } from '../harness';
import { PHRASE_SETS } from './phrases';
import puzzle from './server';
import type { Action, State, View } from './types';

type Game = PuzzleDriver<State, View, Action>;

/** Seat number of each place in the current line. */
const line = (game: Game) =>
  game.state.chain.map((id) => game.players.findIndex((p) => p.id === id));

const current = (game: Game) => game.state.deck[game.state.done.length]!;

/** The last player picks the right phrase. */
function pickRight(game: Game) {
  game.act(line(game).at(-1)!, { type: 'pick', option: current(game).answer });
}

const hidden: HiddenInfo<State>[] = [
  {
    // Only the first player in the current line knows which phrase it is.
    name: 'the phrase',
    hiddenFrom: (p, s) => p.id !== s.chain[0],
    change: (s) => {
      const deck = [...s.deck];
      const now = deck[s.done.length]!;
      deck[s.done.length] = { ...now, answer: (now.answer + 1) % now.options.length };
      return { ...s, deck };
    },
  },
];

describe('phrases', () => {
  it('come in sets of distinct look-alikes, short enough for one clip', () => {
    expect(PHRASE_SETS.length).toBeGreaterThanOrEqual(20);
    for (const set of PHRASE_SETS) {
      expect(set.length).toBe(5);
      expect(new Set(set.map((p) => p.toLowerCase())).size).toBe(set.length);
      for (const phrase of set) expect(phrase.split(' ').length).toBeLessThanOrEqual(8);
    }
  });
});

describe('pass it on', () => {
  it('lines everyone up: the first sees the phrase, the middle relays, the last picks', () => {
    const game = startPuzzle(puzzle, { players: 4, hidden });
    const [first, a, b, last] = line(game) as [number, number, number, number];
    const source = game.view(first);
    expect(source.role === 'source' && source.phrase).toBe(
      current(game).options[current(game).answer],
    );
    expect(game.view(a).role).toBe('relay');
    expect(game.view(b).role).toBe('relay');
    const picker = game.view(last);
    expect(picker.role === 'picker' && picker.options).toHaveLength(5);
    // Relays see nothing of the phrase or the options.
    const relay = JSON.stringify(game.view(a));
    for (const option of current(game).options) expect(relay).not.toContain(option);
  });

  it('deals every team the same phrases in the same order', () => {
    const a = startPuzzle(puzzle, { players: 2, seed: 's' }).state.deck;
    expect(startPuzzle(puzzle, { players: 3, seed: 's' }).state.deck).toEqual(a);
    expect(a).toHaveLength(PHRASE_SETS.length);
  });

  it('works with two: one says, one picks, and they swap each phrase', () => {
    const game = startPuzzle(puzzle, { players: 2, hidden });
    expect(line(game)).toEqual([0, 1]);
    pickRight(game);
    expect(line(game)).toEqual([1, 0]);
    expect(game.view(1).role).toBe('source');
  });

  it('moves the line along one seat for each phrase, and each round', () => {
    const game = startPuzzle(puzzle, { players: 3 });
    expect(line(game)).toEqual([0, 1, 2]);
    pickRight(game);
    expect(line(game)).toEqual([1, 2, 0]);
    expect(line(startPuzzle(puzzle, { players: 3, roundIndex: 2 }))).toEqual([2, 0, 1]);
  });

  it('sends each clip only to the next player, scrambled, and not past the last', () => {
    const game = startPuzzle(puzzle, { players: 3 });
    const [first, middle, last] = line(game) as [number, number, number];
    expect(game.clip(first)).toMatchObject({ deliveries: [{ to: game.player(middle).id }] });
    expect(game.clip(middle)).toMatchObject({ deliveries: [{ to: game.player(last).id }] });
    expect(game.clip(last)).toMatchObject({ reject: expect.stringMatching(/last/) });
    expect(puzzle.manifest.comms).toMatchObject({
      transform: { kind: 'shuffle', sliceMs: 600 },
    });
  });

  it('scores +1 per phrase and -1 per wrong guess, over the whole round', () => {
    const game = startPuzzle(puzzle, { players: 3, hidden });
    const first = line(game)[0]!;
    const picker = line(game).at(-1)!;
    const { answer } = current(game);
    const wrong = [0, 1, 2, 3, 4].filter((i) => i !== answer);
    expect(game.act(first, { type: 'pick', option: answer }).ok).toBe(false);
    game.act(picker, { type: 'pick', option: wrong[0]! });
    expect(game.act(picker, { type: 'pick', option: wrong[0]! }).ok).toBe(false); // crossed out
    game.act(picker, { type: 'pick', option: wrong[1]! });
    expect(game.score().points).toBe(-2);
    game.advance(5000);
    game.act(picker, { type: 'pick', option: answer });
    expect(game.score()).toEqual({ points: -1, moves: 2, elapsedMs: 5000 });
    const after = game.view(first);
    if (after.role === 'reveal') throw new Error('round over too soon');
    expect(after.last).toMatchObject({ wrong: 2 });
    // A new phrase, a new line, and nothing crossed out.
    expect(game.state.done).toHaveLength(1);
    expect(game.state.wrong).toEqual([]);
    game.advance(5000);
    pickRight(game);
    expect(game.score()).toEqual({ points: 0, moves: 2, elapsedMs: 10_000 });
    // The round only ends with the clock.
    expect(game.solved).toBe(false);
    const reveal = game.reveal(first);
    expect(reveal).toMatchObject({ role: 'reveal', points: 0, misses: 2 });
    expect(reveal?.role === 'reveal' && reveal.done).toHaveLength(2);
  });

  it('rejects options that do not exist', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    const picker = line(game).at(-1)!;
    expect(game.act(picker, { type: 'pick', option: 5 }).ok).toBe(false);
    expect(game.act(picker, { type: 'pick', option: -1 }).ok).toBe(false);
    expect(game.act(picker, { type: 'pick', option: 1.5 }).ok).toBe(false);
  });
});
