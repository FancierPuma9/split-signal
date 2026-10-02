export interface Group {
  id: string;
  /** Destination floor (the lobby is floor 1). */
  floor: number;
  /** People in the group; an elevator holds CAPACITY people. */
  size: number;
}

/** Which elevator a player takes and where they send it, or nothing this turn. */
export type Pick = { elevator: number; floor: number } | 'idle';

/** What one player's pick came to on a turn. */
export interface Trip {
  player: string;
  /** null when they stayed put. */
  elevator: number | null;
  floor: number | null;
  /** Groups delivered. */
  served: string[];
  /** How many people that was. */
  people: number;
  /**
   * served: delivered at least one group. empty: nobody was waiting for that floor (or nobody
   * waiting fit). wasted: someone else took the same elevator or went to the same floor, and
   * their trip happened instead. idle: stayed put.
   */
  outcome: 'served' | 'empty' | 'wasted' | 'idle';
  /** For a wasted trip: what clashed, and with whom. */
  clash?: { on: 'elevator' | 'floor'; with: string };
}

export interface State {
  topFloor: number;
  /** One per player. */
  elevators: number;
  capacity: number;
  /** Waiting groups, in queue order. */
  queue: Group[];
  delivered: Group[];
  turns: number;
  turnStartedAt: number;
  /** This turn's secret picks, by player. */
  picks: Record<string, Pick>;
  /** The last turn, revealed to everyone: what each player picked and what came of it. */
  last: { turn: number; trips: Trip[] } | null;
  solved: boolean;
}

export interface View {
  topFloor: number;
  elevators: number;
  capacity: number;
  queue: Group[];
  delivered: number;
  turns: number;
  turnStartedAt: number;
  turnMs: number;
  /** Your pick this turn, if you've made one. */
  myPick: Pick | null;
  /** Which teammates have picked (never what). */
  ready: string[];
  last: State['last'];
  solved: boolean;
}

export type Action = { type: 'pick'; elevator: number; floor: number } | { type: 'idle' };
