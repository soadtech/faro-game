import type { LevelDef } from '../types';
import { city, line, tower } from './helpers';

/**
 * El palacio de las cúpulas. La rueda de la entrada lleva al este… o, girada,
 * al botón del ala norte, que alinea la rueda del patio alto. Hay que ir y
 * volver montada en la rueda, subir al patio y, girando la vista, alcanzar la
 * torre del faro.
 */
const palace = city(
  tower(-1, -1, 1, 'dome'), tower(0, -2, 2, 'spire'), tower(1, -3, 0, 'dome'),
  tower(5, -2, 2, 'spire'), tower(6, -3, 3, 'dome'), tower(8, -3, 1, 'spire'),
  tower(12, 3, 1, 'dome'), tower(10, 3, 0, 'spire'), tower(-1, 2, 0, 'spire'),
);

export const level16: LevelDef = {
  title: 'El palacio de las cúpulas',
  start: [0, 0, 0],
  goal: [14, 3, -3],
  spark: [11, 1, 0],
  rotateView: true,
  sky: { top: 0xf6dccf, mid: 0xf3b9a4, low: 0xe98f86, sun: [0.26, 0.5] },
  blocks: [
    ...line('path', [0, 0, 0], [1, 0, 0]),        // entrada
    ...line('base', [0, -3, 0], [0, -1, 0]),
    ...line('base', [1, -3, 0], [1, -1, 0]),
    ...line('base', [3, -3, 0], [3, -1, 0]),      // eje de la rueda de la entrada
    ...line('path', [3, 0, -2], [3, 0, -3]),      // ala norte, con el botón
    ...line('base', [3, -3, -2], [3, -1, -2]),
    ...line('base', [3, -3, -3], [3, -1, -3]),
    { kind: 'path', at: [5, 0, 0] },              // vestíbulo
    ...line('base', [5, -3, 0], [5, -1, 0]),
    { kind: 'stair', at: [6, 1, 0], up: 'x' },    // escalinata al patio alto
    ...line('base', [6, -3, 0], [6, 0, 0]),
    { kind: 'path', at: [7, 1, 0] },
    ...line('base', [7, -3, 0], [7, 0, 0]),
    ...line('base', [9, -3, 0], [9, 0, 0]),       // eje de la rueda del patio
    { kind: 'path', at: [11, 1, 0] },             // mirador
    ...line('base', [11, -3, 0], [11, 0, 0]),
    ...line('path', [14, 3, -2], [14, 3, -3]),    // torre del faro (se une al mirador en la vista 3)
    ...line('base', [14, -3, -2], [14, 2, -2]),
    ...line('base', [14, -3, -3], [14, 2, -3]),
    ...line('base', [14, -3, -4], [14, 3, -4]),   // base del faro
    ...palace.blocks,
  ],
  rotors: [
    { pivot: [3, 0, 0], tiles: [[-1, 0], [0, 0], [1, 0]], orient: 1 },
    { pivot: [9, 1, 0], tiles: [[-1, 0], [0, 0], [1, 0]], orient: 1, locked: true },
  ],
  buttons: [
    { at: [3, 0, -3], mech: 1, state: 0 },        // alinea la rueda del patio
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'arch', at: [1, -2, 0], span: 'x' },
    { type: 'band', at: [3, -1, -2] },
    { type: 'band', at: [3, -1, -3] },
    { type: 'window', at: [3, -2, -2], face: 'x', lit: true },
    { type: 'band', at: [5, -1, 0] },
    { type: 'band', at: [7, 0, 0] },
    { type: 'window', at: [7, -1, 0], face: 'z', lit: true },
    { type: 'band', at: [11, 0, 0] },
    { type: 'window', at: [11, -2, 0], face: 'x', lit: true },
    { type: 'band', at: [14, 2, -2] },
    { type: 'band', at: [14, 2, -3] },
    { type: 'window', at: [14, 1, -2], face: 'x', lit: true },
    { type: 'window', at: [14, -1, -3], face: 'x' },
    { type: 'window', at: [14, 0, -2], face: 'z', lit: true },
    { type: 'band', at: [14, 3, -4] },
    { type: 'lighthouse', at: [14, 4, -4] },
    ...palace.decor,
  ],
};
