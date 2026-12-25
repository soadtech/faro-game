import type { LevelDef } from '../types';
import { column, line } from './helpers';

/**
 * El cristal lleva a ninguna parte… salvo si se mira desde otro lado: girando
 * la vista, su borde toca la cornisa alta. Allí espera una rueda que completa
 * el camino hasta el faro.
 */
export const level14: LevelDef = {
  title: 'El cristal desde el otro lado',
  start: [0, 0, 0],
  goal: [1, 2, 7],
  spark: [-1, 2, 6],
  rotateView: true,
  sky: { top: 0x0c1430, mid: 0x223260, low: 0x56679a, sun: [0.3, 0.84], tint: 0x8a92c4 },
  blocks: [
    ...column(-1, 6, 2),      // repisa de la chispa
    ...line('path', [0, 0, 0], [1, 0, 0]),        // orilla de salida
    ...line('base', [0, -3, 0], [0, -1, 0]),
    ...line('base', [1, -3, 0], [1, -1, 0]),
    ...line('glass', [2, 0, 0], [3, 0, 0]),       // puente de cristal
    ...line('base', [5, -3, 0], [5, -1, 0]),      // columna del foco
    ...line('path', [1, 2, 3], [1, 2, 4]),        // cornisa alta (se une al cristal en la vista 1)
    ...line('base', [1, -3, 3], [1, 1, 3]),
    ...line('base', [1, -3, 4], [1, 1, 4]),
    { kind: 'path', at: [1, 2, 7] },              // orilla del faro
    ...line('base', [1, -3, 7], [1, 1, 7]),
    ...line('base', [1, -3, 8], [1, 2, 8]),       // base del faro
    ...line('base', [1, -3, 6], [1, 1, 6]),       // eje de la rueda
  ],
  rotors: [
    // Orientación 0: une la cornisa con la orilla del faro
    { pivot: [1, 2, 6], tiles: [[0, 0], [0, -1]], orient: 1 },
  ],
  lamps: [{ at: [5, 0, 0], dir: 0 }],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'window', at: [1, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [5, -1, 0] },
    { type: 'band', at: [1, 1, 3] },
    { type: 'band', at: [1, 1, 4] },
    { type: 'arch', at: [1, -1, 3], span: 'z' },
    { type: 'window', at: [1, 0, 4], face: 'x', lit: true },
    { type: 'band', at: [1, 1, 6] },
    { type: 'band', at: [1, 1, 7] },
    { type: 'window', at: [1, -1, 7], face: 'x' },
    { type: 'band', at: [1, 2, 8] },
    { type: 'lighthouse', at: [1, 3, 8] },
  ],
};
