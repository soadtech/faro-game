import type { LevelDef } from '../types';
import { column, line } from './helpers';

/**
 * Un botón tiende el puente; al otro lado, la rueda apunta lejos de la torre
 * del vigía. No puede girar hacia la escalera (chocaría), así que hay que
 * darle la vuelta por el otro lado.
 */
export const level6: LevelDef = {
  title: 'La rueda del vigía',
  start: [0, 0, 0],
  goal: [9, 3, 7],
  spark: [9, 1, -1],
  sky: { top: 0x3c6e8f, mid: 0x9ec4c9, low: 0xf2dcc0, sun: [0.78, 0.7] },
  blocks: [
    ...column(9, -1, 1),      // repisa de la chispa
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
    ...line('path', [9, 3, 5], [9, 3, 7]),      // torre del vigía
    ...line('base', [9, -4, 5], [9, 2, 5]),
    ...line('base', [9, -4, 7], [9, 2, 7]),
    ...line('base', [9, -4, 8], [9, 3, 8]),     // base del faro
  ],
  rotors: [
    { pivot: [7, 1, 0], tiles: [[0, 0], [1, 0], [2, 0]], orient: 1 },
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
    { type: 'band', at: [9, 2, 5] },
    { type: 'band', at: [9, 2, 7] },
    { type: 'arch', at: [9, 2, 6], span: 'z' },
    { type: 'window', at: [9, 1, 7], face: 'x', lit: true },
    { type: 'window', at: [9, 0, 5], face: 'x' },
    { type: 'band', at: [9, 3, 8] },
    { type: 'lighthouse', at: [9, 4, 8] },
  ],
};
