// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { Progress } from '../src/core/progress';
import { solve } from '../src/core/solver';
import { LEGACY_ORDER, LEVELS } from '../src/levels';
import { CHAPTERS } from '../src/levels/chapters';
import type { LevelDef } from '../src/types';
import { Level } from '../src/world/Level';

describe('lista de niveles', () => {
  it('los títulos son únicos (el progreso se guarda por título)', () => {
    expect(new Set(LEVELS.map(l => l.title)).size).toBe(LEVELS.length);
  });
  it('cada capítulo empieza en un nivel que existe, en orden', () => {
    expect(CHAPTERS.every(c => c.first >= 0)).toBe(true);
    expect(CHAPTERS[0].first).toBe(0);
  });
  it('el Faro Mayor es el último', () => {
    expect(LEVELS.at(-1)!.finale).toBe(true);
    expect(LEVELS.filter(l => l.finale)).toHaveLength(1);
  });
  LEVELS.forEach(def => {
    if (!def.spark) return;
    it(`la chispa de «${def.title}» se puede recoger`, () => {
      const lv = new Level(def);
      expect(solve(lv, { states: lv.mechs.map(m => m.state), view: lv.view, hero: def.start }, 400000, undefined, def.spark)).not.toBeNull();
    }, 120000);
  });
});

describe('progreso', () => {
  beforeEach(() => localStorage.clear());
  it('lee las partidas del formato antiguo (por índice)', () => {
    localStorage.setItem('faro.done', JSON.stringify([0, 1, 12]));
    localStorage.setItem('faro.last', '12');
    const p = new Progress(LEVELS, LEGACY_ORDER);
    const i = LEVELS.indexOf(LEGACY_ORDER[12]);
    expect(p.isDone(0) && p.isDone(1) && p.isDone(i)).toBe(true);
    expect(p.doneCount).toBe(3);
  });
  it('guarda chispas y sigue por el siguiente nivel', () => {
    const p = new Progress(LEVELS, LEGACY_ORDER);
    p.markDone(0); p.remember(0);
    expect(p.next()).toBe(1);
    const k = LEVELS.findIndex(l => l.spark);
    p.takeSpark(k);
    expect(new Progress(LEVELS, LEGACY_ORDER).hasSpark(k)).toBe(true);
  });
});

describe('portales y braseros', () => {
  const base: LevelDef = {
    title: 'prueba', start: [0, 0, 0], goal: [6, 0, 0],
    blocks: [[0, 0, 0], [1, 0, 0], [5, 0, 0], [6, 0, 0]].map(at => ({ kind: 'path' as const, at: at as [number, number, number] })),
  };
  const start = (_lv: Level, d: LevelDef) => ({ states: [], view: 0, hero: d.start });
  it('un portal une dos casillas lejanas', () => {
    const d = { ...base, portals: [{ a: [1, 0, 0] as [number, number, number], b: [5, 0, 0] as [number, number, number] }] };
    const lv = new Level(d);
    expect(solve(new Level(base), start(lv, base))).toBeNull();
    expect(solve(lv, start(lv, d))).not.toBeNull();
  });
  it('sin todos los braseros no se llega a la meta', () => {
    const d = { ...base, blocks: [...base.blocks, { kind: 'path' as const, at: [2, 0, 0] as [number, number, number] }, { kind: 'path' as const, at: [3, 0, 0] as [number, number, number] }, { kind: 'path' as const, at: [4, 0, 0] as [number, number, number] }], beacons: [[0, 0, 0] as [number, number, number], [3, 0, 0] as [number, number, number]] };
    const lv = new Level(d);
    const sol = solve(lv, start(lv, d))!;
    expect(sol.actions.filter(a => a.type === 'beacon')).toHaveLength(2);
    expect(sol.actions.at(-1)!.type).toBe('goal');
  });
});
