import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * El arco encendido. El arco gemelo del norte se apoya en un cristal y solo
 * existe mientras el foco lo alumbra; al otro lado hay que girar ese mismo foco,
 * que apaga el arco por el que has venido y enciende el puente del este. Un
 * segundo arco lleva a la rueda, y la rueda y el último haz, al faro.
 */
const town = city(
  tower(-1, -2, 2, 'spire'), tower(0, -3, 3, 'dome'), tower(2, -4, 1, 'spire'),
  tower(6, -4, 3, 'spire'), tower(7, -3, 1, 'dome'), tower(5, -5, 4, 'spire'),
  tower(-2, 1, 1, 'dome'), tower(-1, 3, 0, 'spire'), tower(10, 1, 0, 'dome'),
  tower(0, 5, 1, 'spire'), tower(3, -5, 2, 'dome'),
);

export const level27: LevelDef = {
  title: 'El arco encendido',
  start: [0, 0, 0],
  goal: [3, 0, 5],
  beacons: [[5, 0, -2], [8, 0, -1]],
  spark: [5, 0, 2],
  portals: [
    { a: [1, 0, -1], b: [3, 0, -1] },             // al cristal del norte
    { a: [8, 0, 1], b: [5, 0, 5] },               // a la rueda (solo con el brazo al sur)
  ],
  sky: { top: 0xcde6f1, mid: 0xb3d2ea, low: 0xcbbfe6, sun: [0.76, 0.26] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0), ...column(2, 0, 0), // plaza de salida
    ...column(1, -1, 0),
    ...column(3, 0, -1, 'base'),                  // columna del foco
    { kind: 'glass', at: [3, 0, -1] },            // cristal del arco del norte
    ...column(4, -1, 0), ...column(4, -2, 0), ...column(5, -2, 0), // terraza norte
    ...line('glass', [4, 0, 0], [6, 0, 0]),       // puente del este
    ...column(7, 0, 0), ...column(8, 0, 0),       // muelle del este
    ...column(8, -1, 0), ...column(8, 1, 0),
    ...column(5, 4, -1, 'base'),                  // eje de la rueda
    ...column(5, 2, 0),                           // repisa de la chispa
    ...line('glass', [3, 0, 1], [3, 0, 4]),       // puente del sur
    ...column(3, 5, 0),                           // orilla del faro
    ...column(2, 5, 0, 'base'),
    ...town.blocks,
  ],
  rotors: [
    { pivot: [5, 0, 4], tiles: [[0, 0], [1, 0]], orient: 0 },
  ],
  lamps: [{ at: [3, 0, 0], dir: 3 }],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'band', at: [2, -1, 0] },
    { type: 'arch', at: [1, -2, 0], span: 'x' },
    { type: 'band', at: [1, -1, -1] },
    { type: 'band', at: [3, -1, 0] },
    { type: 'window', at: [3, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [4, -1, -1] },
    { type: 'band', at: [5, -1, -2] },
    { type: 'window', at: [5, -2, -2], face: 'x', lit: true },
    { type: 'band', at: [7, -1, 0] },
    { type: 'band', at: [8, -1, 0] },
    { type: 'arch', at: [7, -2, 0], span: 'x' },
    { type: 'band', at: [8, -1, -1] },
    { type: 'band', at: [8, -1, 1] },
    { type: 'band', at: [5, -1, 2] },
    { type: 'band', at: [3, -1, 5] },
    { type: 'band', at: [2, 0, 5] },
    { type: 'lighthouse', at: [2, 1, 5] },
    ...town.decor,
  ],
};
