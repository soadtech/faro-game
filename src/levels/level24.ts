import type { LevelDef } from '../types';
import { city, column, tower } from './helpers';

/**
 * Los dos ascensores. Cada arco vive en un ascensor, a su propia altura: el
 * de la salida arriba del todo y el del faro abajo. Solo se cruza cuando los
 * dos ascensores están a la vez a la altura de su arco.
 */
const town = city(
  tower(-2, -1, 2, 'spire'), tower(-1, -3, 4, 'dome'), tower(3, -3, 3, 'spire'),
  tower(5, -4, 2, 'dome'), tower(9, -3, 4, 'spire'), tower(11, -1, 2, 'dome'),
  tower(-1, 2, 0, 'dome'), tower(13, 2, 1, 'spire'),
);

export const level24: LevelDef = {
  title: 'Los dos ascensores',
  start: [0, 0, 0],
  goal: [8, 1, 0],
  spark: [7, 2, -1],
  sky: { top: 0xdcebf5, mid: 0xc7d9ef, low: 0xdacbe8, sun: [0.28, 0.3] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0),       // salida
    ...column(7, -1, 2),                          // repisa de la chispa (arriba del segundo ascensor)
    ...column(8, 0, 1),                           // orilla del faro
    ...column(9, 0, 1, 'base'),                   // base del faro
    ...town.blocks,
  ],
  sliders: [
    { tiles: [[2, 0, 0]], axis: 'y', min: 0, max: 2, pos: 0 }, // ascensor de la salida
    { tiles: [[7, 0, 0]], axis: 'y', min: 0, max: 2, pos: 1 }, // ascensor del faro
  ],
  portals: [{ a: [2, 2, 0], b: [7, 0, 0] }],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'window', at: [1, -2, 0], face: 'x', lit: true },
    { type: 'band', at: [7, 1, -1] },
    { type: 'window', at: [7, -1, -1], face: 'x', lit: true },
    { type: 'band', at: [8, 0, 0] },
    { type: 'window', at: [8, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [9, 1, 0] },
    { type: 'lighthouse', at: [9, 2, 0] },
    ...town.decor,
  ],
};
