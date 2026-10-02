export type Role = 'source' | 'relay' | 'picker';

/** How one phrase went, for everyone to see. */
export interface PhraseResult {
  phrase: string;
  /** Wrong guesses before the right one. */
  wrong: number;
}

export interface State {
  /** Player ids in seat order; the line is this, rotated. */
  seats: string[];
  /** Where the line started this round (the round number). */
  start: number;
  /** Player ids in passing order for the current phrase: the first sees it, the last picks. */
  chain: string[];
  /**
   * Every phrase this round could reach, in order, dealt at the start so every team gets the same
   * ones: the look-alikes as the Picker sees them, and which one the first player is given.
   */
  deck: Array<{ options: string[]; answer: number }>;
  /** Phrases got right so far; the current one is deck[done.length]. */
  done: PhraseResult[];
  /** Options the Picker has got wrong on the current phrase. */
  wrong: number[];
  /** Wrong guesses this round, on any phrase (each costs a point). */
  misses: number;
  /** Round time of the last right pick, for ties. */
  lastRightAt: number | null;
}

export type Action = { type: 'pick'; option: number };

/** What everyone sees about the line and how it's going. */
interface Common {
  /** Player ids in passing order for the current phrase. */
  chain: string[];
  /** 1-based number of the current phrase. */
  phraseNumber: number;
  right: number;
  misses: number;
  /** right - misses. */
  points: number;
  /** Wrong guesses on the current phrase so far. */
  wrongNow: number;
  /** The phrase just got right, if any. */
  last: PhraseResult | null;
}

export interface SourceView extends Common {
  role: 'source';
  phrase: string;
}

export interface RelayView extends Common {
  role: 'relay';
}

export interface PickerView extends Common {
  role: 'picker';
  options: string[];
  wrong: number[];
}

export interface RevealView {
  role: 'reveal';
  done: PhraseResult[];
  /** The phrase still in play when time ran out. */
  unfinished: string;
  misses: number;
  points: number;
}

export type View = SourceView | RelayView | PickerView | RevealView;
