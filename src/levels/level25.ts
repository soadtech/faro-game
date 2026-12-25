import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * El arco de la torre sola. El segundo arco está en lo alto de una torre que
 * no toca nada: desde cada vista se une a una terraza distinta. Hay que
 * girar la cámara para encender el brasero y otra vez para llegar al faro.
 */
const town = city(
  tower(3, -6, 3, 'spire'), tower(12, -5, 2, 'dome'), tower(8, -7, 4, 'spire'),
  tower(-3, -1, 2, 'dome'), tower(-2, 6, 1, 'spire'), tower(11, 2, 1, 'dome'),
);

export const level25: LevelDef = {
  title: 'La torre sin puentes',
  start: [5, 0, -4],
  goal: [0, 0, 3],
  rotateView: true,
  beacons: [[10, 0, -3]],
  spark: [-3, 2, 1],
  sky: { top: 0xe0f1ee, mid: 0xc8dbef, low: 0xdcc9e6, sun: [0.72, 0.28] },
  blocks: [
    ...column(5, -4, 0), ...column(6, -4, 0),     // salida
    ...line('base', [5, -3, 0], [5, 2, 0]),       // la torre sola
    { kind: 'path', at: [5, 3, 0] },
    ...column(9, -3, 0), ...column(10, -3, 0),    // terraza del brasero (vista 1)
    ...column(1, 3, 0), ...column(0, 3, 0),       // terraza del faro (vista 3)
    ...column(0, 2, 0, 'base'),                   // base del faro
    ...column(-3, 1, 2),                          // pilar de la chispa (vista 2, desde el faro)
    ...town.blocks,
  ],
  portals: [{ a: [6, 0, -4], b: [5, 3, 0] }],
  decor: [
    { type: 'band', at: [5, -1, -4] },
    { type: 'band', at: [6, -1, -4] },
    { type: 'band', at: [5, 2, 0] },
    { type: 'window', at: [5, 1, 0], face: 'x', lit: true },
    { type: 'window', at: [5, -1, 0], face: 'z', lit: true },
    { type: 'band', at: [9, -1, -3] },
    { type: 'band', at: [10, -1, -3] },
    { type: 'band', at: [1, -1, 3] },
    { type: 'band', at: [0, -1, 3] },
    { type: 'band', at: [0, 0, 2] },
    { type: 'lighthouse', at: [0, 1, 2] },
    { type: 'band', at: [-3, 1, 1] },
    ...town.decor,
  ],
};
