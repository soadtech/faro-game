import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * El arco sobre el cristal. El foco de la plaza gira entre tres puentes de
 * cristal, y el arco gemelo se posa sobre uno de ellos: solo lleva a la rueda
 * del brasero del sur mientras el foco lo ilumina y la rueda le tiende el
 * brazo. Cada brasero pide apuntar a un lado y esperar en un rellano a que
 * cambie la luz; al final, girando la vista, la orilla del oeste toca la
 * terraza del faro.
 */
const town = city(
  tower(-3, -6, 3, 'spire'), tower(2, -6, 4, 'dome'), tower(5, -6, 2, 'spire'),
  tower(7, -3, 3, 'spire'), tower(-8, -4, 2, 'dome'), tower(-6, -6, 1, 'spire'),
  tower(-2, 3, 0, 'dome'), tower(8, -1, 1, 'dome'), tower(3, 4, 0, 'spire'),
);

export const level33: LevelDef = {
  title: 'El arco sobre el cristal',
  start: [0, 0, 1],
  goal: [-6, 1, -1],
  rotateView: true,
  spark: [6, 0, 1],
  beacons: [[-4, 0, -4], [4, 0, -4], [5, 0, 2]],
  sky: { top: 0x1d1b48, mid: 0x4b3373, low: 0x8f4775, sun: [0.2, 0.74], tint: 0xd2c6e6 },
  blocks: [
    ...column(0, 0, 0), ...column(0, 1, 0),                              // salida
    ...line('glass', [0, 0, -1], [0, 0, -2]),                            // puente del sur, con el arco
    ...column(0, -3, -1, 'base'),                                        // pedestal del foco
    ...column(-1, -2, 0), ...column(1, -2, 0),                           // rellanos
    ...line('glass', [-1, 0, -3], [-3, 0, -3]),                          // puente del oeste
    ...line('glass', [1, 0, -3], [3, 0, -3]),                            // puente del este
    ...column(-4, -3, 0), ...column(-4, -4, 0),                          // brasero del oeste
    ...column(4, -3, 0), ...column(4, -4, 0),                            // brasero del este
    ...column(4, 0, -1, 'base'),                                         // eje de la rueda
    ...column(5, 2, 0),                                                  // brasero del sur
    ...column(6, 1, 0),                                                  // repisa de la chispa
    ...column(-6, -2, 1), ...column(-6, -1, 1), ...column(-5, -1, 1, 'base'), // terraza del faro
    ...town.blocks,
  ],
  rotors: [{ pivot: [4, 0, 0], tiles: [[0, 0], [-1, 0], [-2, 0]], orient: 1 }],
  lamps: [{ at: [0, 0, -3], dir: 2 }],
  portals: [{ a: [0, 0, -2], b: [2, 0, 0] }],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [0, -1, 1] },
    { type: 'window', at: [0, -2, 1], face: 'z', lit: true },
    { type: 'band', at: [0, -1, -3] },
    { type: 'band', at: [-1, -1, -2] },
    { type: 'band', at: [1, -1, -2] },
    { type: 'band', at: [-4, -1, -3] },
    { type: 'band', at: [-4, -1, -4] },
    { type: 'window', at: [-4, -2, -3], face: 'x', lit: true },
    { type: 'band', at: [4, -1, -3] },
    { type: 'band', at: [4, -1, -4] },
    { type: 'window', at: [4, -2, -3], face: 'x', lit: true },
    { type: 'band', at: [4, -1, 0] },
    { type: 'band', at: [5, -1, 2] },
    { type: 'window', at: [5, -2, 2], face: 'z', lit: true },
    { type: 'band', at: [6, -1, 1] },
    { type: 'band', at: [-6, 0, -2] },
    { type: 'band', at: [-6, 0, -1] },
    { type: 'window', at: [-6, -1, -1], face: 'z', lit: true },
    { type: 'arch', at: [-6, -2, -2], span: 'z' },
    { type: 'band', at: [-5, 1, -1] },
    { type: 'lighthouse', at: [-5, 2, -1] },
    ...town.decor,
  ],
};
