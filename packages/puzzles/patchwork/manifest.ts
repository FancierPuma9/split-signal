import type { PuzzleManifest } from '@split-signal/shared';

export const manifest: PuzzleManifest = {
  id: 'patchwork',
  name: 'Patchwork',
  description:
    'A spoken sentence is chopped up and split between you: each of you hears only your pieces, ' +
    'with noise over the rest. Talk it through and type the sentence together.',
  rules: [
    'A spoken sentence is split between you: you hear your pieces, with noise over the rest.',
    'Replay your pieces as often as you like and talk it through.',
    'Type the sentence together in the shared box. Most words right wins.',
  ],
  teams: { min: 1, max: 3 },
  playersPerTeam: { min: 2, max: 2 },
  winCondition: 'compare',
  goal: 'Closest sentence wins (ties: first to submit)',
  timeLimitSeconds: 90,
  pointsUnit: '% right',
  comms: { type: 'voice', scope: 'team' },
};
