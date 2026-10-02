import type { Rng } from '@split-signal/shared';
import type { Group, Pick, Trip } from './types';

export const CAPACITY = 6;
export const TOP_FLOOR = 6;

/**
 * A queue with real dilemmas: uneven demand (a couple of busy floors, some empty ones) and a pair
 * of big groups for the same floor that can't share one car.
 */
export function generateQueue(elevators: number, rng: Rng): Group[] {
  const floors = rng.shuffle([2, 3, 4, 5, 6].slice(0, TOP_FLOOR - 1));
  const [busy, busier, ...rest] = floors as [number, number, ...number[]];
  const weighted = [busy, busy, busy, busier, busier, ...rest];
  const count = elevators * 4;
  const groups: Group[] = [
    { id: 'g0', floor: busy, size: 4 },
    { id: 'g1', floor: busy, size: 4 },
  ];
  while (groups.length < count) {
    groups.push({
      id: `g${groups.length}`,
      floor: rng.pick(weighted),
      size: rng.pick([1, 1, 2, 2, 3]),
    });
  }
  // Keep the big pair apart in the queue so it isn't obvious.
  return rng.shuffle(groups).map((g, i) => ({ ...g, id: `g${i}` }));
}

/** Who boards one trip to `floor`: waiting groups in queue order, skipping any that won't fit. */
export function board(queue: readonly Group[], floor: number, capacity: number): Group[] {
  let room = capacity;
  const boarded: Group[] = [];
  for (const group of queue) {
    if (group.floor !== floor || group.size > room) continue;
    room -= group.size;
    boarded.push(group);
  }
  return boarded;
}

/** How many trips it takes to clear everyone waiting for `floor`. */
export function tripsNeeded(queue: readonly Group[], floor: number, capacity: number): number {
  let waiting = queue.filter((g) => g.floor === floor);
  let trips = 0;
  while (waiting.length > 0) {
    const boarded = board(waiting, floor, capacity);
    // A group bigger than a whole car can never board; stop rather than loop forever.
    if (boarded.length === 0) break;
    waiting = waiting.filter((g) => !boarded.includes(g));
    trips++;
  }
  return trips;
}

/** Groups trips by a key, in first-seen order. */
function groupBy(trips: readonly Trip[], key: (trip: Trip) => number | null): Trip[][] {
  const groups = new Map<number, Trip[]>();
  for (const trip of trips) {
    const k = key(trip);
    if (k !== null) groups.set(k, [...(groups.get(k) ?? []), trip]);
  }
  return [...groups.values()];
}

/**
 * Resolves one turn. Each player picks an elevator and a floor:
 *   - Two players on the same elevator: it makes one trip (one of them at random gets it), so
 *     the other's pick is wasted.
 *   - Two elevators to the same floor: one of them (at random) takes the passengers, so the
 *     other trip is wasted.
 *   - Different elevators to different floors: both trips run. That's the point: two elevators
 *     should cover two floors.
 *   - A trip boards waiting groups for its floor in queue order, skipping any that won't fit.
 */
export function resolveTurn(
  queue: readonly Group[],
  picks: ReadonlyArray<{ player: string; pick: Pick }>,
  capacity: number,
  rng: Rng,
): { trips: Trip[]; remaining: Group[]; delivered: Group[] } {
  const trips: Trip[] = picks.map(({ player, pick }) =>
    pick === 'idle'
      ? { player, elevator: null, floor: null, served: [], people: 0, outcome: 'idle' }
      : { player, ...pick, served: [], people: 0, outcome: 'empty' },
  );

  /** Keeps one trip of each clashing group (at random) and wastes the rest. */
  const settle = (groups: Trip[][], on: 'elevator' | 'floor'): Trip[] =>
    groups.map((group) => {
      const winner = rng.pick(group);
      for (const trip of group) {
        if (trip !== winner) {
          trip.outcome = 'wasted';
          trip.clash = { on, with: winner.player };
        }
      }
      return winner;
    });
  const running = settle(
    groupBy(trips, (t) => t.elevator),
    'elevator',
  );
  const serving = new Set(
    settle(
      groupBy(running, (t) => t.floor),
      'floor',
    ),
  );

  let remaining = [...queue];
  const delivered: Group[] = [];
  for (const trip of trips) {
    if (!serving.has(trip)) continue;
    const boarded = board(remaining, trip.floor ?? 0, capacity);
    trip.served = boarded.map((g) => g.id);
    trip.people = boarded.reduce((sum, g) => sum + g.size, 0);
    trip.outcome = boarded.length > 0 ? 'served' : 'empty';
    remaining = remaining.filter((g) => !boarded.includes(g));
    delivered.push(...boarded);
  }
  return { trips, remaining, delivered };
}
