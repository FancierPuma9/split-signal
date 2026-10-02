import type { PuzzleManifest } from '@split-signal/shared';

export const manifest: PuzzleManifest = {
  id: 'card-talk',
  name: 'Card Talk',
  description:
    'One board, every team in one voice room, all talking at once. Callers see which cards are ' +
    "their team's, which everyone wants, and which are traps. Grabbers click. Everyone hears you.",
  rules: [
    'One board, and every team hears everyone. Callers see whose cards are whose; Grabbers click.',
    "Your card +5, a contested card +10 (first grab wins), a trap -3, another team's card helps them.",
    'Describe your cards without handing them to the other teams.',
    'Most points wins.',
  ],
  teams: { min: 2, max: 3 },
  playersPerTeam: { min: 2, max: 2 },
  winCondition: 'compare',
  goal: 'Most points: your cards 5, contested 10, wrong grabs -3',
  timeLimitSeconds: 120,
  instance: 'shared',
  comms: { type: 'voice', scope: 'all' },
};
