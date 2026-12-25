import type { LevelDef } from '../types';
import { city, column, tower } from './helpers';

/**
 * Las dos parejas. Un arco lleva a la rueda y otro saca de ella hasta el
 * ascensor del faro: la rueda tiene que apuntar a cada arco en su momento,
 * pasando por el brasero, y el ascensor esperar arriba.
 */
const town = city(
  tower(-2, -2, 2, 'spire'), tower(0, -4, 3, 'dome'), tower(3, -5, 4, 'spire'),
  tower(8, -5, 2, 'dome'), tower(12, -4, 5, 'spire'), tower(15, -2, 3, 'dome'),
  tower(-2, 3, 1, 'dome'), tower(-1, 5, 1, 'spire'),
);

export const level26: LevelDef = {
  title: 'Las dos parejas',
  start: [0, 0, 0],
  goal: [11, 1, -2],
  beacons: [[8, 0, 0]],
  spark: [9, 0, -2],
  sky: { top: 0xd5e7f3, mid: 0xc2d5ec, low: 0xcfe7dc, sun: [0.5, 0.26] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0),       // salida
    ...column(5, 0, -1, 'base'),                  // eje de la rueda
    ...column(8, 0, 0), ...column(9, 0, 0, 'base'), // brasero del este
    ...column(11, -2, 1),                         // orilla del faro (ascensor a media altura)
    ...column(12, -2, 1, 'base'),                 // base del faro
    ...column(9, -2, 0),                          // repisa de la chispa (ascensor abajo)
    ...town.blocks,
  ],
  rotors: [
    { pivot: [5, 0, 0], tiles: [[0, 0], [0, 1], [0, 2]], orient: 1 },
  ],
  sliders: [
    { tiles: [[10, 0, -2]], axis: 'y', min: 0, max: 2, pos: 0 },
  ],
  portals: [
    { a: [1, 0, 0], b: [5, 0, 2] },
    { a: [5, 0, -2], b: [10, 2, -2] },
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'window', at: [1, -2, 0], face: 'x', lit: true },
    { type: 'band', at: [8, -1, 0] },
    { type: 'band', at: [9, 0, 0] },
    { type: 'band', at: [11, 0, -2] },
    { type: 'window', at: [11, -1, -2], face: 'x', lit: true },
    { type: 'band', at: [12, 1, -2] },
    { type: 'lighthouse', at: [12, 2, -2] },
    { type: 'band', at: [9, -1, -2] },
    ...town.decor,
  ],
};
