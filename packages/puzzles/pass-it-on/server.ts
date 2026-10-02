import type { PuzzleManifest, PuzzleServerModule } from '@split-signal/shared';
import { PHRASE_SETS } from './phrases';
import type { Action, Role, State, View } from './types';

export const manifest: PuzzleManifest = {
  id: 'pass-it-on',
  name: 'Pass It On',
  description:
    'Telephone, scrambled. The first of you says a phrase; every clip reaches the next player ' +
    'chopped up and shuffled, and they pass on what they think they heard. The last player picks ' +
    'the phrase out of a list of look-alikes. Then the line moves along and it starts again.',
  rules: [
    'You stand in a line. The first player sees a phrase and records it for the next one.',
    'Every clip arrives chopped into pieces and shuffled. Listen, work it out, record it again.',
    'The last player picks the phrase from a list of look-alikes: +1 if right, -1 per wrong guess.',
    'Then the line moves along and a new phrase starts. Most points when time runs out wins.',
  ],
  teams: { min: 1, max: 3 },
  // Two players is first and last with nobody between; three or four adds relays.
  playersPerTeam: { min: 2, max: 4 },
  winCondition: 'compare',
  goal: 'Most points wins: +1 per phrase, -1 per wrong guess',
  timeLimitSeconds: 240,
  comms: {
    type: 'clips',
    maxSeconds: 5,
    direction: 'one-way',
    transform: { kind: 'shuffle', sliceMs: 600 },
  },
};

/** The line for the nth phrase: seat order, starting n seats on. */
const lineFor = (seats: readonly string[], n: number) =>
  seats.map((_, i) => seats[(i + n) % seats.length]!);

const current = (state: State) => state.deck[state.done.length];

const roleOf = (state: State, playerId: string): Role | null => {
  const i = state.chain.indexOf(playerId);
  if (i < 0) return null;
  return i === 0 ? 'source' : i === state.chain.length - 1 ? 'picker' : 'relay';
};

const pointsOf = (state: State) => state.done.length - state.misses;

const puzzle: PuzzleServerModule<State, View, Action> = {
  manifest,

  init({ rng, players, roundIndex }) {
    if (players.length < 2) throw new Error('Pass It On needs at least 2 players');
    const seats = [...players].sort((a, b) => a.seat - b.seat).map((p) => p.id);
    // Every set once, in a seeded order, each with its options shuffled and an answer picked.
    const deck = rng.shuffle(PHRASE_SETS).map((set) => {
      const options = rng.shuffle(set);
      return { options, answer: rng.int(0, options.length - 1) };
    });
    return {
      seats,
      // The line starts one seat further on each round, and moves along with each phrase.
      start: roundIndex,
      chain: lineFor(seats, roundIndex),
      deck,
      done: [],
      wrong: [],
      misses: 0,
      lastRightAt: null,
    };
  },

  view(state, playerId): View {
    const now = current(state);
    const common = {
      chain: state.chain,
      phraseNumber: state.done.length + 1,
      right: state.done.length,
      misses: state.misses,
      points: pointsOf(state),
      wrongNow: state.wrong.length,
      last: state.done.at(-1) ?? null,
    };
    switch (now ? roleOf(state, playerId) : null) {
      case 'source':
        return { ...common, role: 'source', phrase: now!.options[now!.answer]! };
      case 'picker':
        return { ...common, role: 'picker', options: now!.options, wrong: state.wrong };
      default:
        return { ...common, role: 'relay' };
    }
  },

  apply(state, playerId, action, ctx) {
    if (action?.type !== 'pick') return { reject: 'Unknown action' };
    if (roleOf(state, playerId) !== 'picker') return { reject: 'Only the last player picks' };
    const now = current(state);
    if (!now) return { reject: 'No phrases left' };
    const { option } = action;
    if (!Number.isInteger(option) || option < 0 || option >= now.options.length) {
      return { reject: 'No such phrase' };
    }
    if (state.wrong.includes(option)) return { reject: 'That one was wrong' };
    if (option !== now.answer) {
      return { state: { ...state, wrong: [...state.wrong, option], misses: state.misses + 1 } };
    }
    const done = [...state.done, { phrase: now.options[now.answer]!, wrong: state.wrong.length }];
    return {
      state: {
        ...state,
        done,
        chain: lineFor(state.seats, state.start + done.length),
        wrong: [],
        lastRightAt: ctx.elapsedMs,
      },
    };
  },

  // Each clip goes to the next player in line; the last one has nobody to tell.
  onClip(state, from) {
    const i = state.chain.indexOf(from);
    if (i < 0) return { reject: "You're not in the line" };
    const next = state.chain[i + 1];
    if (!next) return { reject: "You're last in line: pick the phrase" };
    return { deliveries: [{ to: next, params: {} }] };
  },

  reveal: (state) => {
    const now = current(state);
    return {
      role: 'reveal',
      done: state.done,
      unfinished: now ? now.options[now.answer]! : '',
      misses: state.misses,
      points: pointsOf(state),
    };
  },

  // Everyone plays the full round, unless a team gets through every phrase.
  isSolved: (state) => current(state) === undefined,

  // Most points wins; ties go to whoever got their last one right first.
  score: (state) => ({
    points: pointsOf(state),
    moves: state.misses,
    ...(state.lastRightAt === null ? {} : { elapsedMs: state.lastRightAt }),
  }),
};

export default puzzle;
