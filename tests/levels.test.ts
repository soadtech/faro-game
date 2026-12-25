import { describe, expect, it } from 'vitest';
import { solve, walkOnly } from '../src/core/solver';
import { LEVELS } from '../src/levels';
import type { LevelDef } from '../src/types';
import { Level } from '../src/world/Level';

const startOf = (lv: Level, def: LevelDef) => ({ states: lv.mechs.map(m => m.state), view: lv.view, hero: def.start });

describe('niveles', () => {
  LEVELS.forEach((def, i) => {
    it(`nivel ${i + 1} (${def.title}) tiene solución y no se gana sin hacer nada`, () => {
      const lv = new Level(def);
      expect(walkOnly(lv, startOf(lv, def))).toBe(false);
      expect(solve(lv, startOf(lv, def), 400000)).not.toBeNull();
    }, 120000);
  });
});

describe('solucionador', () => {
  it('pisar un botón mueve su pieza', () => {
    const def: LevelDef = {
      title: 'botón',
      start: [0, 0, 0],
      goal: [4, 0, 0],
      blocks: [
        { kind: 'path', at: [0, 0, 0] }, { kind: 'path', at: [1, 0, 0] },
        { kind: 'path', at: [3, 0, 0] }, { kind: 'path', at: [4, 0, 0] },
      ],
      sliders: [{ tiles: [[2, 0, 2]], axis: 'z', min: -2, max: 0, pos: 0 }],
      buttons: [{ at: [1, 0, 0], mech: 0, state: -2 }],
    };
    const lv = new Level(def);
    const sol = solve(lv, startOf(lv, def));
    expect(sol?.actions.map(a => a.type)).toEqual(['button', 'goal']);
  });
});
