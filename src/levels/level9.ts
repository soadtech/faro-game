import type { LevelDef } from '../types';
import { line } from './helpers';

/**
 * Primer puente de luz. El cristal solo es sólido mientras lo ilumina el haz:
 * basta con girar el foco hacia el puente.
 */
export const level9: LevelDef = {
  title: 'El puente de cristal',
  start: [0, 0, 1],
  goal: [4, 0, 3],
  sky: { top: 0x3b3566, mid: 0xb87f9c, low: 0xf3c7a6, sun: [0.2, 0.62] },
  blocks: [
    ...line('path', [0, 0, 1], [1, 0, 1]),        // orilla de salida
    ...line('base', [0, -3, 1], [0, -1, 1]),
    ...line('base', [1, -3, 1], [1, -1, 1]),
    ...line('glass', [2, 0, 1], [2, 0, 3]),       // puente de cristal
    ...line('path', [3, 0, 3], [4, 0, 3]),        // orilla del faro
    ...line('base', [3, -3, 3], [3, -1, 3]),
    ...line('base', [4, -3, 3], [4, -1, 3]),
    ...line('base', [5, -3, 3], [5, 0, 3]),       // base del faro
    ...line('base', [2, -3, -1], [2, -1, -1]),    // columna del foco
  ],
  lamps: [{ at: [2, 0, -1], dir: 0 }],
  decor: [
    { type: 'band', at: [0, -1, 1] },
    { type: 'band', at: [1, -1, 1] },
    { type: 'window', at: [1, -2, 1], face: 'x', lit: true },
    { type: 'band', at: [2, -1, -1] },
    { type: 'band', at: [3, -1, 3] },
    { type: 'band', at: [4, -1, 3] },
    { type: 'band', at: [5, 0, 3] },
    { type: 'lighthouse', at: [5, 1, 3] },
  ],
};
