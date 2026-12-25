import type { LevelDef } from '../types';
import { line } from './helpers';

/**
 * Un botón tiende el puente; al otro lado, la rueda apunta justo al revés de
 * la torre del vigía y hay que darle media vuelta.
 */
export const level6: LevelDef = {
  title: 'La rueda del vigía',
  start: [0, 0, 0],
  goal: [11, 3, -1],
  sky: { top: 0x3c6e8f, mid: 0x9ec4c9, low: 0xf2dcc0, sun: [0.78, 0.7] },
  blocks: [
    ...line('path', [0, 0, 0], [2, 0, 0]),      // inicio
    ...line('base', [0, -4, 0], [0, -1, 0]),
    ...line('base', [2, -4, 0], [2, -1, 0]),
    ...line('path', [1, 0, 1], [1, 0, 2]),      // ramal del botón
    ...line('base', [1, -4, 2], [1, -1, 2]),
    { kind: 'path', at: [4, 0, 0] },
    ...line('base', [4, -4, 0], [4, -1, 0]),
    { kind: 'stair', at: [5, 1, 0], up: 'x' },
    ...line('base', [5, -4, 0], [5, 0, 0]),
    { kind: 'path', at: [6, 1, 0] },
    ...line('base', [6, -4, 0], [6, 0, 0]),
    ...line('base', [7, -4, 0], [7, 0, 0]),     // eje de la rueda
    ...line('path', [9, 3, -1], [11, 3, -1]),   // torre del vigía
    ...line('base', [9, -4, -1], [9, 2, -1]),
    ...line('base', [11, -4, -1], [11, 2, -1]),
    ...line('base', [12, -4, -1], [12, 3, -1]), // base del faro
  ],
  rotors: [
    { pivot: [7, 1, 0], tiles: [[0, 0], [1, 0], [2, 0]], orient: 3 },
  ],
  sliders: [
    { tiles: [[3, 0, -2]], axis: 'z', min: 0, max: 2, pos: 0, locked: true }, // puente del botón
  ],
  buttons: [
    { at: [1, 0, 2], mech: 1, state: 2 },
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [2, -1, 0] },
    { type: 'arch', at: [1, -1, 0], span: 'x' },
    { type: 'band', at: [1, -1, 2] },
    { type: 'band', at: [4, -1, 0] },
    { type: 'window', at: [4, -2, 0], face: 'x', lit: true },
    { type: 'band', at: [6, 0, 0] },
    { type: 'band', at: [7, -1, 0] },
    { type: 'band', at: [9, 2, -1] },
    { type: 'band', at: [11, 2, -1] },
    { type: 'arch', at: [10, 2, -1], span: 'x' },
    { type: 'window', at: [11, 1, -1], face: 'x', lit: true },
    { type: 'window', at: [9, 0, -1], face: 'z' },
    { type: 'band', at: [12, 3, -1] },
    { type: 'lighthouse', at: [12, 4, -1] },
  ],
};
