import type { LevelDef } from '../types';
import { line } from './helpers';

/**
 * El ascensor sube a la cornisa, pero arriba se queda en mitad del haz. El
 * botón de la cornisa gira el espejo hacia el puente; después hay que bajar
 * el ascensor vacío para dejar pasar la luz.
 */
export const level12: LevelDef = {
  title: 'El ascensor y el espejo',
  start: [3, 0, 1],
  goal: [5, 2, 0],
  sky: { top: 0x1f2148, mid: 0x6d5a8c, low: 0xd8977f, sun: [0.82, 0.56], tint: 0xd8d4f0 },
  blocks: [
    ...line('path', [2, 0, 1], [3, 0, 1]),        // orilla de salida
    ...line('base', [2, -3, 1], [2, -1, 1]),
    ...line('base', [3, -3, 1], [3, -1, 1]),
    ...line('path', [2, 2, -1], [3, 2, -1]),      // cornisa
    ...line('base', [2, -3, -1], [2, 1, -1]),
    ...line('base', [3, -3, -1], [3, 1, -1]),
    ...line('glass', [3, 2, 0], [4, 2, 0]),       // puente de cristal
    { kind: 'path', at: [5, 2, 0] },              // orilla del faro
    ...line('base', [5, -3, 0], [5, 1, 0]),
    ...line('base', [6, -3, 0], [6, 2, 0]),       // base del faro
    ...line('base', [0, -3, -2], [0, 1, -2]),     // columna del foco
    ...line('base', [0, -3, 0], [0, 1, 0]),       // columna del espejo
  ],
  sliders: [
    { tiles: [[2, 0, 0]], axis: 'y', min: 0, max: 2, pos: 0 }, // ascensor
  ],
  lamps: [{ at: [0, 2, -2], dir: 3, locked: true }],
  mirrors: [{ at: [0, 2, 0], state: 1, locked: true }],
  buttons: [
    { at: [3, 2, -1], mech: 2, state: 0 },         // gira el espejo hacia el puente
  ],
  decor: [
    { type: 'band', at: [2, -1, 1] },
    { type: 'band', at: [3, -1, 1] },
    { type: 'window', at: [3, -2, 1], face: 'x', lit: true },
    { type: 'band', at: [2, 1, -1] },
    { type: 'band', at: [3, 1, -1] },
    { type: 'window', at: [3, 0, -1], face: 'x', lit: true },
    { type: 'band', at: [0, 1, -2] },
    { type: 'band', at: [0, 1, 0] },
    { type: 'band', at: [5, 1, 0] },
    { type: 'window', at: [5, -1, 0], face: 'z' },
    { type: 'band', at: [6, 2, 0] },
    { type: 'lighthouse', at: [6, 3, 0] },
  ],
};
