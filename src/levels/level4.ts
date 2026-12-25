import type { LevelDef } from '../types';
import { line } from './helpers';

/**
 * Primer nivel con giro de cámara: una escalera sube al mirador y dos caminos
 * imposibles solo se ven unidos desde dos ángulos distintos.
 */
export const level4: LevelDef = {
  title: 'Las cuatro caras',
  start: [0, 0, 0],
  goal: [1, 5, 2],
  rotateView: true,
  sky: { top: 0x3c6e8f, mid: 0x9ec4c9, low: 0xf2dcc0, sun: [0.78, 0.7] },
  blocks: [
    ...line('path', [0, 0, 0], [2, 0, 0]),      // inicio
    ...line('base', [0, -4, 0], [0, -1, 0]),
    ...line('base', [2, -4, 0], [2, -1, 0]),
    { kind: 'stair', at: [3, 1, 0], up: 'x' },  // escalera al mirador
    ...line('base', [3, -4, 0], [3, 0, 0]),
    ...line('path', [4, 1, 0], [4, 1, 2]),      // mirador
    ...line('base', [4, -4, 0], [4, 0, 0]),
    ...line('base', [4, -4, 2], [4, 0, 2]),
    ...line('path', [2, 3, 5], [2, 3, 7]),      // pasarela del claustro (se une al girar a la derecha)
    ...line('base', [2, -4, 5], [2, 2, 5]),
    ...line('base', [2, -4, 7], [2, 2, 7]),
    ...line('base', [1, -4, 7], [1, 4, 7]),     // torre del claustro
    ...line('path', [-1, 5, 2], [1, 5, 2]),     // camino alto (se une desde el otro lado)
    ...line('base', [-1, -4, 2], [-1, 4, 2]),
    ...line('base', [1, -4, 2], [1, 4, 2]),
    ...line('base', [2, -4, 2], [2, 5, 2]),     // base del faro
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [2, -1, 0] },
    { type: 'band', at: [4, 0, 0] },
    { type: 'band', at: [4, 0, 2] },
    { type: 'arch', at: [4, 0, 1], span: 'z' },
    { type: 'band', at: [2, 2, 5] },
    { type: 'band', at: [2, 2, 7] },
    { type: 'arch', at: [2, 2, 6], span: 'z' },
    { type: 'band', at: [1, 4, 7] },
    { type: 'dome', at: [1, 5, 7] },
    { type: 'window', at: [1, 3, 7], face: 'x', lit: true },
    { type: 'window', at: [1, 1, 7], face: 'z' },
    { type: 'window', at: [2, 0, 5], face: 'x' },
    { type: 'band', at: [-1, 4, 2] },
    { type: 'band', at: [1, 4, 2] },
    { type: 'arch', at: [0, 4, 2], span: 'x' },
    { type: 'window', at: [-1, 2, 2], face: 'z', lit: true },
    { type: 'window', at: [2, 3, 2], face: 'x', lit: true },
    { type: 'window', at: [2, 1, 2], face: 'z' },
    { type: 'band', at: [2, 5, 2] },
    { type: 'lighthouse', at: [2, 6, 2] },
  ],
};
