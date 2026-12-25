import type { LevelDef } from '../types';
import { column, line } from './helpers';

export const level1: LevelDef = {
  title: 'La pasarela del faro',
  start: [0, 0, 0],
  goal: [9, 3, 8],
  spark: [8, 0, -1],
  blocks: [
    ...column(8, -1, 0),      // repisa de la chispa
    ...line('path', [0, 0, 0], [3, 0, 0]),     // camino de inicio
    ...line('base', [0, -4, 0], [0, -1, 0]),   // pilares del puente (se hunden en las nubes)
    ...line('base', [3, -4, 0], [3, -1, 0]),
    ...line('base', [-1, -4, 0], [-1, 2, 0]),  // torre de entrada
    ...line('base', [6, -4, 0], [6, -1, 0]),   // eje de la plataforma giratoria
    ...line('base', [9, -4, 6], [9, 2, 6]),    // columna de la torre
    ...line('path', [9, 3, 6], [9, 3, 8]),     // camino alto hasta el faro
    ...line('base', [9, -4, 8], [9, 2, 8]),    // segunda columna
    ...line('base', [8, -4, 8], [8, 3, 8]),    // base del faro
  ],
  rotors: [
    // En la orientación 0 conecta con el inicio; en la 1 "toca" la torre lejana
    { pivot: [6, 0, 0], tiles: [[-2, 0], [-1, 0], [0, 0]], orient: 0 },
  ],
  decor: [
    { type: 'arch', at: [1, -1, 0], span: 'x' },
    { type: 'arch', at: [2, -1, 0], span: 'x' },
    { type: 'arch', at: [9, 2, 7], span: 'z' },
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [3, -1, 0] },
    { type: 'band', at: [-1, 2, 0] },
    { type: 'band', at: [9, 2, 6] },
    { type: 'band', at: [9, 2, 8] },
    { type: 'band', at: [8, 3, 8] },
    { type: 'dome', at: [-1, 3, 0] },
    { type: 'window', at: [-1, 1, 0], face: 'x', lit: true },
    { type: 'window', at: [-1, 1, 0], face: 'z' },
    { type: 'window', at: [-1, -1, 0], face: 'z', lit: true },
    { type: 'window', at: [3, -2, 0], face: 'x' },
    { type: 'window', at: [9, 1, 6], face: 'x', lit: true },
    { type: 'window', at: [9, -1, 6], face: 'x' },
    { type: 'window', at: [9, 0, 8], face: 'x', lit: true },
    { type: 'window', at: [9, 1, 8], face: 'z' },
    { type: 'window', at: [8, 2, 8], face: 'z', lit: true },
    { type: 'lighthouse', at: [8, 4, 8] },
  ],
};
