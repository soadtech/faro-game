import type { LevelDef } from '../types';
import { line } from './helpers';

/**
 * Un ascensor sube a lo alto de la muralla; desde allí, girando la vista,
 * aparece un camino hacia abajo, y otro giro lleva hasta el faro.
 */
export const level7: LevelDef = {
  title: 'El mirador del ascensor',
  start: [0, 0, 0],
  goal: [11, 4, 2],
  rotateView: true,
  sky: { top: 0x5a4a7a, mid: 0xc48fa0, low: 0xf6c99a, sun: [0.3, 0.62] },
  blocks: [
    ...line('path', [0, 0, 0], [2, 0, 0]),      // inicio
    ...line('base', [0, -4, 0], [0, -1, 0]),
    ...line('base', [2, -4, 0], [2, -1, 0]),
    ...line('base', [3, -4, 0], [3, -1, 0]),    // foso del ascensor
    ...line('base', [3, -4, -1], [3, 4, -1]),   // muralla
    ...line('path', [6, 1, -2], [7, 1, -2]),    // patio bajo
    ...line('base', [6, -4, -2], [6, 0, -2]),
    ...line('base', [7, -4, -2], [7, 0, -2]),
    { kind: 'stair', at: [8, 2, -2], up: 'x' },
    ...line('base', [8, -4, -2], [8, 1, -2]),
    { kind: 'path', at: [9, 2, -2] },
    ...line('base', [9, -4, -2], [9, 1, -2]),
    ...line('path', [11, 4, 1], [11, 4, 2]),    // torre del faro
    ...line('base', [11, -4, 1], [11, 3, 1]),
    ...line('base', [11, -4, 2], [11, 3, 2]),
    ...line('base', [11, -4, 3], [11, 4, 3]),   // base del faro
  ],
  sliders: [
    { tiles: [[3, 0, 0]], axis: 'y', min: 0, max: 3, pos: 0 }, // ascensor
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [2, -1, 0] },
    { type: 'band', at: [3, 4, -1] },
    { type: 'dome', at: [3, 5, -1] },
    { type: 'window', at: [3, 2, -1], face: 'x', lit: true },
    { type: 'window', at: [3, 0, -1], face: 'x' },
    { type: 'band', at: [6, 0, -2] },
    { type: 'band', at: [9, 1, -2] },
    { type: 'window', at: [9, 0, -2], face: 'z', lit: true },
    { type: 'band', at: [11, 3, 1] },
    { type: 'band', at: [11, 3, 2] },
    { type: 'window', at: [11, 2, 2], face: 'x', lit: true },
    { type: 'band', at: [11, 4, 3] },
    { type: 'lighthouse', at: [11, 5, 3] },
  ],
};
