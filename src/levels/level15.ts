import type { LevelDef } from '../types';
import { line } from './helpers';

/**
 * El Faro Mayor. Todo lo aprendido, de abajo arriba: el ascensor a la cornisa,
 * el botón que gira el espejo, bajar el ascensor para que pase la luz, el
 * puente de cristal, la escalera y, girando la vista, la cima.
 */
export const level15: LevelDef = {
  title: 'El Faro Mayor',
  finale: true,
  start: [3, 0, 1],
  goal: [4, 6, 5],
  rotateView: true,
  sky: { top: 0x080f26, mid: 0x1c2a55, low: 0x4c5d92, sun: [0.5, 0.86], tint: 0x8088bc },
  blocks: [
    ...line('path', [2, 0, 1], [3, 0, 1]),        // orilla de salida
    ...line('base', [2, -3, 1], [2, -1, 1]),
    ...line('base', [3, -3, 1], [3, -1, 1]),
    ...line('path', [2, 2, -1], [3, 2, -1]),      // cornisa
    ...line('base', [2, -3, -1], [2, 1, -1]),
    ...line('base', [3, -3, -1], [3, 1, -1]),
    ...line('glass', [3, 2, 0], [4, 2, 0]),       // puente de cristal
    { kind: 'path', at: [5, 2, 0] },              // rellano
    ...line('base', [5, -3, 0], [5, 1, 0]),
    { kind: 'stair', at: [6, 3, 0], up: 'x' },    // escalera
    ...line('base', [6, -3, 0], [6, 2, 0]),
    { kind: 'path', at: [7, 3, 0] },              // mirador (se une a la cima en la vista 1)
    ...line('base', [7, -3, 0], [7, 2, 0]),
    ...line('path', [4, 6, 4], [4, 6, 5]),        // cima del Faro Mayor
    ...line('base', [4, -3, 4], [4, 5, 4]),
    ...line('base', [4, -3, 5], [4, 5, 5]),
    ...line('base', [4, -3, 6], [4, 6, 6]),       // base del Gran Faro
    ...line('base', [0, -3, -2], [0, 1, -2]),     // columna del foco
    ...line('base', [0, -3, 0], [0, 1, 0]),       // columna del espejo
  ],
  sliders: [
    { tiles: [[2, 0, 0]], axis: 'y', min: 0, max: 2, pos: 0 }, // ascensor
  ],
  lamps: [{ at: [0, 2, -2], dir: 3, locked: true }],
  mirrors: [{ at: [0, 2, 0], state: 1, locked: true }],
  buttons: [
    { at: [3, 2, -1], mech: 2, state: 0 },        // gira el espejo hacia el puente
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
    { type: 'band', at: [7, 2, 0] },
    { type: 'window', at: [7, 0, 0], face: 'x', lit: true },
    { type: 'band', at: [4, 5, 4] },
    { type: 'band', at: [4, 5, 5] },
    { type: 'window', at: [4, 4, 5], face: 'x', lit: true },
    { type: 'window', at: [4, 2, 4], face: 'x' },
    { type: 'window', at: [4, 0, 5], face: 'x', lit: true },
    { type: 'window', at: [4, 3, 6], face: 'z', lit: true },
    { type: 'window', at: [4, 1, 6], face: 'z' },
    { type: 'band', at: [4, 6, 6] },
    { type: 'lighthouse', at: [4, 7, 6], scale: 1.6 },
  ],
};
