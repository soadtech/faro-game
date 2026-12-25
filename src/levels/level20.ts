import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * Las tres hogueras. El faro no se abre hasta que ardan los tres braseros:
 * cada uno espera al final de un brazo de la rueda en cruz, y a la rueda
 * siempre le falta un brazo.
 */
const town = city(tower(-2, -2, 2, 'spire'), tower(5, -2, 1, 'dome'), tower(-2, 4, 0, 'dome'), tower(7, -1, 2, 'spire'));

export const level20: LevelDef = {
  title: 'Las tres hogueras',
  start: [-1, 0, 1],
  goal: [5, 0, 1],
  beacons: [[2, 0, -1], [4, 0, 1], [2, 0, 3]],
  spark: [2, 1, -3],
  sky: { top: 0xf2d9c4, mid: 0xeab79a, low: 0xc98f8f, sun: [0.3, 0.3] },
  blocks: [
    ...column(-1, 1, 0), ...column(0, 1, 0),          // salida
    ...column(2, 1, -1, 'base'),                      // eje de la rueda
    ...column(2, -1, 0),                              // brasero del norte
    { kind: 'stair', at: [2, 1, -2], up: '-z' },      // escalera de la chispa
    ...line('base', [2, -3, -2], [2, 0, -2]),
    ...column(2, -3, 1),
    ...column(4, 1, 0), ...column(5, 1, 0),           // brasero del este y orilla del faro
    ...column(6, 1, 0, 'base'),
    ...column(2, 3, 0), ...column(2, 4, 0, 'base'),   // brasero del sur
    ...town.blocks,
  ],
  rotors: [
    { pivot: [2, 0, 1], tiles: [[0, 0], [-1, 0], [1, 0], [0, -1]], orient: 3 },
  ],
  decor: [
    { type: 'band', at: [-1, -1, 1] },
    { type: 'band', at: [0, -1, 1] },
    { type: 'window', at: [0, -2, 1], face: 'x', lit: true },
    { type: 'band', at: [2, 0, -3] },
    { type: 'band', at: [5, -1, 1] },
    { type: 'band', at: [6, 0, 1] },
    { type: 'lighthouse', at: [6, 1, 1] },
    { type: 'band', at: [2, -1, 3] },
    ...town.decor,
  ],
};
