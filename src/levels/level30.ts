import type { LevelDef } from '../types';
import { city, column, tower } from './helpers';

/**
 * El brasero del otro lado. La rueda de la plaza manda a dos callejones
 * ciegos, pero cada uno sigue en pantalla si se mira desde otra esquina: el
 * del norte sube a la terraza del brasero y del botón que tiende el puente
 * del faro; el del sur, desde la esquina de enfrente, al último brasero.
 */
const town = city(
  tower(-1, -2, 2, 'spire'), tower(1, -3, 4, 'dome'), tower(12, 1, 2, 'dome'),
  tower(8, -3, 3, 'spire'), tower(9, -2, 1, 'dome'), tower(11, -1, 4, 'spire'),
  tower(7, 4, 2, 'spire'), tower(-2, -4, 3, 'dome'), tower(3, -6, 5, 'spire'),
);

export const level30: LevelDef = {
  title: 'El brasero del otro lado',
  start: [0, 0, 0],
  goal: [9, 0, 0],
  rotateView: true,
  view: 1,
  beacons: [[5, 0, 0], [5, 2, -5], [4, 1, 4]],
  spark: [2, 1, -4],
  sky: { top: 0xe4c0d0, mid: 0xe8957f, low: 0x9d7aa8, sun: [0.7, 0.4] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0),           // salida
    ...column(3, 0, -1, 'base'),                      // eje de la rueda de la plaza
    ...column(3, -2, 0),                              // callejón del norte
    ...column(3, 2, 0),                               // callejón del sur
    ...column(5, 0, 0),                               // brasero de la avenida
    ...column(5, -5, 2), ...column(5, -6, 2),         // terraza del brasero y del botón (vista 3)
    ...column(4, 4, 1),                               // brasero del sur (vista 0)
    ...column(2, -4, 1),                              // repisa de la chispa (vista 2)
    ...column(7, 0, -1, 'base'),                      // eje de la rueda del faro
    ...column(9, 0, 0),                               // orilla del faro
    ...column(10, 0, 0, 'base'),
    ...town.blocks,
  ],
  rotors: [
    { pivot: [3, 0, 0], tiles: [[-1, 0], [0, 0], [1, 0]], orient: 0 },
    { pivot: [7, 0, 0], tiles: [[-1, 0], [0, 0], [1, 0]], orient: 1, locked: true },
  ],
  buttons: [
    { at: [5, 2, -6], mech: 1, state: 0 },          // tiende el puente del faro
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'arch', at: [1, -2, 0], span: 'x' },
    { type: 'band', at: [3, -1, -2] },
    { type: 'band', at: [3, -1, 2] },
    { type: 'band', at: [5, -1, 0] },
    { type: 'window', at: [5, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [5, 1, -5] },
    { type: 'band', at: [5, 1, -6] },
    { type: 'window', at: [5, 0, -5], face: 'x', lit: true },
    { type: 'window', at: [5, -1, -5], face: 'z' },
    { type: 'window', at: [5, 0, -6], face: 'x' },
    { type: 'band', at: [4, 0, 4] },
    { type: 'band', at: [2, 0, -4] },
    { type: 'band', at: [9, -1, 0] },
    { type: 'band', at: [10, 0, 0] },
    { type: 'lighthouse', at: [10, 1, 0] },
    ...town.decor,
  ],
};
