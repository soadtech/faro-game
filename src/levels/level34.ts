import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * El arco de vidrio. Uno de los arcos gemelos está sobre cristal, en lo alto
 * de la torre, y solo existe mientras lo ilumina el foco de arriba; pero el
 * ascensor que sube hasta allí se queda en mitad de ese haz.
 */
const night = city(
  tower(-2, -4, 4, 'spire'), tower(0, -5, 6, 'dome'), tower(2, -6, 3, 'spire'),
  tower(5, -5, 5, 'spire'), tower(7, -4, 2, 'dome'), tower(-3, -1, 2, 'dome'),
  tower(-3, 2, 1, 'spire'), tower(8, -1, 3, 'spire'),
);

export const level34: LevelDef = {
  title: 'El arco de vidrio',
  start: [0, 0, 0],
  goal: [1, 3, -3],
  beacons: [[3, 3, -3], [1, 0, 3]],
  spark: [5, 0, -2],
  portals: [{ a: [0, 0, 3], b: [0, 3, -2] }],
  sky: { top: 0x0b1330, mid: 0x1f2d5c, low: 0x52639a, sun: [0.22, 0.78], tint: 0x8a92c4 },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0),              // orilla de salida
    ...line('glass', [2, 0, 0], [3, 0, 0]),              // puente de cristal de abajo
    ...column(4, 0, -1, 'base'),                         // columna del foco de abajo
    ...column(3, -1, 0),                                 // rellano del ascensor
    ...line('glass', [4, 0, -1], [4, 0, -2]),            // cristal de la chispa
    ...column(5, -2, 0),                                 // repisa de la chispa
    ...column(3, -3, 3), ...column(2, -3, 3),            // torre del brasero
    ...line('glass', [0, 3, -2], [2, 3, -2]),            // pasarela de cristal alta, con el arco
    ...column(6, -2, 2, 'base'),                         // columna del foco alto
    ...column(1, -3, 3),                                 // orilla del faro
    ...column(0, -3, 3, 'base'),                         // base del faro
    ...column(0, 3, 0), ...column(1, 3, 0),              // islote del arco
    ...night.blocks,
  ],
  sliders: [
    { tiles: [[3, 0, -2]], axis: 'y', min: 0, max: 3, pos: 0 }, // ascensor
  ],
  lamps: [
    { at: [4, 0, 0], dir: 0 },
    { at: [6, 3, -2], dir: 0 },
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'window', at: [1, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [4, -1, 0] },
    { type: 'band', at: [3, -1, -1] },
    { type: 'band', at: [5, -1, -2] },
    { type: 'band', at: [3, 2, -3] },
    { type: 'band', at: [2, 2, -3] },
    { type: 'window', at: [2, 1, -3], face: 'z', lit: true },
    { type: 'window', at: [3, 0, -3], face: 'x', lit: true },
    { type: 'window', at: [2, -1, -3], face: 'z' },
    { type: 'band', at: [6, 2, -2] },
    { type: 'window', at: [6, 1, -2], face: 'x', lit: true },
    { type: 'window', at: [6, -1, -2], face: 'z' },
    { type: 'band', at: [1, 2, -3] },
    { type: 'band', at: [0, 3, -3] },
    { type: 'lighthouse', at: [0, 4, -3] },
    { type: 'band', at: [0, -1, 3] },
    { type: 'band', at: [1, -1, 3] },
    { type: 'window', at: [1, -2, 3], face: 'x', lit: true },
    ...night.decor,
  ],
};
