import type { Building, Pos, Room } from './building';

export interface State {
  navigator: string;
  walker: string;
  building: Building;
  pos: Pos;
  /** Objectives finished, in order. */
  done: number;
  lastMoveAt: number;
  solvedAt: number | null;
  /** Push-to-talk, by player id. */
  talk: Record<string, Talk>;
}

export interface Talk {
  /** Round time the mic opened; null while it's closed. */
  since: number | null;
  /** Talk time used before the current stretch, in ms. */
  usedMs: number;
}

/** A player's airtime as a view shows it. Count down locally while since isn't null. */
export interface TalkView {
  /** Talk time left, not counting the stretch that started at `since`. */
  leftMs: number;
  /** Round time the mic opened; null while it's closed. */
  since: number | null;
}

interface Common {
  /** Your airtime, and your partner's. */
  talk: { me: TalkView; partner: TalkView };
}

export interface NavigatorView extends Common {
  role: 'navigator';
  floors: string[][];
  rooms: Room[];
  objectives: Array<Pos & { label: string; icon: string; done: boolean }>;
  current: number;
  entrance: Pos;
  /** Null in hard mode. */
  walker: Pos | null;
  solved: boolean;
}

export interface WalkerView extends Common {
  role: 'walker';
  floor: number;
  floors: number;
  /** The tiles around the Walker, (2r+1) rows of (2r+1) characters, the Walker in the middle. */
  around: string[];
  /** Objectives in sight, relative to the Walker. */
  things: Array<{ dx: number; dy: number; icon: string; current: boolean }>;
  room: string | null;
  objectives: Array<{ label: string; done: boolean }>;
  current: number;
  canInteract: boolean;
  stairs: 'up' | 'down' | null;
  solved: boolean;
}

export type View = NavigatorView | WalkerView;

export type Dir = 'n' | 's' | 'e' | 'w' | 'up' | 'down';

export type Action =
  | { type: 'move'; dir: Dir }
  | { type: 'interact' }
  /** Pressing (on: true) and letting go of the talk button. */
  | { type: 'talk'; on: boolean };
