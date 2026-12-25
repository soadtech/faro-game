import type { LevelDef } from '../types';
import { line } from './helpers';

/**
 * Un foco fijo y un espejo que reparte la luz entre dos puentes. Nunca están
 * encendidos los dos a la vez: hay que cruzar uno, esperar en el islote del
 * medio y girar el espejo hacia el otro.
 */
export const level10: LevelDef = {
  title: 'El espejo de dos puentes',
  start: [3, 0, -4],
  goal: [3, 0, 3],
  sky: { top: 0x2f2d5c, mid: 0x9c6f9a, low: 0xeab39b, sun: [0.8, 0.66] },
  blocks: [
    ...line('path', [3, 0, -4], [3, 0, -3]),      // orilla de salida
    ...line('base', [3, -3, -4], [3, -1, -4]),
    ...line('base', [3, -3, -3], [3, -1, -3]),
    ...line('glass', [3, 0, -2], [3, 0, -1]),     // puente norte
    ...line('path', [4, 0, -1], [4, 0, 1]),       // islote del medio
    ...line('base', [4, -3, -1], [4, -1, -1]),
    ...line('base', [4, -3, 0], [4, -1, 0]),
    ...line('base', [4, -3, 1], [4, -1, 1]),
    ...line('glass', [3, 0, 1], [3, 0, 2]),       // puente sur
    { kind: 'path', at: [3, 0, 3] },              // orilla del faro
    ...line('base', [3, -3, 3], [3, -1, 3]),
    ...line('base', [3, -3, 4], [3, 0, 4]),       // base del faro
    ...line('base', [0, -3, 0], [0, -1, 0]),      // columna del foco
    ...line('base', [3, -3, 0], [3, -1, 0]),      // columna del espejo
  ],
  lamps: [{ at: [0, 0, 0], dir: 0, locked: true }],
  mirrors: [{ at: [3, 0, 0], state: 0 }],
  decor: [
    { type: 'band', at: [3, -1, -4] },
    { type: 'band', at: [3, -1, -3] },
    { type: 'band', at: [4, -1, -1] },
    { type: 'arch', at: [4, -1, 0], span: 'z' },
    { type: 'band', at: [4, -1, 1] },
    { type: 'window', at: [4, -2, 1], face: 'x', lit: true },
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [3, -1, 0] },
    { type: 'band', at: [3, -1, 3] },
    { type: 'band', at: [3, 0, 4] },
    { type: 'lighthouse', at: [3, 1, 4] },
  ],
};
