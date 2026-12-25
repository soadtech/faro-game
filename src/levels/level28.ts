import type { LevelDef } from '../types';
import { city, column, tower } from './helpers';

/**
 * El espejo al otro lado. Los dos arcos gemelos se apoyan en cristales que el
 * foco alumbra por turnos, y el espejo que reparte su haz solo lo mueven los
 * botones que hay al otro lado de cada arco: hay que cruzar, redirigir la luz
 * desde allí y volver por el otro arco. Al final, girando la vista, el muelle
 * del sur toca la torre del faro.
 */
const town = city(
  tower(-1, -2, 2, 'spire'), tower(0, -4, 3, 'dome'), tower(2, -3, 1, 'spire'),
  tower(5, -5, 4, 'spire'), tower(7, -5, 2, 'dome'), tower(9, -3, 1, 'dome'),
  tower(-2, -4, 1, 'dome'), tower(3, -6, 3, 'dome'), tower(-4, 0, 2, 'spire'),
);

export const level28: LevelDef = {
  title: 'El espejo al otro lado',
  start: [0, 0, 0],
  goal: [11, 2, 0],
  rotateView: true,
  beacons: [[5, 0, -3], [7, 0, -1]],
  spark: [-2, 2, 3],
  portals: [
    { a: [1, 0, -1], b: [3, 0, -1] },             // de la plaza al cristal del norte
    { a: [7, 0, -3], b: [3, 0, 1] },              // del barrio del este al cristal del sur
  ],
  sky: { top: 0xbfe2ea, mid: 0xa6cbe6, low: 0xd3c3ec, sun: [0.3, 0.78] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0), ...column(2, 0, 0), // plaza de salida
    ...column(1, -1, 0),
    ...column(3, 0, -1, 'base'),                  // columna del foco
    { kind: 'glass', at: [3, 0, -1] },            // cristal del arco del norte
    ...column(3, -2, 0), ...column(4, -2, 0), ...column(5, -2, 0), // calle del norte
    ...column(4, -3, 0), ...column(5, -3, 0),
    { kind: 'glass', at: [6, 0, -2] },            // paso de cristal del norte (espejo hacia -z)
    ...column(7, -2, 0), ...column(7, -1, 0), ...column(7, -3, 0), // barrio del este
    ...column(6, 0, -1, 'base'),                  // columna del espejo
    { kind: 'glass', at: [3, 0, 1] },             // cristal del arco del sur
    ...column(3, 2, 0), ...column(4, 2, 0), ...column(5, 2, 0), // calle del sur
    ...column(4, 3, 0),
    { kind: 'glass', at: [6, 0, 2] },             // paso de cristal del sur (espejo hacia +z)
    ...column(7, 2, 0), ...column(8, 2, 0),       // muelle del sur
    ...column(11, 0, 2),                          // torre del faro (se une al muelle en la vista 3)
    ...column(11, 1, 2, 'base'),
    ...column(-2, 3, 2),                          // balcón de la chispa (vista 1)
    ...town.blocks,
  ],
  lamps: [{ at: [3, 0, 0], dir: 3 }],
  mirrors: [{ at: [6, 0, 0], state: 0, locked: true }],
  buttons: [
    { at: [4, 0, -3], mech: 1, state: 1 },        // el espejo manda la luz al norte
    { at: [4, 0, 3], mech: 1, state: 0 },         // el espejo manda la luz al sur
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'band', at: [2, -1, 0] },
    { type: 'arch', at: [1, -2, 0], span: 'x' },
    { type: 'band', at: [1, -1, -1] },
    { type: 'band', at: [3, -1, 0] },
    { type: 'band', at: [3, -1, -2] },
    { type: 'band', at: [4, -1, -2] },
    { type: 'band', at: [5, -1, -2] },
    { type: 'window', at: [5, -2, -2], face: 'x', lit: true },
    { type: 'band', at: [4, -1, -3] },
    { type: 'band', at: [5, -1, -3] },
    { type: 'band', at: [6, -2, 0] },
    { type: 'window', at: [6, -3, 0], face: 'x', lit: true },
    { type: 'band', at: [7, -1, -2] },
    { type: 'band', at: [7, -1, -1] },
    { type: 'band', at: [7, -1, -3] },
    { type: 'arch', at: [7, -2, -2], span: 'z' },
    { type: 'band', at: [3, -1, 2] },
    { type: 'band', at: [4, -1, 2] },
    { type: 'band', at: [5, -1, 2] },
    { type: 'band', at: [4, -1, 3] },
    { type: 'arch', at: [4, -2, 2], span: 'x' },
    { type: 'band', at: [7, -1, 2] },
    { type: 'band', at: [8, -1, 2] },
    { type: 'window', at: [8, -2, 2], face: 'x', lit: true },
    { type: 'band', at: [11, 1, 0] },
    { type: 'window', at: [11, 0, 0], face: 'x', lit: true },
    { type: 'window', at: [11, -2, 0], face: 'z' },
    { type: 'band', at: [-2, 1, 3] },
    { type: 'window', at: [-2, 0, 3], face: 'x', lit: true },
    { type: 'band', at: [11, 2, 1] },
    { type: 'lighthouse', at: [11, 3, 1] },
    ...town.decor,
  ],
};
