import type { PuzzleManifest } from '@split-signal/shared';

export const manifest: PuzzleManifest = {
  id: 'elevators',
  name: 'Elevators',
  description:
    'Clear the lobby. There is one elevator per player. Each turn you secretly pick an ' +
    'elevator and a floor. Different elevators to different floors clears two floors at once; ' +
    'the same elevator or the same floor as your partner wastes a trip. No talking: watch what ' +
    'your partner picks and learn their plan.',
  rules: [
    'Each turn, pick an elevator, then a floor. Your partner picks too, in secret.',
    'An elevator can only go to one floor per turn.',
    'Different elevators to different floors: both trips count. Same elevator or same floor: one is wasted.',
    'No talking. Clear the lobby in as few turns as you can.',
  ],
  teams: { min: 1, max: 3 },
  // One elevator per player.
  playersPerTeam: { min: 2, max: 3 },
  winCondition: 'compare',
  goal: 'Fewest turns to clear the lobby wins',
  timeLimitSeconds: 240,
  comms: { type: 'none' },
};
