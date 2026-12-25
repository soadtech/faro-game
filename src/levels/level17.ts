import type { LevelDef } from '../types';
import { city, line, tower } from './helpers';

/**
 * La muralla de los espejos. Abajo, un foco y un espejo encienden los dos
 * primeros puentes; arriba, en la muralla, otro foco enciende el último, pero
 * el ascensor que sube hasta allí se queda en mitad de su haz.
 */
const wall = city(
  tower(6, -1, 1, 'spire'), tower(5, -2, 2, 'dome'), tower(2, -1, 3, 'spire'),
  tower(1, -2, 1, 'dome'), tower(-3, 1, 4, 'spire'), tower(-5, 1, 2, 'dome'),
  tower(0, -2, 2, 'spire'), tower(7, 0, 0, 'dome'),
);

export const level17: LevelDef = {
  title: 'La muralla de los espejos',
  start: [6, 0, 1],
  goal: [-1, 2, 7],
  sky: { top: 0xe7eef4, mid: 0xc4d9e6, low: 0xf2c9b2, sun: [0.78, 0.66], tint: 0xf6f6ff },
  blocks: [
    ...line('path', [6, 0, 1], [5, 0, 1]),      // orilla de salida
    ...line('base', [6, -3, 1], [6, -1, 1]),
    ...line('base', [5, -3, 1], [5, -1, 1]),
    ...line('glass', [4, 0, 1], [4, 0, 2]),       // primer puente
    { kind: 'path', at: [3, 0, 2] },              // rellano
    ...line('base', [3, -3, 2], [3, -1, 2]),
    ...line('glass', [3, 0, 3], [1, 0, 3]),       // segundo puente
    { kind: 'path', at: [0, 0, 3] },              // pie de la muralla
    ...line('base', [0, -3, 3], [0, -1, 3]),
    ...line('path', [-2, 2, 3], [-2, 2, 4]),        // adarve de la muralla
    ...line('base', [-2, -3, 3], [-2, 1, 3]),
    ...line('base', [-2, -3, 4], [-2, 1, 4]),
    ...line('glass', [-1, 2, 4], [-1, 2, 6]),       // tercer puente, en lo alto
    { kind: 'path', at: [-1, 2, 7] },              // orilla del faro
    ...line('base', [-1, -3, 7], [-1, 1, 7]),
    ...line('base', [-2, -3, 7], [-2, 2, 7]),       // base del faro
    ...line('base', [4, -3, 0], [4, -1, 0]),      // columna del primer foco
    ...line('base', [4, -3, 3], [4, -1, 3]),      // columna del espejo
    ...line('base', [-1, -3, 0], [-1, 1, 0]),       // columna del foco de la muralla
    ...wall.blocks,
  ],
  sliders: [
    { tiles: [[-1, 0, 3]], axis: 'y', min: 0, max: 2, pos: 0 }, // ascensor de la muralla
  ],
  lamps: [
    { at: [4, 0, 0], dir: 1 },
    { at: [-1, 2, 0], dir: 1 },
  ],
  mirrors: [{ at: [4, 0, 3], state: 0 }],
  decor: [
    { type: 'band', at: [6, -1, 1] },
    { type: 'band', at: [5, -1, 1] },
    { type: 'window', at: [5, -2, 1], face: 'z', lit: true },
    { type: 'band', at: [3, -1, 2] },
    { type: 'band', at: [0, -1, 3] },
    { type: 'band', at: [4, -1, 0] },
    { type: 'band', at: [4, -1, 3] },
    { type: 'band', at: [-1, 1, 0] },
    { type: 'window', at: [-1, 0, 0], face: 'z', lit: true },
    { type: 'band', at: [-2, 1, 3] },
    { type: 'band', at: [-2, 1, 4] },
    { type: 'arch', at: [-2, -1, 3], span: 'z' },
    { type: 'window', at: [-2, 0, 4], face: 'x', lit: true },
    { type: 'band', at: [-1, 1, 7] },
    { type: 'window', at: [-1, -1, 7], face: 'x' },
    { type: 'band', at: [-2, 2, 7] },
    { type: 'lighthouse', at: [-2, 3, 7] },
    ...wall.decor,
  ],
};
