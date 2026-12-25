import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * La encrucijada de la luz. La rueda de la plaza es puente y es compuerta:
 * tendida, lleva a la orilla y al botón del espigón (que sube la pasarela de
 * la terraza), pero corta el haz del foco; de pie, lo deja pasar hasta el
 * espejo, que lo reparte entre dos puentes de cristal. Al final, girando la
 * vista, el eje de la rueda del muelle toca la pasarela.
 */
const towers = city(
  tower(-1, -2, 2, 'dome'), tower(0, -4, 4, 'spire'), tower(2, -5, 3, 'dome'),
  tower(6, -2, 3, 'spire'), tower(7, -4, 5, 'dome'), tower(9, -1, 2, 'spire'),
  tower(-2, 1, 3, 'spire'), tower(-2, 4, 1, 'dome'), tower(13, 1, 4, 'spire'),
  tower(12, -4, 3, 'dome'), tower(9, -4, 3, 'spire'), tower(4, -6, 6, 'spire'),
  tower(-3, -1, 5, 'spire'), tower(11, -2, 4, 'dome'),
);

export const level23: LevelDef = {
  title: 'La encrucijada de la luz',
  start: [0, 0, 0],
  goal: [11, 2, 4],
  spark: [1, 0, 3],
  rotateView: true,
  sky: { top: 0xd0e5f5, mid: 0xf6d8b9, low: 0xf2b1b6, sun: [0.3, 0.34] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0),       // plaza
    ...line('base', [3, -3, 0], [3, -1, 0]),      // eje de la rueda de la plaza
    ...column(3, -2, 0), ...column(3, -3, 0),     // espigón norte, con el botón
    ...line('base', [4, -3, -3], [4, -1, -3]),    // columna del foco
    ...column(5, 0, 0), ...column(5, 1, 0), ...column(5, 2, 0), // orilla este
    ...line('base', [4, -3, 3], [4, -1, 3]),      // columna del espejo
    ...line('glass', [5, 0, 3], [7, 0, 3]),       // puente del este
    ...line('glass', [3, 0, 3], [2, 0, 3]),       // puente del oeste
    ...column(3, 2, 0),                           // rellano del puente del oeste
    ...column(1, 3, 0), ...column(0, 3, 0),       // isla de la chispa
    ...column(8, 3, 0),                           // muelle
    ...line('base', [8, -3, 5], [8, -1, 5]),      // eje de la rueda del muelle
    ...line('base', [8, -3, 6], [8, 1, 6]),       // bolardo: la rueda del muelle no puede dar la vuelta
    ...column(11, 4, 2),                          // orilla del faro
    ...line('base', [12, -3, 4], [12, 2, 4]),     // base del faro
    ...towers.blocks,
  ],
  rotors: [
    { pivot: [3, 0, 0], tiles: [[-1, 0], [0, 0], [1, 0]], orient: 1 },
    // Orientación 0: une el muelle con su eje, que en la vista 3 toca la pasarela
    { pivot: [8, 0, 5], tiles: [[0, 0], [0, -1]], orient: 1 },
  ],
  sliders: [
    // Pasarela de la terraza: el botón del espigón la sube
    { tiles: [[11, 1, 3]], axis: 'y', min: 0, max: 1, pos: 0, locked: true },
  ],
  lamps: [{ at: [4, 0, -3], dir: 1 }],
  mirrors: [{ at: [4, 0, 3], state: 1 }],
  buttons: [
    { at: [3, 0, -3], mech: 2, state: 1 },         // sube la pasarela de la terraza
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'window', at: [1, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [3, -1, -2] },
    { type: 'band', at: [3, -1, -3] },
    { type: 'window', at: [3, -2, -2], face: 'x', lit: true },
    { type: 'band', at: [4, -1, -3] },
    { type: 'band', at: [5, -1, 0] },
    { type: 'band', at: [5, -1, 1] },
    { type: 'band', at: [5, -1, 2] },
    { type: 'arch', at: [5, -2, 1], span: 'z' },
    { type: 'band', at: [4, -1, 3] },
    { type: 'band', at: [3, -1, 2] },
    { type: 'band', at: [1, -1, 3] },
    { type: 'band', at: [0, -1, 3] },
    { type: 'window', at: [1, -2, 3], face: 'x', lit: true },
    { type: 'band', at: [8, -1, 3] },
    { type: 'band', at: [8, -1, 5] },
    { type: 'window', at: [8, -2, 5], face: 'z', lit: true },
    { type: 'band', at: [8, 1, 6] },
    { type: 'band', at: [11, 1, 4] },
    { type: 'window', at: [11, 0, 4], face: 'x', lit: true },
    { type: 'window', at: [11, -2, 4], face: 'z' },
    { type: 'band', at: [12, 2, 4] },
    { type: 'window', at: [12, 1, 4], face: 'z', lit: true },
    { type: 'lighthouse', at: [12, 3, 4] },
    ...towers.decor,
  ],
};
