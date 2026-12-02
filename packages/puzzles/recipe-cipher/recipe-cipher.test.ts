import { createRng } from '@split-signal/shared';
import { describe, expect, it } from 'vitest';
import { startPuzzle, type HiddenInfo, type PuzzleDriver } from '../harness';
import { generateGlyphs } from './glyphs';
import { INGREDIENTS, generateRecipe, preppedName } from './recipe';
import puzzle, { LOG_LIMIT, PREP_MS, SMOKE_MS, TRAY_LIMIT } from './server';
import type { Action, State, View } from './types';

type Game = PuzzleDriver<State, View, Action>;

/** Which seat holds each job (they're dealt at random). */
function jobs(game: Game) {
  const seatOf = (id: string) => game.players.findIndex((p) => p.id === id);
  const { glyphs, key, prep, cook } = game.state.roles;
  return { glyphs: seatOf(glyphs), key: seatOf(key), prep: seatOf(prep), cook: seatOf(cook) };
}

/** Plays the recipe perfectly: prep each ingredient just before it's added. */
function cook(game: Game) {
  const { prep, cook: cookSeat } = jobs(game);
  for (const step of game.state.steps) {
    if (step.kind === 'add') {
      game.advance(PREP_MS);
      game.act(prep, { type: 'prep', ingredient: step.ingredient, method: step.method });
      const item = game.state.tray.at(-1)!;
      game.act(cookSeat, { type: 'add', itemId: item.id });
    } else if (step.kind === 'heat') {
      game.act(cookSeat, { type: 'heat', level: step.level });
    } else {
      game.act(cookSeat, { type: step.kind });
    }
  }
}

const hidden: HiddenInfo<State>[] = [
  {
    name: 'the decoding key',
    hiddenFrom: (p, s) => p.id !== s.roles.key,
    change: (s) => ({
      ...s,
      letterOf: Object.fromEntries(
        Object.entries(s.letterOf).map(([g, l]) => [
          g,
          String.fromCharCode(((l.charCodeAt(0) - 96) % 26) + 97),
        ]),
      ),
    }),
  },
  {
    name: 'the written recipe',
    hiddenFrom: (p, s) => p.id !== s.roles.glyphs,
    change: (s) => ({ ...s, lines: s.lines.map((line) => [...line].reverse()) }),
  },
];

describe('glyphs and recipes', () => {
  it('draws distinct glyphs deterministically', () => {
    const glyphs = generateGlyphs(26, createRng('g'));
    expect(glyphs).toEqual(generateGlyphs(26, createRng('g')));
    const signatures = new Set(glyphs.map((g) => `${g.d}|${JSON.stringify(g.dots)}`));
    expect(signatures.size).toBe(26);
    expect(glyphs.every((g) => g.d.length > 0)).toBe(true);
  });

  it('builds a recipe from pantry ingredients with valid prep methods', () => {
    const recipe = generateRecipe(createRng('r'));
    for (const step of recipe.steps) {
      if (step.kind !== 'add') continue;
      expect(recipe.pantry).toContain(step.ingredient);
      expect(INGREDIENTS[step.ingredient]).toContain(step.method);
    }
    expect(recipe.steps.at(-1)).toEqual({ kind: 'plate' });
  });
});

describe('recipe cipher', () => {
  it('splits roles for two and three players', () => {
    const two = startPuzzle(puzzle, { players: 2, hidden: [hidden[0]!] });
    expect(two.view(jobs(two).glyphs).roles).toEqual(['glyphs', 'prep']);
    expect(two.view(jobs(two).key).roles).toEqual(['key', 'cook']);
    const three = startPuzzle(puzzle, { players: 3, hidden });
    const seats = jobs(three);
    expect(three.view(seats.glyphs).roles).toEqual(['glyphs']);
    expect(three.view(seats.key).roles).toEqual(['key', 'prep']);
    expect(three.view(seats.cook).roles).toEqual(['cook']);
    expect(new Set([seats.glyphs, seats.key, seats.cook]).size).toBe(3);
  });

  it('deals the jobs at random, without changing the recipe', () => {
    const readers = new Set<number>();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const game = startPuzzle(puzzle, { players: 3, seed });
      readers.add(jobs(game).glyphs);
      expect(game.state.steps).toEqual(startPuzzle(puzzle, { players: 2, seed }).state.steps);
    }
    expect(readers.size).toBeGreaterThan(1);
  });

  it('writes the recipe so that the key decodes it', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    const seats = jobs(game);
    const { lines } = game.view(seats.glyphs);
    const key = new Map(game.view(seats.key).key!.map((k) => [k.glyph, k.letter]));
    const text = lines!.map((line) => line.map((g) => (g === ' ' ? ' ' : key.get(g))).join(''));
    expect(text.at(-1)).toBe('plate');
    expect(text).toContain('stir');
    expect(game.view(seats.glyphs).key).toBeNull();
    expect(game.view(seats.key).lines).toBeNull();
  });

  it('is solved by following the recipe', () => {
    const game = startPuzzle(puzzle, { players: 3, hidden });
    cook(game);
    expect(game.solved).toBe(true);
    expect(game.state.mistakes).toBe(0);
  });

  it('fills the kitchen with smoke on a wrong step, without losing progress', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    const { cook } = jobs(game);
    const first = game.state.steps[0]!;
    expect(first.kind).toBe('heat');
    game.act(cook, { type: 'stir' }); // wrong: should heat first
    expect(game.state.mistakes).toBe(1);
    expect(game.state.progress).toBe(0);
    // Everyone hears about it, not just the cook.
    for (const seat of [0, 1]) {
      expect(game.view(seat).log).toEqual([
        expect.objectContaining({ id: 1, station: 'stove', kind: 'stir', ok: false }),
      ]);
    }
    expect(game.act(cook, { type: 'stir' })).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/smoke/),
    });
    game.advance(SMOKE_MS);
    if (first.kind === 'heat') game.act(cook, { type: 'heat', level: first.level });
    expect(game.state.progress).toBe(1);
    expect(game.state.log.at(-1)).toMatchObject({ id: 2, kind: 'heat', ok: true });
    expect(game.state.log.at(-1)?.text).toMatch(/Heat turned to/);
  });

  it('logs every kitchen action for the whole team, newest last', () => {
    const game = startPuzzle(puzzle, { players: 3 });
    const seats = jobs(game);
    cook(game);
    const log = game.view(seats.glyphs).log;
    expect(log).toEqual(game.view(seats.cook).log);
    expect(log.map((e) => e.id)).toEqual(log.map((_, i) => log[0]!.id + i));
    // Three preps and eight cooking steps, all good; the log keeps the latest LOG_LIMIT.
    expect(log).toHaveLength(Math.min(11, LOG_LIMIT));
    expect(log.every((e) => e.ok)).toBe(true);
    expect(log.at(-1)).toMatchObject({ station: 'stove', kind: 'plate', text: 'Plated!' });
    const added = game.state.steps.find((s) => s.kind === 'add')!;
    if (added.kind !== 'add') throw new Error('expected an add step');
    const name = preppedName(added);
    expect(log.map((e) => e.text)).toContain(`Added the ${name}`);
    expect(log).toContainEqual(
      expect.objectContaining({
        station: 'prep',
        kind: 'prep',
        text: expect.stringMatching(new RegExp(`^${name} is on the tray$`, 'i')),
      }),
    );
  });

  it('logs throwing things away, by whoever did it', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    const { prep, cook } = jobs(game);
    const ingredient = game.state.pantry[0]!;
    const method = INGREDIENTS[ingredient]![0]!;
    game.act(prep, { type: 'prep', ingredient, method });
    game.act(cook, { type: 'discard', itemId: game.state.tray[0]!.id });
    expect(game.state.log.map((e) => [e.station, e.kind])).toEqual([
      ['prep', 'prep'],
      ['stove', 'discard'],
    ]);
    expect(game.state.log[1]!.text).toBe(`Threw away the ${preppedName({ ingredient, method })}`);
  });

  it('burns a wrongly prepped ingredient', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    const { prep, cook } = jobs(game);
    const heat = game.state.steps[0]!;
    if (heat.kind === 'heat') game.act(cook, { type: 'heat', level: heat.level });
    const add = game.state.steps[1]!;
    if (add.kind !== 'add') throw new Error('expected an add step');
    const wrong = (INGREDIENTS[add.ingredient] ?? []).find((m) => m !== add.method)!;
    game.act(prep, { type: 'prep', ingredient: add.ingredient, method: wrong });
    game.act(cook, { type: 'add', itemId: game.state.tray[0]!.id });
    expect(game.state.tray).toHaveLength(0);
    expect(game.state.mistakes).toBe(1);
    expect(game.state.progress).toBe(1);
  });

  it('limits prep speed and tray size', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    const { prep, cook } = jobs(game);
    const ingredient = game.state.pantry[0]!;
    const method = INGREDIENTS[ingredient]![0]!;
    game.act(prep, { type: 'prep', ingredient, method });
    expect(game.act(prep, { type: 'prep', ingredient, method })).toMatchObject({ ok: false });
    for (let i = 1; i < TRAY_LIMIT; i++) {
      game.advance(PREP_MS);
      game.act(prep, { type: 'prep', ingredient, method });
    }
    game.advance(PREP_MS);
    expect(game.act(prep, { type: 'prep', ingredient, method })).toMatchObject({
      reason: 'The tray is full',
    });
    game.act(cook, { type: 'discard', itemId: game.state.tray[0]!.id });
    expect(game.state.tray).toHaveLength(TRAY_LIMIT - 1);
  });

  it('keeps each station to its role', () => {
    const game = startPuzzle(puzzle, { players: 2 });
    const { prep, cook } = jobs(game);
    expect(
      game.act(cook, { type: 'prep', ingredient: game.state.pantry[0]!, method: 'chop' }),
    ).toMatchObject({
      ok: false,
    });
    expect(game.act(prep, { type: 'stir' })).toMatchObject({ ok: false });
  });
});
