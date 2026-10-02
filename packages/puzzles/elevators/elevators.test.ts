import { createRng } from '@split-signal/shared';
import { describe, expect, it } from 'vitest';
import { startPuzzle, type HiddenInfo, type PuzzleDriver } from '../harness';
import { CAPACITY, generateQueue, resolveTurn, tripsNeeded } from './logic';
import puzzle, { FIRST_TURN_MS, TURN_MS } from './server';
import type { Action, Group, Pick, State, View } from './types';

const g = (id: string, floor: number, size = 1): Group => ({ id, floor, size });
const pick = (player: string, elevator: number, floor: number) => ({
  player,
  pick: { elevator, floor } as Pick,
});
const idle = (player: string) => ({ player, pick: 'idle' as Pick });

describe('resolveTurn', () => {
  const queue = [g('a', 3), g('b', 4), g('c', 3), g('d', 5)];

  it('clears two floors with different elevators to different floors', () => {
    const { trips, remaining } = resolveTurn(
      queue,
      [pick('p1', 0, 3), pick('p2', 1, 4)],
      CAPACITY,
      createRng('x'),
    );
    expect(trips.map((t) => [t.player, t.outcome])).toEqual([
      ['p1', 'served'],
      ['p2', 'served'],
    ]);
    expect(trips[0]?.served).toEqual(['a', 'c']); // everyone for floor 3 fits in one car
    expect(trips[0]?.people).toBe(2);
    expect(remaining.map((r) => r.id)).toEqual(['d']);
  });

  it('wastes a pick when two players take the same elevator', () => {
    const { trips, remaining } = resolveTurn(
      queue,
      [pick('p1', 0, 3), pick('p2', 0, 4)],
      CAPACITY,
      createRng('x'),
    );
    const wasted = trips.find((t) => t.outcome === 'wasted')!;
    const ran = trips.find((t) => t !== wasted)!;
    expect(ran.outcome).toBe('served');
    expect(wasted.clash).toEqual({ on: 'elevator', with: ran.player });
    // One floor's worth left: either floor 3's two groups or floor 4's one.
    expect([1, 2]).toContain(queue.length - remaining.length);
  });

  it('wastes a trip when two elevators go to the same floor', () => {
    const { trips, remaining } = resolveTurn(
      [g('a', 3), g('b', 3, 6)],
      [pick('p1', 0, 3), pick('p2', 1, 3)],
      CAPACITY,
      createRng('x'),
    );
    expect(trips.map((t) => t.outcome).sort()).toEqual(['served', 'wasted']);
    expect(trips.find((t) => t.outcome === 'wasted')?.clash?.on).toBe('floor');
    // Only one car's worth left the lobby, even though a second car was there.
    expect(remaining).toHaveLength(1);
  });

  it('settles the elevator clash before the floor clash', () => {
    // p1 and p2 share elevator A; whoever keeps it then clashes with p3 on floor 3 or not.
    for (const seed of ['a', 'b', 'c', 'd']) {
      const { trips } = resolveTurn(
        queue,
        [pick('p1', 0, 3), pick('p2', 0, 4), pick('p3', 1, 3)],
        CAPACITY,
        createRng(seed),
      );
      const byElevator = trips.filter((t) => t.clash?.on === 'elevator');
      expect(byElevator).toHaveLength(1);
      expect(trips.filter((t) => t.outcome === 'served').length).toBeGreaterThanOrEqual(1);
    }
  });

  it('fills a car in queue order, skipping groups that would not fit', () => {
    const { trips, remaining } = resolveTurn(
      [g('big1', 3, 4), g('big2', 3, 4), g('small', 3, 1)],
      [pick('p1', 0, 3)],
      CAPACITY,
      createRng('x'),
    );
    expect(trips[0]?.served).toEqual(['big1', 'small']);
    expect(remaining.map((r) => r.id)).toEqual(['big2']);
  });

  it('calls a trip to a floor nobody wants empty, and staying put idle', () => {
    const { trips } = resolveTurn(
      [g('a', 3)],
      [pick('p1', 0, 6), idle('p2')],
      CAPACITY,
      createRng('x'),
    );
    expect(trips.map((t) => t.outcome)).toEqual(['empty', 'idle']);
  });
});

describe('tripsNeeded', () => {
  it('counts the trips to clear a floor, using the same boarding rule as a turn', () => {
    const queue = [g('a', 3, 4), g('b', 3, 4), g('c', 3, 1), g('d', 5, 6)];
    expect(tripsNeeded(queue, 3, CAPACITY)).toBe(2); // 4+1, then 4
    expect(tripsNeeded(queue, 5, CAPACITY)).toBe(1);
    expect(tripsNeeded(queue, 6, CAPACITY)).toBe(0);
  });
});

describe('generateQueue', () => {
  it('is deterministic, sized to the team, and includes the big pair', () => {
    const a = generateQueue(2, createRng('s'));
    expect(a).toEqual(generateQueue(2, createRng('s')));
    expect(a).toHaveLength(8);
    expect(generateQueue(3, createRng('s'))).toHaveLength(12);
    const bigs = a.filter((x) => x.size === 4);
    expect(bigs.length).toBeGreaterThanOrEqual(2);
    expect(new Set(bigs.map((x) => x.floor)).size).toBeLessThan(bigs.length);
  });
});

type Game = PuzzleDriver<State, View, Action>;

/** Picks stay secret from teammates who haven't picked yet, until the turn resolves. */
const pendingPick: HiddenInfo<State> = {
  name: "a teammate's pending pick",
  hiddenFrom: (p, s) => s.picks[p.id] === undefined,
  until: (s) => Object.keys(s.picks).length === 0,
  change: (s) => ({
    ...s,
    picks: Object.fromEntries(
      Object.entries(s.picks).map(([id, choice]) => [
        id,
        choice === 'idle' ? { elevator: 0, floor: 2 } : 'idle',
      ]),
    ),
  }),
};

/** A sensible convention: each player takes a different waiting floor. */
function playWell(game: Game) {
  for (let guard = 0; guard < 100 && !game.solved; guard++) {
    const floors = [...new Set(game.state.queue.map((q) => q.floor))];
    game.players.forEach((_, seat) => {
      if (game.solved) return;
      game.act(seat, { type: 'pick', elevator: seat, floor: floors[seat % floors.length] ?? 2 });
    });
  }
}

describe('elevators', () => {
  it('shows everyone the same board, but keeps pending picks secret', () => {
    const game = startPuzzle(puzzle, { players: 2, hidden: [pendingPick] });
    game.act(0, { type: 'pick', elevator: 1, floor: 4 });
    const other = game.view(1);
    expect(other.queue).toEqual(game.view(0).queue);
    expect(other.myPick).toBeNull();
    expect(other.ready).toEqual([game.player(0).id]);
    expect(game.view(0).myPick).toEqual({ elevator: 1, floor: 4 });
  });

  it('reveals every pick once the turn resolves', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    game.act(0, { type: 'pick', elevator: 0, floor: 3 });
    game.act(1, { type: 'idle' });
    expect(game.view(1).last?.trips.map((t) => [t.player, t.elevator, t.floor])).toEqual([
      [game.player(0).id, 0, 3],
      [game.player(1).id, null, null],
    ]);
    expect(game.view(1).myPick).toBeNull(); // a fresh turn
  });

  it('treats no pick as staying put when the turn timer runs out, with a long first turn', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    expect(game.view(0).turnMs).toBe(FIRST_TURN_MS);
    game.advance(FIRST_TURN_MS - 100);
    expect(game.state.turns).toBe(0);
    game.advance(100);
    expect(game.state.turns).toBe(1);
    expect(game.state.last?.trips.every((t) => t.outcome === 'idle')).toBe(true);
    expect(game.view(0).turnMs).toBe(TURN_MS);
    game.advance(TURN_MS);
    expect(game.state.turns).toBe(2);
  });

  it('rejects elevators and floors that do not exist', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    expect(game.act(0, { type: 'pick', elevator: 2, floor: 3 })).toMatchObject({ ok: false });
    expect(game.act(0, { type: 'pick', elevator: 0, floor: 1 })).toMatchObject({ ok: false });
    expect(game.act(0, { type: 'pick', elevator: 0, floor: 7 })).toMatchObject({ ok: false });
    expect(game.act(0, { type: 'pick', elevator: 0, floor: 2.5 })).toMatchObject({ ok: false });
  });

  it('is solved when the lobby is empty, scored in turns', () => {
    for (const players of [2, 3]) {
      const game = startPuzzle(puzzle, { players });
      playWell(game);
      expect(game.solved).toBe(true);
      expect(game.score()).toEqual({ moves: game.state.turns });
    }
  });
});
