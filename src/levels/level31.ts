import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * La rueda de las cuatro puertas. La rueda en ángulo abre siempre dos de las
 * cuatro puertas de la plaza; tras cada una espera un brasero, y la del faro
 * solo se abre deshaciendo lo andado.
 */
const town = city(
  tower(-2, -2, 3, 'spire'), tower(0, -3, 5, 'dome'), tower(5, -3, 4, 'spire'),
  tower(7, -2, 2, 'dome'), tower(-2, 2, 1, 'spire'), tower(10, -2, 3, 'dome'),
);

export const level31: LevelDef = {
  title: 'La rueda de las cuatro puertas',
  start: [0, 0, 0],
  goal: [7, 1, 0],
  beacons: [[3, 0, 2], [4, 1, -2], [3, 2, -3]],
  spark: [2, 3, -2],
  sky: { top: 0xc9a9cf, mid: 0xe08a7c, low: 0x7e6aa0, sun: [0.24, 0.42] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0),           // salida (puerta del oeste)
    ...column(3, 0, -1, 'base'),                      // eje de la rueda
    ...column(3, 2, 0),                               // puerta del sur
    ...column(4, -2, 1),                              // repisa del ascensor
    ...column(3, -3, 2),                              // brasero alto
    ...column(2, -2, 3),                              // repisa de la chispa (en lo más alto)
    ...column(5, 0, 0),                               // puerta del este
    { kind: 'stair', at: [6, 1, 0], up: 'x' },
    ...line('base', [6, -3, 0], [6, 0, 0]),
    ...column(7, 0, 1),                               // orilla del faro
    ...column(8, 0, 1, 'base'),
    ...town.blocks,
  ],
  rotors: [
    { pivot: [3, 0, 0], tiles: [[0, 0], [-1, 0], [0, -1]], orient: 1 },
  ],
  sliders: [
    { tiles: [[3, 0, -2]], axis: 'y', min: 0, max: 3, pos: 0 }, // ascensor de la puerta del norte
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'window', at: [1, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [3, -1, 0] },
    { type: 'band', at: [3, -1, 2] },
    { type: 'window', at: [3, -2, 2], face: 'z', lit: true },
    { type: 'band', at: [4, 0, -2] },
    { type: 'window', at: [4, -1, -2], face: 'x', lit: true },
    { type: 'band', at: [3, 1, -3] },
    { type: 'window', at: [3, 0, -3], face: 'x' },
    { type: 'band', at: [2, 2, -2] },
    { type: 'window', at: [2, 1, -2], face: 'z', lit: true },
    { type: 'window', at: [2, -1, -2], face: 'z' },
    { type: 'band', at: [5, -1, 0] },
    { type: 'arch', at: [5, -2, 0], span: 'x' },
    { type: 'band', at: [7, 0, 0] },
    { type: 'window', at: [7, -1, 0], face: 'z', lit: true },
    { type: 'band', at: [8, 1, 0] },
    { type: 'lighthouse', at: [8, 2, 0] },
    ...town.decor,
  ],
};
