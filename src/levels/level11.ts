import type { LevelDef } from '../types';
import { column, line } from './helpers';

/**
 * La rueda es el único puente hasta el islote, pero en esa posición su punta
 * corta el haz que enciende el cristal. Hay que cruzar, girarla fuera de la luz
 * y orientar el espejo hacia el puente.
 */
export const level11: LevelDef = {
  title: 'La rueda que corta la luz',
  start: [2, 0, 3],
  goal: [5, 0, 0],
  spark: [1, 0, -4],
  sky: { top: 0x2a2a55, mid: 0x8a6a9a, low: 0xe2a98f, sun: [0.18, 0.6] },
  blocks: [
    ...column(1, -4, 0),      // repisa de la chispa
    ...line('path', [2, 0, 1], [2, 0, 3]),        // orilla de salida
    ...line('base', [2, -3, 1], [2, -1, 1]),
    ...line('base', [2, -3, 2], [2, -1, 2]),
    ...line('base', [2, -3, 3], [2, -1, 3]),
    { kind: 'path', at: [3, 0, -1] },             // islote
    ...line('base', [3, -3, -1], [3, -1, -1]),
    ...line('glass', [3, 0, 0], [4, 0, 0]),       // puente de cristal
    { kind: 'path', at: [5, 0, 0] },              // orilla del faro
    ...line('base', [5, -3, 0], [5, -1, 0]),
    ...line('base', [6, -3, 0], [6, 0, 0]),       // base del faro
    ...line('base', [0, -3, 2], [0, -1, 2]),      // columna del foco
    ...line('base', [0, -3, 0], [0, -1, 0]),      // columna del espejo
    ...line('base', [2, -3, -2], [2, -1, -2]),    // columna de la rueda
  ],
  rotors: [
    // Orientación 0: puente de la orilla al islote, con la punta dentro del haz
    { pivot: [2, 0, -2], tiles: [[0, 0], [0, 1], [0, 2]], orient: 3 },
  ],
  lamps: [{ at: [0, 0, 2], dir: 1, locked: true }],
  mirrors: [{ at: [0, 0, 0], state: 0 }],
  decor: [
    { type: 'band', at: [2, -1, 1] },
    { type: 'band', at: [2, -1, 2] },
    { type: 'band', at: [2, -1, 3] },
    { type: 'window', at: [2, -2, 3], face: 'z', lit: true },
    { type: 'band', at: [3, -1, -1] },
    { type: 'window', at: [3, -2, -1], face: 'x', lit: true },
    { type: 'band', at: [0, -1, 2] },
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [2, -1, -2] },
    { type: 'band', at: [5, -1, 0] },
    { type: 'window', at: [5, -2, 0], face: 'z' },
    { type: 'band', at: [6, 0, 0] },
    { type: 'lighthouse', at: [6, 1, 0] },
  ],
};
