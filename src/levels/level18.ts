import type { LevelDef } from '../types';
import { city, line, tower } from './helpers';

/**
 * La ciudad de las torres. La rueda de la plaza lleva al botón que alinea la
 * rueda de la terraza; el foco de la avenida enciende el puente de cristal, y
 * desde su punta, girando la vista, se alcanza la terraza alta y el faro.
 */
const skyline = city(
  tower(-1, -2, 2, 'spire'), tower(0, -3, 4, 'dome'), tower(1, -2, 1, 'spire'),
  tower(5, -2, 3, 'spire'), tower(6, -3, 5, 'spire'), tower(8, -2, 2, 'dome'),
  tower(13, -1, 3, 'spire'), tower(9, 3, 1, 'dome'), tower(9, 5, 4, 'spire'),
  tower(3, 5, 2, 'dome'), tower(-1, 3, 1, 'spire'), tower(8, 8, 2, 'spire'),
);

export const level18: LevelDef = {
  title: 'La ciudad de las torres',
  start: [0, 0, 0],
  goal: [11, 2, -6],
  rotateView: true,
  sky: { top: 0xf9e3c4, mid: 0xf5c08f, low: 0xe9937a, sun: [0.7, 0.44] },
  blocks: [
    ...line('path', [0, 0, 0], [1, 0, 0]),        // plaza
    ...line('base', [0, -3, 0], [0, -1, 0]),
    ...line('base', [1, -3, 0], [1, -1, 0]),
    ...line('base', [3, -3, 0], [3, -1, 0]),      // eje de la rueda de la plaza
    ...line('path', [3, 0, -2], [3, 0, -3]),      // callejón del botón
    ...line('base', [3, -3, -2], [3, -1, -2]),
    ...line('base', [3, -3, -3], [3, -1, -3]),
    ...line('path', [5, 0, 0], [6, 0, 0]),        // avenida
    ...line('base', [5, -3, 0], [5, -1, 0]),
    ...line('base', [6, -3, 0], [6, -1, 0]),
    ...line('glass', [7, 0, 0], [8, 0, 0]),       // puente de cristal
    ...line('base', [10, -3, 0], [10, -1, 0]),    // columna del foco
    ...line('path', [11, 2, -2], [11, 2, -3]),    // terraza alta (se une al cristal en la vista 3)
    ...line('base', [11, -3, -2], [11, 1, -2]),
    ...line('base', [11, -3, -3], [11, 1, -3]),
    ...line('base', [11, -3, -5], [11, 1, -5]),   // eje de la rueda de la terraza
    { kind: 'path', at: [11, 2, -6] },            // orilla del faro
    ...line('base', [11, -3, -6], [11, 1, -6]),
    ...line('base', [11, -3, -7], [11, 2, -7]),   // base del faro
    ...skyline.blocks,
  ],
  rotors: [
    { pivot: [3, 0, 0], tiles: [[-1, 0], [0, 0], [1, 0]], orient: 1 },
    { pivot: [11, 2, -5], tiles: [[0, 0], [0, 1]], orient: 1, locked: true },
  ],
  lamps: [{ at: [10, 0, 0], dir: 0 }],
  buttons: [
    { at: [3, 0, -3], mech: 1, state: 0 },        // alinea la rueda de la terraza
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'band', at: [3, -1, -2] },
    { type: 'band', at: [3, -1, -3] },
    { type: 'band', at: [5, -1, 0] },
    { type: 'band', at: [6, -1, 0] },
    { type: 'arch', at: [5, -2, 0], span: 'x' },
    { type: 'band', at: [10, -1, 0] },
    { type: 'band', at: [11, 1, -2] },
    { type: 'band', at: [11, 1, -3] },
    { type: 'window', at: [11, 0, -2], face: 'x', lit: true },
    { type: 'window', at: [11, -1, -2], face: 'z' },
    { type: 'band', at: [11, 1, -5] },
    { type: 'band', at: [11, 1, -6] },
    { type: 'window', at: [11, 0, -6], face: 'x', lit: true },
    { type: 'band', at: [11, 2, -7] },
    { type: 'lighthouse', at: [11, 3, -7] },
    ...skyline.decor,
  ],
};
