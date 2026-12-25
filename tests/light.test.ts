import { describe, expect, it } from 'vitest';
import type { LevelDef } from '../src/types';
import { Level } from '../src/world/Level';
import { solve } from '../src/core/solver';

// Puente de cristal a lo largo de z (x = 2). El foco está detrás, en (2, 0, -1).
const bridge = (dir: number, extra: Partial<LevelDef> = {}): LevelDef => ({
  title: 'luz',
  start: [0, 0, 1],
  goal: [4, 0, 3],
  blocks: [
    { kind: 'path', at: [0, 0, 1] }, { kind: 'path', at: [1, 0, 1] },
    { kind: 'glass', at: [2, 0, 1] }, { kind: 'glass', at: [2, 0, 2] }, { kind: 'glass', at: [2, 0, 3] },
    { kind: 'path', at: [3, 0, 3] }, { kind: 'path', at: [4, 0, 3] },
  ],
  lamps: [{ at: [2, 0, -1], dir }],
  ...extra,
});

describe('luz y cristal', () => {
  it('sin luz el cristal no se pisa; con luz es un camino', () => {
    const dark = new Level(bridge(0));
    expect(dark.graph.get(2, 0, 2)).toBeUndefined();
    expect(dark.lit.size).toBe(0);
    const lit = new Level(bridge(3)); // dir 3 → +z
    expect(lit.lit.size).toBe(3);
    expect(lit.graph.findPath(lit.startNode, lit.goalNode!)).toBeTruthy();
  });

  it('girar el foco es la solución (una acción)', () => {
    const lv = new Level(bridge(0));
    const sol = solve(lv, { states: [0], view: 0, hero: [0, 0, 1] });
    expect(sol?.actions.map(a => a.type)).toEqual(['mech', 'goal']);
    expect(sol?.actions[0]).toMatchObject({ type: 'mech', state: 3 });
  });

  it('un bloque en medio corta el haz', () => {
    const lv = new Level(bridge(3, { blocks: [...bridge(3).blocks, { kind: 'base', at: [2, 0, 0] }] }));
    expect(lv.lit.size).toBe(0);
  });

  it('los espejos desvían el haz 90° según su posición', () => {
    // Foco en (0,0,0) hacia +x; espejo en (2,0,0): estado 0 → +z, estado 1 → -z
    const def = (state: number): LevelDef => ({
      title: 'espejo', start: [5, 0, 5], goal: [5, 0, 5],
      blocks: [{ kind: 'path', at: [5, 0, 5] }, { kind: 'glass', at: [2, 0, 2] }, { kind: 'glass', at: [2, 0, -2] }],
      lamps: [{ at: [0, 0, 0], dir: 0, locked: true }],
      mirrors: [{ at: [2, 0, 0], state }],
    });
    expect([...new Level(def(0)).lit]).toEqual(['2,0,2']);
    expect([...new Level(def(1)).lit]).toEqual(['2,0,-2']);
    // El espejo tiene solo dos posiciones
    const lv = new Level(def(0));
    expect(lv.mirrors[0].neighborStates()).toEqual([1]);
  });

  it('el cristal apagado no tapa la casilla de debajo', () => {
    const lv = new Level({
      title: 't', start: [0, 0, 0], goal: [0, 0, 0],
      blocks: [{ kind: 'path', at: [0, 0, 0] }, { kind: 'glass', at: [0, 1, 0] }],
    });
    expect(lv.graph.get(0, 0, 0)).toBeTruthy();
  });
});
