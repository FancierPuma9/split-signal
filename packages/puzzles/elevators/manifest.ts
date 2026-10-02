import type { PuzzleManifest } from '@split-signal/shared';

export const manifest: PuzzleManifest = {
  id: 'elevators',
  name: 'Elevators',
  description:
    'Clear the lobby. There is one elevator per player. Each turn you secretly pick an ' +
    'elevator and a floor. Different elevators to different floors clears two floors at once; ' +
    'the same elevator or the same floor as your partner wastes a trip. No talking: watch what ' +
    'your partner picks and learn their plan.',
  teams: { min: 1, max: 3 },
  // One elevator per player.
  playersPerTeam: { min: 2, max: 3 },
  winCondition: 'compare',
  goal: 'Fewest turns to clear the lobby wins',
  timeLimitSeconds: 240,
  comms: { type: 'none' },
};
