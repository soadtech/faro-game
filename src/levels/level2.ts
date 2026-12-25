import type { LevelDef } from '../types';
import { line } from './helpers';

/** Dos ruedas: hay que montarse en cada una y girarla para que encaje con la siguiente altura */
export const level2: LevelDef = {
  title: 'Las dos ruedas',
  start: [0, 0, 0],
  goal: [10, 4, 10],
  spark: [6, 2, 5],
  sky: { top: 0xe3eef5, mid: 0xbcd6e6, low: 0xf2c4ae, sun: [0.2, 0.72], tint: 0xf4f6ff },
  blocks: [
    ...line('path', [0, 0, 0], [2, 0, 0]),       // inicio
    ...line('base', [0, -4, 0], [0, -1, 0]),
    ...line('base', [2, -4, 0], [2, -1, 0]),
    ...line('base', [0, -4, -1], [0, 1, -1]),    // torrecilla tras el inicio
    ...line('base', [4, -4, 0], [4, -1, 0]),     // eje de la primera rueda
    ...line('path', [6, 2, 4], [6, 2, 5]),       // rellano intermedio
    ...line('base', [6, -4, 4], [6, 1, 4]),
    ...line('base', [6, -4, 7], [6, 1, 7]),      // eje de la segunda rueda
    ...line('path', [10, 4, 9], [10, 4, 10]),    // llegada
    ...line('base', [10, -4, 9], [10, 3, 9]),
    ...line('base', [10, -4, 10], [10, 3, 10]),
    ...line('base', [9, -4, 10], [9, 3, 10]),    // base del faro
  ],
  rotors: [
    { pivot: [4, 0, 0], tiles: [[-1, 0], [0, 0], [1, 0]], orient: 1 },
    { pivot: [6, 2, 7], tiles: [[0, -1], [0, 0], [0, 1]], orient: 1 },
  ],
  decor: [
    { type: 'arch', at: [1, -1, 0], span: 'x' },
    { type: 'arch', at: [6, 1, 5], span: 'z' },
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [2, -1, 0] },
    { type: 'band', at: [6, 1, 4] },
    { type: 'band', at: [10, 3, 9] },
    { type: 'band', at: [10, 3, 10] },
    { type: 'band', at: [9, 3, 10] },
    { type: 'dome', at: [0, 2, -1] },
    { type: 'window', at: [0, 0, -1], face: 'z', lit: true },
    { type: 'window', at: [2, -2, 0], face: 'x' },
    { type: 'window', at: [6, 0, 4], face: 'x', lit: true },
    { type: 'window', at: [6, -1, 4], face: 'z' },
    { type: 'window', at: [6, 0, 7], face: 'x' },
    { type: 'window', at: [10, 2, 10], face: 'x', lit: true },
    { type: 'window', at: [10, 1, 10], face: 'z' },
    { type: 'window', at: [10, 0, 9], face: 'x', lit: true },
    { type: 'lighthouse', at: [9, 4, 10] },
  ],
};
