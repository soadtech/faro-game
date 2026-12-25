import type { LevelDef } from '../types';
import { column, line } from './helpers';

/**
 * El final: un puente deslizante, una rueda que solo mueve un botón y dos
 * caminos imposibles que aparecen desde ángulos distintos.
 */
export const level8: LevelDef = {
  title: 'El faro de la muralla',
  start: [0, 0, 0],
  goal: [11, 8, 6],
  spark: [1, 0, 2],
  rotateView: true,
  sky: { top: 0x0f1d3a, mid: 0x23406b, low: 0x4f6f99, sun: [0.24, 0.8], tint: 0x8090c4 },
  blocks: [
    ...column(1, 2, 0),      // repisa de la chispa
    ...line('path', [0, 0, 0], [1, 0, 0]),      // inicio
    ...line('base', [0, -4, 0], [0, -1, 0]),
    ...line('base', [1, -4, 0], [1, -1, 0]),
    { kind: 'path', at: [3, 0, 0] },
    ...line('base', [3, -4, 0], [3, -1, 0]),
    { kind: 'stair', at: [4, 1, 0], up: 'x' },
    ...line('base', [4, -4, 0], [4, 0, 0]),
    { kind: 'path', at: [5, 1, 0] },
    ...line('base', [5, -4, 0], [5, 0, 0]),
    ...line('path', [5, 1, -1], [5, 1, -2]),    // ramal del botón
    ...line('base', [5, -4, -2], [5, 0, -2]),
    ...line('base', [6, -4, 0], [6, 0, 0]),     // eje de la rueda
    ...line('path', [9, 1, 0], [10, 1, 0]),     // otro lado
    ...line('base', [9, -4, 0], [9, 0, 0]),
    ...line('base', [10, -4, 0], [10, 0, 0]),
    ...line('path', [12, 2, -1], [14, 2, -1]),  // muralla del norte (se une en la vista 3)
    ...line('base', [12, -4, -1], [12, 1, -1]),
    ...line('base', [14, -4, -1], [14, 1, -1]),
    { kind: 'stair', at: [15, 3, -1], up: 'x' },
    ...line('base', [15, -4, -1], [15, 2, -1]),
    { kind: 'path', at: [16, 3, -1] },          // mirador
    ...line('base', [16, -4, -1], [16, 2, -1]),
    ...line('path', [11, 8, 5], [11, 8, 6]),    // torre del faro (se une en la vista 1)
    ...line('base', [11, -4, 5], [11, 7, 5]),
    ...line('base', [11, -4, 6], [11, 7, 6]),
    ...line('base', [11, -4, 7], [11, 8, 7]),   // base del faro
  ],
  rotors: [
    { pivot: [6, 1, 0], tiles: [[0, 0], [1, 0], [2, 0]], orient: 3, locked: true },
  ],
  sliders: [
    { tiles: [[2, 0, 0]], axis: 'z', min: 0, max: 2, pos: 2 }, // puente deslizante
  ],
  buttons: [
    { at: [5, 1, -2], mech: 0, state: 0 },
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'band', at: [3, -1, 0] },
    { type: 'window', at: [3, -2, 0], face: 'x', lit: true },
    { type: 'band', at: [5, 0, -2] },
    { type: 'arch', at: [5, 0, -1], span: 'z' },
    { type: 'band', at: [6, -1, 0] },
    { type: 'band', at: [10, 0, 0] },
    { type: 'window', at: [10, -1, 0], face: 'x' },
    { type: 'band', at: [12, 1, -1] },
    { type: 'band', at: [14, 1, -1] },
    { type: 'arch', at: [13, 1, -1], span: 'x' },
    { type: 'window', at: [14, -1, -1], face: 'x', lit: true },
    { type: 'band', at: [16, 2, -1] },
    { type: 'window', at: [16, 0, -1], face: 'z', lit: true },
    { type: 'band', at: [11, 7, 5] },
    { type: 'band', at: [11, 7, 6] },
    { type: 'window', at: [11, 5, 6], face: 'x', lit: true },
    { type: 'window', at: [11, 3, 5], face: 'x' },
    { type: 'window', at: [11, 6, 7], face: 'z', lit: true },
    { type: 'band', at: [11, 8, 7] },
    { type: 'lighthouse', at: [11, 9, 7] },
  ],
};
