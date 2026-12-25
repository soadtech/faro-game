import type { LevelDef } from '../types';
import { line } from './helpers';

/** De noche: un ascensor sube a la muralla y un carro deslizante lleva hasta una torre imposible */
export const level3: LevelDef = {
  title: 'Ascensor nocturno',
  start: [0, 0, 0],
  goal: [9, 5, 2],
  spark: [2, 2, -2],
  sky: { top: 0x0f1d3a, mid: 0x23406b, low: 0x4f6f99, sun: [0.24, 0.8], tint: 0x8090c4 },
  blocks: [
    ...line('path', [0, 0, 0], [1, 0, 0]),       // inicio
    ...line('base', [0, -4, 0], [0, -1, 0]),
    ...line('base', [1, -4, 0], [1, -1, 0]),
    ...line('base', [2, -4, 0], [2, -1, 0]),     // foso del ascensor
    ...line('base', [2, -4, -1], [2, 1, -1]),    // muralla
    ...line('base', [2, -4, -2], [2, 1, -2]),
    ...line('path', [2, 2, -1], [2, 2, -2]),     // camino de ronda
    ...line('base', [6, -4, -2], [6, 1, -2]),    // tope del raíl
    ...line('base', [9, -4, 1], [9, 4, 1]),      // torre de llegada
    ...line('base', [9, -4, 2], [9, 4, 2]),
    ...line('path', [9, 5, 1], [9, 5, 2]),
    ...line('base', [8, -4, 2], [8, 5, 2]),      // base del faro
  ],
  sliders: [
    { tiles: [[2, 0, 0]], axis: 'y', min: 0, max: 2, pos: 2 },  // ascensor
    { tiles: [[3, 2, -2]], axis: 'x', min: 0, max: 2, pos: 2 }, // carro sobre raíl
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'band', at: [2, 1, -1] },
    { type: 'band', at: [2, 1, -2] },
    { type: 'band', at: [9, 4, 1] },
    { type: 'band', at: [9, 4, 2] },
    { type: 'band', at: [8, 5, 2] },
    { type: 'window', at: [2, 0, -1], face: 'x', lit: true },
    { type: 'window', at: [2, -1, -2], face: 'x', lit: true },
    { type: 'window', at: [6, 0, -2], face: 'x' },
    { type: 'window', at: [6, 0, -2], face: 'z', lit: true },
    { type: 'window', at: [9, 3, 2], face: 'x', lit: true },
    { type: 'window', at: [9, 1, 2], face: 'x' },
    { type: 'window', at: [9, 2, 2], face: 'z', lit: true },
    { type: 'window', at: [9, 0, 1], face: 'x', lit: true },
    { type: 'window', at: [8, 3, 2], face: 'z', lit: true },
    { type: 'window', at: [0, -2, 0], face: 'z', lit: true },
    { type: 'lighthouse', at: [8, 6, 2] },
  ],
};
