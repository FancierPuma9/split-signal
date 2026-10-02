import type { PuzzleManifest } from '@split-signal/shared';

export const manifest: PuzzleManifest = {
  id: 'recipe-cipher',
  name: 'Recipe Cipher',
  description:
    'A recipe written in glyphs nobody can read alone. One of you holds the instructions, the ' +
    'other the key. Decode it by describing symbols, then prep and cook the dish.',
  rules: [
    'The recipe is written in glyphs. One of you has the recipe, another has the key.',
    'Describe the glyphs to decode the words, then prep the ingredients and cook.',
    'Follow the steps in order: a wrong step fills the kitchen with smoke. First dish served wins.',
  ],
  teams: { min: 1, max: 3 },
  // 2 players: glyphs + prep, key + stove. 3 players: glyphs, key + prep, stove.
  playersPerTeam: { min: 2, max: 3 },
  winCondition: 'race',
  timeLimitSeconds: 420,
  comms: { type: 'voice', scope: 'team' },
};
