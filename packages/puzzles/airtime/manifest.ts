import type { PuzzleManifest } from '@split-signal/shared';

/** Seconds of live push-to-talk each player gets for the whole round. */
export const BUDGET_SECONDS = 30;
export const BUDGET_MS = BUDGET_SECONDS * 1000;
/**
 * Whether the Navigator's map shows where the Walker is. Hiding it (so the Walker has to describe
 * their surroundings and the Navigator dead-reckons) is the hard mode worth playtesting.
 */
export const NAVIGATOR_SEES_WALKER = true;

export const manifest: PuzzleManifest = {
  id: 'airtime',
  name: 'Airtime',
  description:
    'The Navigator has the map; the Walker is inside, seeing one step around them. Guide them ' +
    'through the objectives and back out, with thirty seconds of talk each for the whole round.',
  rules: [
    'The Navigator sees the whole map and the objectives. The Walker sees only one step around them.',
    'Hold the talk button to talk live. Each of you has just 30 seconds of talk for the whole round.',
    'Walker: reach every objective in order, then get back to the exit.',
    'Fastest out wins. If nobody gets out, the most progress wins.',
  ],
  teams: { min: 1, max: 3 },
  playersPerTeam: { min: 2, max: 2 },
  winCondition: 'race',
  goal: 'First team back out wins. If nobody makes it, the most progress wins.',
  timeLimitSeconds: 180,
  // Push-to-talk: commsState() opens a player's mic only while they hold the talk button, and
  // tick() closes it when their 30 seconds run out. No debounce, so the mic opens on the press.
  comms: { type: 'voice-gated', scope: 'team', debounceMs: 0 },
  commsLabel: 'Live voice, hold to talk: 30 seconds each for the round',
};
