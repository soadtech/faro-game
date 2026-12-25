import type { LevelDef } from '../types';
import { city, column, tower } from './helpers';

/**
 * El ascensor de los cuatro vientos. Un solo ascensor en medio de cuatro
 * torres: según a qué altura se pare y desde qué lado se mire, su casilla toca
 * una torre distinta. Tres braseros y, en la más alta, el faro.
 */
const night = city(
  tower(-6, -5, 3, 'spire'), tower(-2, -7, 5, 'dome'), tower(1, -7, 2, 'spire'),
  tower(5, -6, 4, 'spire'), tower(7, -2, 2, 'dome'), tower(-7, -1, 2, 'dome'),
  tower(-6, 4, 1, 'spire'), tower(6, 5, 1, 'spire'),
);

export const level35: LevelDef = {
  title: 'El ascensor de los cuatro vientos',
  start: [-2, 0, 0],
  goal: [2, 5, -3],
  rotateView: true,
  beacons: [[3, 4, 2], [-2, 3, 3], [-3, 3, -2]],
  spark: [-3, 4, 2],
  sky: { top: 0x0a1230, mid: 0x1e2b5a, low: 0x4f6096, sun: [0.7, 0.82], tint: 0x8890c2 },
  blocks: [
    ...column(-2, 0, 0), ...column(-1, 0, 0),            // plazuela de salida
    ...column(3, 2, 4),                                  // torre del este (brasero)
    ...column(-2, 3, 3),                                 // torre del sur (brasero)
    ...column(-3, -2, 3),                                // torre del oeste (brasero)
    ...column(-3, 2, 4),                                 // torre de la chispa
    ...column(2, -3, 5),                                 // torre del faro
    ...column(2, -4, 5, 'base'),                         // base del faro
    ...night.blocks,
  ],
  sliders: [
    { tiles: [[0, 0, 0]], axis: 'y', min: 0, max: 3, pos: 0 }, // ascensor de los cuatro vientos
  ],
  decor: [
    { type: 'band', at: [-2, -1, 0] },
    { type: 'band', at: [-1, -1, 0] },
    { type: 'window', at: [-1, -2, 0], face: 'x', lit: true },
    { type: 'band', at: [3, 3, 2] },
    { type: 'window', at: [3, 2, 2], face: 'x', lit: true },
    { type: 'window', at: [3, 0, 2], face: 'z', lit: true },
    { type: 'window', at: [3, -2, 2], face: 'x' },
    { type: 'band', at: [-2, 2, 3] },
    { type: 'window', at: [-2, 1, 3], face: 'z', lit: true },
    { type: 'window', at: [-2, -1, 3], face: 'x', lit: true },
    { type: 'band', at: [-3, 2, -2] },
    { type: 'window', at: [-3, 1, -2], face: 'x', lit: true },
    { type: 'window', at: [-3, -1, -2], face: 'z' },
    { type: 'band', at: [-3, 3, 2] },
    { type: 'window', at: [-3, 2, 2], face: 'z', lit: true },
    { type: 'window', at: [-3, 0, 2], face: 'x' },
    { type: 'band', at: [2, 4, -3] },
    { type: 'window', at: [2, 3, -3], face: 'x', lit: true },
    { type: 'window', at: [2, 1, -3], face: 'z', lit: true },
    { type: 'window', at: [2, -1, -3], face: 'x', lit: true },
    { type: 'band', at: [2, 5, -4] },
    { type: 'window', at: [2, 3, -4], face: 'x', lit: true },
    { type: 'lighthouse', at: [2, 6, -4] },
    ...night.decor,
  ],
};
