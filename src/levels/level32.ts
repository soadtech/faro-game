import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * Las brasas del espejo. La rueda que abre el arco gemelo es la misma que
 * corta el haz: hay que entrar por el arco, ir montada hasta el brasero del
 * norte, volver por él y apartar la rueda para que el espejo reparta la luz
 * entre los dos puentes. Al final, girando la vista, la orilla del este toca
 * la terraza del faro.
 */
const town = city(
  tower(-3, -6, 3, 'spire'), tower(-1, -9, 1, 'dome'), tower(4, -8, 4, 'spire'),
  tower(6, -7, 2, 'dome'), tower(9, -8, 3, 'spire'), tower(12, -6, 5, 'spire'),
  tower(0, -11, 3, 'spire'), tower(13, -3, 2, 'dome'), tower(2, -10, 2, 'spire'),
);

export const level32: LevelDef = {
  title: 'Las brasas del espejo',
  start: [3, 0, 1],
  goal: [10, 2, -3],
  rotateView: true,
  view: 1,
  spark: [-2, 0, -4],
  beacons: [[-1, 0, -1], [7, 0, -3], [1, 0, -7]],
  sky: { top: 0x2b2458, mid: 0x6b3d7d, low: 0xb5527a, sun: [0.72, 0.7], tint: 0xeadcf2 },
  blocks: [
    ...column(3, 1, 0), ...column(3, 0, 0),                              // salida, con el arco gemelo
    ...column(2, -1, 0), ...column(3, -1, 0), ...column(4, -1, 0),       // plaza del espejo
    ...line('glass', [0, 0, -2], [2, 0, -2]),                            // puente del oeste
    ...line('glass', [4, 0, -2], [6, 0, -2]),                            // puente del este
    ...column(3, -2, -1, 'base'),                                        // pedestal del espejo
    ...column(3, -5, -1, 'base'),                                        // pedestal del foco
    ...column(-1, -2, 0), ...column(-1, -1, 0),                          // brasero del oeste
    ...column(1, -3, 0, 'base'),                                         // tope de la rueda
    ...column(1, -4, -1, 'base'),                                        // eje de la rueda
    ...column(-2, -4, 0),                                                // repisa de la chispa
    ...column(1, -7, 0),                                                 // brasero del norte
    ...column(7, -2, 0), ...column(7, -3, 0), ...column(7, -4, 0),       // brasero del este
    ...column(10, -2, 2), ...column(10, -3, 2), ...column(10, -4, 2, 'base'), // terraza del faro
    ...town.blocks,
  ],
  rotors: [{ pivot: [1, 0, -4], tiles: [[0, 0], [1, 0], [2, 0]], orient: 0 }],
  lamps: [{ at: [3, 0, -5], dir: 3, locked: true }],
  mirrors: [{ at: [3, 0, -2], state: 0 }],
  portals: [{ a: [3, 0, 0], b: [3, 0, -4] }],
  decor: [
    { type: 'band', at: [3, -1, 1] },
    { type: 'band', at: [3, -1, 0] },
    { type: 'window', at: [3, -2, 1], face: 'z', lit: true },
    { type: 'band', at: [2, -1, -1] },
    { type: 'band', at: [4, -1, -1] },
    { type: 'arch', at: [4, -2, -1], span: 'x' },
    { type: 'band', at: [3, -1, -2] },
    { type: 'band', at: [3, -1, -5] },
    { type: 'band', at: [-1, -1, -2] },
    { type: 'band', at: [-1, -1, -1] },
    { type: 'window', at: [-1, -2, -1], face: 'x', lit: true },
    { type: 'band', at: [1, 0, -3] },
    { type: 'band', at: [-2, -1, -4] },
    { type: 'band', at: [1, -1, -7] },
    { type: 'window', at: [1, -2, -7], face: 'x' },
    { type: 'band', at: [7, -1, -2] },
    { type: 'band', at: [7, -1, -3] },
    { type: 'band', at: [7, -1, -4] },
    { type: 'window', at: [7, -2, -3], face: 'x', lit: true },
    { type: 'band', at: [10, 1, -2] },
    { type: 'band', at: [10, 1, -3] },
    { type: 'window', at: [10, 0, -2], face: 'x', lit: true },
    { type: 'window', at: [10, -1, -2], face: 'z' },
    { type: 'band', at: [10, 2, -4] },
    { type: 'lighthouse', at: [10, 3, -4] },
    ...town.decor,
  ],
};
