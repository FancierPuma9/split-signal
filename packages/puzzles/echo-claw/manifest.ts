import type { PuzzleManifest } from '@split-signal/shared';

export const manifest: PuzzleManifest = {
  id: 'echo-claw',
  name: 'Echo Claw',
  description:
    'A claw machine. The Spotter can see the toy, the Operator drives the claw but can only see ' +
    'the claw. Talk them onto it: call out grid squares like "C4", and where the toy is heading.',
  rules: [
    "The Spotter sees the toy. The Operator drives the claw but can't see the toy.",
    'Spotter: call out grid squares like "C4", and where the toy is heading.',
    'Operator: steer with the arrows, then Drop. Most grabs wins.',
  ],
  teams: { min: 1, max: 3 },
  playersPerTeam: { min: 2, max: 2 },
  winCondition: 'compare',
  goal: 'Most grabs wins (ties go to whoever got their last one first)',
  timeLimitSeconds: 75,
  comms: { type: 'voice', scope: 'team' },
};
