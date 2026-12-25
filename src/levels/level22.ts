import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * Las cornisas doradas. El ascensor de la plaza no llega a
 * ninguna cornisa… salvo por ilusión: a cada altura, y mirado desde cada
 * lado, toca una distinta. En una se gira el foco, en otra el espejo, y en la
 * tercera espera el puente de cristal que lleva al faro.
 */
const towers = city(
  tower(2, -3, 4, 'spire'), tower(4, -2, 2, 'dome'), tower(-1, -4, 5, 'dome'),
  tower(-4, -3, 3, 'spire'), tower(6, 0, 3, 'spire'), tower(6, 4, 1, 'dome'),
  tower(-7, 1, 2, 'dome'), tower(-6, 5, 5, 'spire'), tower(2, 6, 2, 'spire'),
  tower(2, 9, 3, 'dome'), tower(5, -4, 5, 'spire'), tower(-7, -2, 4, 'spire'),
);

export const level22: LevelDef = {
  title: 'Las cornisas doradas',
  start: [2, 0, 0],
  goal: [-2, 3, 5],
  spark: [2, 3, -1],
  rotateView: true,
  sky: { top: 0xd9eaf6, mid: 0xf4ddb0, low: 0xf1b48f, sun: [0.76, 0.4] },
  blocks: [
    ...column(1, 0, 0), ...column(2, 0, 0),       // plaza
    ...column(3, 2, 3), ...column(4, 2, 3),       // cornisa del foco (vista 0, ascensor a 1)
    { kind: 'path', at: [4, 3, 3] },
    ...line('base', [4, -3, 3], [4, 2, 3]),
    ...column(-2, -1, 4), ...column(-2, -2, 4),   // cornisa del espejo (vista 2, ascensor a 3)
    ...column(-1, 2, 3), ...column(-1, 3, 3),     // cornisa del puente (vista 1, ascensor a 2)
    ...line('glass', [-1, 3, 4], [-1, 3, 5]),     // puente de cristal
    ...column(-2, 5, 3),                          // orilla del faro
    ...line('base', [-3, -3, 5], [-3, 3, 5]),     // base del faro
    ...line('base', [-4, -3, 7], [-4, 2, 7]),     // columna del foco
    ...line('base', [-1, -3, 7], [-1, 2, 7]),     // columna del espejo
    ...column(2, -1, 3),                          // balcón de la chispa (vista 3, ascensor a 2)
    ...towers.blocks,
  ],
  sliders: [
    { tiles: [[0, 0, 0]], axis: 'y', min: 0, max: 3, pos: 0 }, // el ascensor
  ],
  lamps: [{ at: [-4, 3, 7], dir: 3, locked: true }],
  mirrors: [{ at: [-1, 3, 7], state: 0, locked: true }],
  buttons: [
    { at: [4, 3, 3], mech: 1, state: 0 },          // apunta el foco al espejo
    { at: [-2, 4, -2], mech: 2, state: 1 },        // gira el espejo hacia el puente
  ],
  decor: [
    { type: 'band', at: [1, -1, 0] },
    { type: 'band', at: [2, -1, 0] },
    { type: 'window', at: [2, -2, 0], face: 'x', lit: true },
    { type: 'band', at: [3, 2, 2] },
    { type: 'band', at: [4, 2, 2] },
    { type: 'band', at: [4, 2, 3] },
    { type: 'window', at: [4, 1, 2], face: 'x', lit: true },
    { type: 'window', at: [4, -1, 3], face: 'z' },
    { type: 'band', at: [-2, 3, -1] },
    { type: 'band', at: [-2, 3, -2] },
    { type: 'window', at: [-2, 2, -1], face: 'x', lit: true },
    { type: 'band', at: [-1, 2, 2] },
    { type: 'band', at: [-1, 2, 3] },
    { type: 'window', at: [-1, 1, 3], face: 'z', lit: true },
    { type: 'band', at: [-2, 2, 5] },
    { type: 'window', at: [-2, 1, 5], face: 'z', lit: true },
    { type: 'band', at: [-3, 3, 5] },
    { type: 'lighthouse', at: [-3, 4, 5] },
    { type: 'band', at: [-4, 2, 7] },
    { type: 'band', at: [-1, 2, 7] },
    { type: 'band', at: [2, 2, -1] },
    { type: 'window', at: [2, 0, -1], face: 'x', lit: true },
    ...towers.decor,
  ],
};
