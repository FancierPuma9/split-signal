import { findRule, validateManifest } from '@split-signal/shared';
import { describe, expect, it } from 'vitest';
import { clientPuzzleIds } from './client';
import { devPuzzles, findPuzzle, puzzles } from './index';

const all = [...puzzles, ...devPuzzles];

describe('puzzle catalog', () => {
  it('has valid, unique manifests', () => {
    const ids = all.map((p) => p.manifest.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of all) {
      expect(validateManifest(p.manifest), p.manifest.id).toEqual([]);
    }
  });

  it('gives every match puzzle rules to keep on screen', () => {
    for (const p of puzzles) expect(p.manifest.rules?.length, p.manifest.id).toBeGreaterThan(1);
  });

  it('has a client.tsx for every registered puzzle, in a folder named after its id', () => {
    const registered = all.map((p) => p.manifest.id).sort();
    expect([...clientPuzzleIds].sort()).toEqual(registered);
  });

  it('gives every clips puzzle an onClip hook, unless its clips go round a ring', () => {
    for (const p of all) {
      const clips = findRule(p.manifest.comms, 'clips');
      if (clips && clips.direction !== 'ring') {
        expect(p.onClip, p.manifest.id).toBeTypeOf('function');
      }
    }
  });

  it('keeps dev puzzles out of the match catalog but findable', () => {
    expect(puzzles.map((p) => p.manifest.id)).not.toContain('press-the-button');
    expect(findPuzzle('press-the-button')?.manifest.name).toBe('Press the Button');
    expect(findPuzzle('sliding-grid')?.manifest.name).toBe('Sliding Grid');
    expect(findPuzzle('nope')).toBeUndefined();
  });
});
