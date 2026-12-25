import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * Las hogueras de los tres pisos. Cada brasero arde a una altura distinta
 * alrededor del ascensor, pero el brazo de la rueda cruza su hueco: rueda y
 * ascensor se estorban, y hay que turnarlos para llegar a los tres pisos.
 */
const town = city(
  tower(-2, -2, 3, 'spire'), tower(0, -3, 5, 'dome'), tower(4, -3, 3, 'spire'),
  tower(5, -1, 4, 'dome'), tower(-3, 1, 2, 'spire'), tower(6, 2, 2, 'spire'),
  tower(-2, 4, 0, 'dome'), tower(7, -4, 3, 'dome'),
);

export const level29: LevelDef = {
  title: 'Las hogueras de los tres pisos',
  start: [0, 0, 0],
  goal: [2, 2, -2],
  beacons: [[-1, 0, 1], [2, 1, 3], [2, 2, -1]],
  spark: [3, 3, 0],
  sky: { top: 0xf0cfc8, mid: 0xeda68c, low: 0xb98aa6, sun: [0.32, 0.36] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0),           // salida
    ...column(2, 1, 0, 'base'),                       // eje de la rueda
    { kind: 'stair', at: [0, 1, 1], up: 'x' },        // escalera al brasero de abajo
    ...line('base', [0, -3, 1], [0, 0, 1]),
    ...column(-1, 1, 0),                              // brasero de abajo (oeste)
    ...column(2, 3, 1),                               // brasero del medio (sur)
    ...column(2, -1, 2),                              // brasero de arriba (norte)
    ...column(2, -2, 2),                              // orilla del faro
    ...column(2, -3, 2, 'base'),
    ...column(3, 0, 3),                               // repisa de la chispa (este, en lo alto)
    ...town.blocks,
  ],
  rotors: [
    { pivot: [2, 1, 1], tiles: [[0, 0], [0, -1]], orient: 0 },  // el brazo empieza dentro del hueco
  ],
  sliders: [
    { tiles: [[2, 0, 0]], axis: 'y', min: 0, max: 3, pos: 0 }, // ascensor
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'window', at: [1, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [-1, -1, 1] },
    { type: 'band', at: [0, 0, 1] },
    { type: 'window', at: [0, -1, 1], face: 'z', lit: true },
    { type: 'band', at: [2, 0, 1] },
    { type: 'band', at: [2, 0, 3] },
    { type: 'window', at: [2, -1, 3], face: 'z', lit: true },
    { type: 'band', at: [2, 1, -1] },
    { type: 'window', at: [2, 0, -1], face: 'x', lit: true },
    { type: 'band', at: [2, 1, -2] },
    { type: 'window', at: [2, -1, -2], face: 'x' },
    { type: 'band', at: [2, 2, -3] },
    { type: 'lighthouse', at: [2, 3, -3] },
    { type: 'band', at: [3, 2, 0] },
    { type: 'window', at: [3, 1, 0], face: 'x', lit: true },
    { type: 'window', at: [3, -1, 0], face: 'z' },
    ...town.decor,
  ],
};
