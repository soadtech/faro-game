import type { LevelDef } from '../types';
import { line } from './helpers';

/**
 * El final: un puente deslizante, una rueda que solo mueve un botón y dos
 * caminos imposibles que aparecen desde ángulos distintos.
 */
export const level8: LevelDef = {
  title: 'El último faro',
  start: [0, 0, 0],
  goal: [9, 7, 4],
  rotateView: true,
  sky: { top: 0x0f1d3a, mid: 0x23406b, low: 0x4f6f99, sun: [0.24, 0.8], tint: 0x8090c4 },
  blocks: [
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
    ...line('path', [11, 2, -4], [11, 2, -2]),  // muralla del norte (se une en la vista 3)
    ...line('base', [11, -4, -4], [11, 1, -4]),
    ...line('base', [11, -4, -2], [11, 1, -2]),
    { kind: 'stair', at: [11, 3, -1], up: 'z' },
    ...line('base', [11, -4, -1], [11, 2, -1]),
    { kind: 'path', at: [11, 3, 0] },           // mirador sobre el otro lado
    ...line('path', [8, 7, 4], [9, 7, 4]),      // torre del faro (se une en la vista 1)
    ...line('base', [8, -4, 4], [8, 6, 4]),
    ...line('base', [9, -4, 4], [9, 6, 4]),
    ...line('base', [10, -4, 4], [10, 7, 4]),   // base del faro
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
    { type: 'band', at: [11, 1, -4] },
    { type: 'band', at: [11, 1, -2] },
    { type: 'arch', at: [11, 1, -3], span: 'z' },
    { type: 'window', at: [11, -1, -2], face: 'x', lit: true },
    { type: 'band', at: [8, 6, 4] },
    { type: 'band', at: [9, 6, 4] },
    { type: 'window', at: [9, 4, 4], face: 'z', lit: true },
    { type: 'window', at: [8, 2, 4], face: 'z' },
    { type: 'window', at: [10, 5, 4], face: 'x', lit: true },
    { type: 'band', at: [10, 7, 4] },
    { type: 'lighthouse', at: [10, 8, 4] },
  ],
};
