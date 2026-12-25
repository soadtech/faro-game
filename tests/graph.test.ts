import { describe, expect, it } from 'vitest';
import type { LevelDef } from '../src/types';
import { Level } from '../src/world/Level';

/** Nivel mínimo para probar el grafo */
const make = (blocks: LevelDef['blocks'], extra: Partial<LevelDef> = {}) =>
  new Level({ title: 'test', start: blocks[0].at, goal: blocks[blocks.length - 1].at, blocks, ...extra });

const linked = (lv: Level, a: [number, number, number], b: [number, number, number]) => {
  const na = lv.graph.get(...a)!;
  return na.links.some(l => l.to === lv.graph.get(...b));
};

describe('PathGraph', () => {
  it('conecta casillas vecinas a la misma altura', () => {
    const lv = make([{ kind: 'path', at: [0, 0, 0] }, { kind: 'path', at: [1, 0, 0] }]);
    expect(linked(lv, [0, 0, 0], [1, 0, 0])).toBe(true);
    expect(linked(lv, [1, 0, 0], [0, 0, 0])).toBe(true);
  });

  it('una casilla tapada por otro bloque no es caminable', () => {
    const lv = make([{ kind: 'path', at: [0, 0, 0] }, { kind: 'base', at: [0, 1, 0] }]);
    expect(lv.graph.get(0, 0, 0)).toBeUndefined();
  });

  it('une casillas lejanas que se ven contiguas (geometría imposible)', () => {
    // (3,0,0) y (7,3,3): en 3D están lejos, pero en la vista 0 se tocan
    const lv = make([{ kind: 'path', at: [3, 0, 0] }, { kind: 'path', at: [7, 3, 3] }]);
    expect(linked(lv, [3, 0, 0], [7, 3, 3])).toBe(true);
  });

  it('girar la cámara cambia qué se ve unido', () => {
    const lv = make([{ kind: 'path', at: [3, 0, 0] }, { kind: 'path', at: [7, 3, 3] }]);
    for (const v of [1, 2, 3]) {
      lv.view = v;
      lv.rebuild();
      expect(linked(lv, [3, 0, 0], [7, 3, 3])).toBe(false);
    }
    // En la vista 1 la ilusión necesita la otra diagonal: (3,0,0) con (-1,3,3)
    const lv2 = make([{ kind: 'path', at: [3, 0, 0] }, { kind: 'path', at: [-1, 3, 3] }], { view: 1 });
    expect(linked(lv2, [3, 0, 0], [-1, 3, 3])).toBe(true);
  });

  it('una escalera sube de una altura a la siguiente', () => {
    const lv = make([
      { kind: 'path', at: [0, 0, 0] },
      { kind: 'stair', at: [1, 1, 0], up: 'x' },
      { kind: 'path', at: [2, 1, 0] },
    ]);
    expect(linked(lv, [0, 0, 0], [1, 1, 0])).toBe(true);
    expect(linked(lv, [1, 1, 0], [2, 1, 0])).toBe(true);
    expect(lv.graph.findPath(lv.graph.get(0, 0, 0)!, lv.graph.get(2, 1, 0)!)).toHaveLength(2);
  });

  it('a una escalera no se entra por los lados', () => {
    // Casillas a los lados. Puede haber ilusiones con sus extremos, pero nunca por un costado.
    const lv = make([
      { kind: 'stair', at: [0, 1, 0], up: 'x' },
      { kind: 'path', at: [0, 0, 1] }, { kind: 'path', at: [0, 0, -1] },
      { kind: 'path', at: [0, 1, 1] }, { kind: 'path', at: [0, 1, -1] },
    ]);
    const stair = lv.graph.get(0, 1, 0)!;
    expect([...stair.ports.keys()].sort()).toEqual([0, 1]); // solo ±x
    for (const l of stair.links) expect([stair.ports.get(0), stair.ports.get(1)]).toContain(l.exit);
  });

  it('entre dos ilusiones en el mismo punto gana la de delante', () => {
    // (2,1,1) y (3,2,2) se ven en el mismo sitio junto a (0,0,0); (3,2,2) está más cerca de la cámara
    const lv = make([{ kind: 'path', at: [0, 0, 0] }, { kind: 'path', at: [2, 1, 1] }, { kind: 'path', at: [3, 2, 2] }]);
    expect(linked(lv, [0, 0, 0], [3, 2, 2])).toBe(true);
    expect(linked(lv, [0, 0, 0], [2, 1, 1])).toBe(false);
    const lv2 = make([{ kind: 'path', at: [0, 0, 0] }, { kind: 'path', at: [1, 0, 1] }, { kind: 'path', at: [2, 1, 1] }]);
    expect(linked(lv2, [0, 0, 0], [2, 1, 1])).toBe(true);
  });

  it('una unión real gana a una ilusión que la tapa', () => {
    const lv = make([{ kind: 'path', at: [0, 0, 0] }, { kind: 'path', at: [1, 0, 0] }, { kind: 'path', at: [2, 1, 1] }]);
    expect(linked(lv, [0, 0, 0], [1, 0, 0])).toBe(true);
    expect(linked(lv, [0, 0, 0], [2, 1, 1])).toBe(false);
  });

  it('rechaza una ilusión en la que la casilla lejana sale por detrás', () => {
    // (0,0,0) sale por −x (borde trasero en la vista 0) y (1,2,2), más cerca, taparía la unión
    const lv = make([{ kind: 'path', at: [0, 0, 0] }, { kind: 'path', at: [1, 2, 2] }]);
    expect(linked(lv, [0, 0, 0], [1, 2, 2])).toBe(false);
    expect(linked(lv, [1, 2, 2], [0, 0, 0])).toBe(false);
  });

  it('una pieza no puede encajar dentro de un bloque', () => {
    const lv = make([{ kind: 'path', at: [-1, 0, 0] }, { kind: 'base', at: [0, 0, 1] }], {
      rotors: [{ pivot: [0, 0, 0], tiles: [[0, 0], [1, 0]], orient: 0 }],
    });
    expect(lv.collides(0, 1)).toBe(false); // hacia −z: libre
    expect(lv.collides(0, 3)).toBe(true);  // hacia +z: choca con la base
    expect(lv.collides(0, 2)).toBe(true);  // hacia −x: choca con el camino
  });

  it('no acepta una ilusión en un borde que ya está unido de verdad (pie de una escalera)', () => {
    // (3,0,0) se ve junto al borde −x de (7,3,3), pero de ese borde ya arranca una escalera
    const lv = make([
      { kind: 'path', at: [3, 0, 0] }, { kind: 'path', at: [7, 3, 3] },
      { kind: 'stair', at: [6, 4, 3], up: '-x' },
    ]);
    expect(linked(lv, [7, 3, 3], [6, 4, 3])).toBe(true);
    expect(linked(lv, [3, 0, 0], [7, 3, 3])).toBe(false);
  });
});
