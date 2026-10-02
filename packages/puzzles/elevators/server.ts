import type { Context, PuzzleServerModule } from '@split-signal/shared';
import { CAPACITY, TOP_FLOOR, generateQueue, resolveTurn } from './logic';
import { manifest } from './manifest';
import type { Action, Pick, State, View } from './types';

/** A turn resolves when everyone has picked, or when this runs out (no pick means idle). */
export const TURN_MS = 12_000;
/** The first turn is longer, so nobody times out while still reading the board. */
export const FIRST_TURN_MS = 30_000;

const turnLength = (state: State) => (state.turns === 0 ? FIRST_TURN_MS : TURN_MS);

function resolve(state: State, ctx: Context, nowMs: number): State {
  const picks = ctx.players.map((p) => ({ player: p.id, pick: state.picks[p.id] ?? 'idle' }));
  const { trips, remaining, delivered } = resolveTurn(state.queue, picks, state.capacity, ctx.rng);
  const turns = state.turns + 1;
  return {
    ...state,
    queue: remaining,
    delivered: [...state.delivered, ...delivered],
    turns,
    turnStartedAt: nowMs,
    picks: {},
    last: { turn: turns, trips },
    solved: remaining.length === 0,
  };
}

const puzzle: PuzzleServerModule<State, View, Action> = {
  manifest,

  init({ rng, players }) {
    return {
      topFloor: TOP_FLOOR,
      // One elevator per player, but nobody owns one: everyone picks each turn.
      elevators: players.length,
      capacity: CAPACITY,
      queue: generateQueue(players.length, rng),
      delivered: [],
      turns: 0,
      turnStartedAt: 0,
      picks: {},
      last: null,
      solved: false,
    };
  },

  view(state, playerId, ctx) {
    return {
      topFloor: state.topFloor,
      elevators: state.elevators,
      capacity: state.capacity,
      queue: state.queue,
      delivered: state.delivered.length,
      turns: state.turns,
      turnStartedAt: state.turnStartedAt,
      turnMs: turnLength(state),
      myPick: state.picks[playerId] ?? null,
      ready: ctx.players
        .filter((p) => p.id !== playerId && state.picks[p.id] !== undefined)
        .map((p) => p.id),
      last: state.last,
      solved: state.solved,
    };
  },

  apply(state, playerId, action, ctx) {
    let pick: Pick;
    if (action?.type === 'idle') {
      pick = 'idle';
    } else if (action?.type === 'pick') {
      const { elevator, floor } = action;
      if (!Number.isInteger(elevator) || elevator < 0 || elevator >= state.elevators) {
        return { reject: 'No such elevator' };
      }
      if (!Number.isInteger(floor) || floor < 2 || floor > state.topFloor) {
        return { reject: 'No such floor' };
      }
      pick = { elevator, floor };
    } else {
      return { reject: 'Unknown action' };
    }
    const next = { ...state, picks: { ...state.picks, [playerId]: pick } };
    const everyoneReady = ctx.players.every((p) => next.picks[p.id] !== undefined);
    return { state: everyoneReady ? resolve(next, ctx, ctx.elapsedMs) : next };
  },

  tick(state, nowMs, ctx) {
    return nowMs - state.turnStartedAt >= turnLength(state) ? resolve(state, ctx, nowMs) : state;
  },

  isSolved: (state) => state.solved,

  score: (state) => ({ moves: state.turns }),
};

export default puzzle;
