import type { LevelDef } from '../types';
import { column, line } from './helpers';

/**
 * Botones: uno tiende un puente que no se puede mover a mano; otro, en mitad
 * del camino, desalinea la rueda, así que hay que girarla después de pisarlo.
 */
export const level5: LevelDef = {
  title: 'El puente del botón',
  start: [0, 0, 0],
  goal: [14, 3, 2],
  spark: [8, 1, 3],
  sky: { top: 0x5a4a7a, mid: 0xc48fa0, low: 0xf6c99a, sun: [0.3, 0.62] },
  blocks: [
    ...column(8, 3, 1),      // repisa de la chispa
    ...line('path', [0, 0, 0], [2, 0, 0]),      // inicio
    ...line('base', [0, -4, 0], [0, -1, 0]),
    ...line('base', [2, -4, 0], [2, -1, 0]),
    ...line('path', [2, 0, 1], [2, 0, 2]),      // ramal del botón
    ...line('base', [2, -4, 2], [2, -1, 2]),
    ...line('path', [4, 0, 0], [4, 0, 0]),      // al otro lado del foso
    ...line('base', [4, -4, 0], [4, -1, 0]),
    { kind: 'stair', at: [5, 1, 0], up: 'x' },
    ...line('base', [5, -4, 0], [5, 0, 0]),
    ...line('path', [6, 1, 0], [7, 1, 0]),
    ...line('base', [6, -4, 0], [6, 0, 0]),
    ...line('base', [8, -4, 0], [8, 0, 0]),     // eje de la rueda
    ...line('path', [13, 3, 2], [14, 3, 2]),    // torre imposible
    ...line('base', [13, -4, 2], [13, 2, 2]),
    ...line('base', [14, -4, 2], [14, 2, 2]),
    ...line('base', [15, -4, 2], [15, 3, 2]),   // base del faro
  ],
  rotors: [
    // Orientación 0: une la escalera con el borde que "toca" la torre lejana
    { pivot: [8, 1, 0], tiles: [[0, 0], [1, 0], [2, 0]], orient: 1 },
  ],
  sliders: [
    // Puente bloqueado: solo lo mueve el botón
    { tiles: [[3, 0, -3]], axis: 'z', min: 0, max: 3, pos: 0, locked: true },
  ],
  buttons: [
    { at: [2, 0, 2], mech: 1, state: 3 },       // tiende el puente
    { at: [6, 1, 0], mech: 0, state: 1 },       // desalinea la rueda: hay que girarla después
  ],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [2, -1, 0] },
    { type: 'band', at: [2, -1, 2] },
    { type: 'arch', at: [2, -1, 1], span: 'z' },
    { type: 'band', at: [4, -1, 0] },
    { type: 'window', at: [4, -2, 0], face: 'x', lit: true },
    { type: 'band', at: [6, 0, 0] },
    { type: 'band', at: [8, -1, 0] },
    { type: 'band', at: [13, 2, 2] },
    { type: 'band', at: [14, 2, 2] },
    { type: 'window', at: [14, 1, 2], face: 'x', lit: true },
    { type: 'window', at: [13, 0, 2], face: 'z' },
    { type: 'band', at: [15, 3, 2] },
    { type: 'lighthouse', at: [15, 4, 2] },
  ],
};
