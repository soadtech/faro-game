import type { LevelDef } from '../types';
import { city, column, tower } from './helpers';

/**
 * Los arcos gemelos. Entrar en un arco lleva al otro, pero solo si los dos
 * tienen suelo: el segundo está sobre una rueda. Hay que girarla para que el
 * arco se encienda, cruzar y, montada en la rueda, llegar al faro.
 */
const town = city(tower(-2, -1, 1, 'dome'), tower(-1, 2, 0, 'spire'), tower(10, -2, 2, 'spire'), tower(11, 2, 0, 'dome'));

export const level19: LevelDef = {
  title: 'Los arcos gemelos',
  start: [0, 0, 0],
  goal: [10, 0, 0],
  spark: [6, 0, -3],
  sky: { top: 0xd9e8f2, mid: 0xc4d6ec, low: 0xe6c9d8, sun: [0.7, 0.32] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0), ...column(0, 1, 0),   // islote de salida
    ...column(6, 0, -1, 'base'),                                   // eje de la rueda
    ...column(6, -3, 0),                                           // repisa de la chispa
    ...column(9, 0, 0), ...column(10, 0, 0),                       // orilla del faro
    ...column(11, 0, 0, 'base'),
    ...town.blocks,
  ],
  rotors: [
    { pivot: [6, 0, 0], tiles: [[0, 0], [0, 1], [0, 2]], orient: 1 },
  ],
  portals: [{ a: [1, 0, 0], b: [6, 0, 2] }],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'window', at: [1, -2, 0], face: 'x', lit: true },
    { type: 'band', at: [10, -1, 0] },
    { type: 'band', at: [11, 0, 0] },
    { type: 'lighthouse', at: [11, 1, 0] },
    ...town.decor,
  ],
};
