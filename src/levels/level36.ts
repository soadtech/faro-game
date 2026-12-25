import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * La última vigilia. Abajo, la rueda de la plaza lleva al brasero y al botón
 * que gira el espejo de lo alto; arriba, el ascensor que sube a la torre se
 * queda en mitad del haz y hay que bajarlo vacío para encender el puente.
 * Desde su punta, girando la vista, espera la torre del faro.
 */
const night = city(
  tower(-4, -3, 2, 'spire'), tower(-2, -5, 4, 'dome'), tower(1, -6, 3, 'spire'),
  tower(4, -5, 6, 'spire'), tower(7, -6, 4, 'dome'), tower(10, -4, 3, 'spire'),
  tower(11, 4, 2, 'spire'), tower(3, -3, 1, 'dome'),
);

export const level36: LevelDef = {
  title: 'La última vigilia',
  start: [-2, 0, 0],
  goal: [9, 5, 1],
  rotateView: true,
  view: 1,
  beacons: [[1, 0, 3], [7, 3, 0]],
  spark: [8, 3, 2],
  sky: { top: 0x09102a, mid: 0x1d2a58, low: 0x4d5e94, sun: [0.62, 0.84], tint: 0x868ec0 },
  blocks: [
    ...column(-2, 0, 0), ...column(-1, 0, 0),            // plaza de salida
    ...column(1, 0, -1, 'base'),                         // eje de la rueda
    ...column(1, -2, 0), ...column(1, -3, 0),            // callejón del botón
    ...column(1, 2, 0), ...column(1, 3, 0),              // callejón del brasero
    ...column(3, 0, 0), ...column(4, 0, 0), ...column(5, 0, 0), // avenida
    ...column(7, 0, 3), ...column(7, 1, 3),              // torre del brasero alto
    ...line('glass', [6, 3, 1], [6, 3, 2]),              // puente de cristal
    ...column(6, 3, 3),                                  // punta del puente
    ...line('glass', [8, 3, 0], [8, 3, 1]),              // cristal de la chispa
    ...column(8, 2, 3),                                  // repisa de la chispa
    ...column(6, -2, 2, 'base'),                         // columna del espejo
    ...column(8, -2, 2, 'base'),                         // columna del foco
    ...column(9, 1, 5),                                  // torre del faro
    ...column(10, 1, 5, 'base'),                         // base del faro
    ...night.blocks,
  ],
  rotors: [
    { pivot: [1, 0, 0], tiles: [[-1, 0], [0, 0], [1, 0]], orient: 1 },
  ],
  sliders: [
    { tiles: [[6, 0, 0]], axis: 'y', min: 0, max: 3, pos: 0 }, // ascensor de la torre
  ],
  lamps: [{ at: [8, 3, -2], dir: 1 }],
  mirrors: [{ at: [6, 3, -2], state: 0, locked: true }],
  buttons: [
    { at: [1, 0, -3], mech: 3, state: 1 },               // gira el espejo hacia el puente
  ],
  decor: [
    { type: 'band', at: [-2, -1, 0] },
    { type: 'band', at: [-1, -1, 0] },
    { type: 'window', at: [-1, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [1, -1, -2] },
    { type: 'band', at: [1, -1, -3] },
    { type: 'band', at: [1, -1, 2] },
    { type: 'band', at: [1, -1, 3] },
    { type: 'window', at: [1, -2, 3], face: 'x', lit: true },
    { type: 'band', at: [3, -1, 0] },
    { type: 'band', at: [4, -1, 0] },
    { type: 'band', at: [5, -1, 0] },
    { type: 'arch', at: [4, -2, 0], span: 'x' },
    { type: 'band', at: [7, 2, 0] },
    { type: 'band', at: [7, 2, 1] },
    { type: 'window', at: [7, 1, 1], face: 'z', lit: true },
    { type: 'window', at: [7, 0, 1], face: 'x', lit: true },
    { type: 'window', at: [7, -1, 0], face: 'x' },
    { type: 'band', at: [6, 2, 3] },
    { type: 'window', at: [6, 1, 3], face: 'z', lit: true },
    { type: 'window', at: [6, -1, 3], face: 'x', lit: true },
    { type: 'band', at: [8, 2, 2] },
    { type: 'window', at: [8, 0, 2], face: 'x', lit: true },
    { type: 'band', at: [6, 2, -2] },
    { type: 'band', at: [8, 2, -2] },
    { type: 'window', at: [8, 1, -2], face: 'x', lit: true },
    { type: 'band', at: [9, 4, 1] },
    { type: 'window', at: [9, 3, 1], face: 'z', lit: true },
    { type: 'window', at: [9, 1, 1], face: 'x', lit: true },
    { type: 'window', at: [9, -1, 1], face: 'z' },
    { type: 'band', at: [10, 5, 1] },
    { type: 'window', at: [10, 3, 1], face: 'x', lit: true },
    { type: 'lighthouse', at: [10, 6, 1] },
    ...night.decor,
  ],
};
