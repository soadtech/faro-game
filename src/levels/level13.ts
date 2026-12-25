import type { LevelDef } from '../types';
import { line } from './helpers';

/**
 * Un solo haz para dos puentes: el foco enciende el primero y, si el espejo
 * está bien puesto, el mismo rayo dobla la esquina y enciende el segundo. Al
 * final del segundo, la torre del faro parece tocar el cristal.
 */
export const level13: LevelDef = {
  title: 'Un haz, dos puentes',
  start: [-2, 0, 1],
  goal: [6, 2, 4],
  sky: { top: 0x101a38, mid: 0x26386a, low: 0x5b6f9e, sun: [0.76, 0.8], tint: 0x8e98c8 },
  blocks: [
    ...line('path', [-2, 0, 1], [-1, 0, 1]),      // orilla de salida
    ...line('base', [-2, -3, 1], [-2, -1, 1]),
    ...line('base', [-1, -3, 1], [-1, -1, 1]),
    ...line('glass', [0, 0, 1], [0, 0, 2]),       // primer puente (norte-sur)
    { kind: 'path', at: [1, 0, 2] },              // rellano
    ...line('base', [1, -3, 2], [1, -1, 2]),
    ...line('glass', [1, 0, 3], [3, 0, 3]),       // segundo puente (oeste-este)
    ...line('path', [6, 2, 4], [6, 2, 5]),        // torre del faro (se une al cristal por la ilusión)
    ...line('base', [6, -3, 4], [6, 1, 4]),
    ...line('base', [6, -3, 5], [6, 1, 5]),
    ...line('base', [6, -3, 3], [6, 2, 3]),       // base del faro
    ...line('base', [0, -3, 0], [0, -1, 0]),      // columna del foco
    ...line('base', [0, -3, 3], [0, -1, 3]),      // columna del espejo
  ],
  lamps: [{ at: [0, 0, 0], dir: 1 }],
  mirrors: [{ at: [0, 0, 3], state: 1 }],
  decor: [
    { type: 'band', at: [-2, -1, 1] },
    { type: 'band', at: [-1, -1, 1] },
    { type: 'window', at: [-1, -2, 1], face: 'z', lit: true },
    { type: 'band', at: [1, -1, 2] },
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [0, -1, 3] },
    { type: 'band', at: [6, 1, 4] },
    { type: 'band', at: [6, 1, 5] },
    { type: 'window', at: [6, -1, 5], face: 'z', lit: true },
    { type: 'window', at: [6, 0, 4], face: 'x', lit: true },
    { type: 'window', at: [6, -2, 4], face: 'x' },
    { type: 'band', at: [6, 2, 3] },
    { type: 'lighthouse', at: [6, 3, 3] },
  ],
};
