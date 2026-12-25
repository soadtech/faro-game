import type { LevelDef } from '../types';
import { city, column, line, tower } from './helpers';

/**
 * La dársena rosa. El ascensor del muelle, abajo, se queda en mitad del haz
 * que enciende el puente de cristal: hay que subirlo vacío para cruzar, bajarlo
 * después para montarse y, antes de llegar arriba, apartar la rueda del tejado
 * que le cierra el paso.
 */
const harbor = city(
  tower(-2, -1, 1, 'dome'), tower(-1, -3, 3, 'spire'), tower(1, -4, 2, 'dome'),
  tower(5, -3, 4, 'spire'), tower(6, -5, 2, 'dome'), tower(9, -2, 3, 'spire'),
  tower(10, 1, 1, 'dome'), tower(-2, 3, 2, 'spire'), tower(8, -4, 5, 'spire'),
  tower(3, -6, 5, 'spire'), tower(-3, 1, 4, 'dome'),
);

export const level21: LevelDef = {
  title: 'La dársena rosa',
  start: [0, 0, 0],
  goal: [7, 2, 2],
  spark: [3, 0, -3],
  sky: { top: 0xfbe3d6, mid: 0xf5b9ae, low: 0xec9aa8, sun: [0.22, 0.6] },
  blocks: [
    ...column(0, 0, 0), ...column(1, 0, 0),       // muelle de salida
    ...line('base', [3, -3, 0], [3, -1, 0]),      // eje de la rueda del muelle
    ...column(3, -2, 0), ...column(3, -3, 0),     // espigón norte (la chispa)
    ...column(5, 0, 0), ...column(6, 0, 0),       // muelle este
    ...line('glass', [6, 0, 1], [6, 0, 3]),       // puente de cristal
    ...column(5, 3, 0), ...column(5, 4, 0),       // pie del ascensor
    ...line('base', [6, -3, 6], [6, -1, 6]),      // columna del foco
    ...line('base', [7, -3, 4], [7, 1, 4]),       // eje de la rueda del tejado
    ...column(7, 2, 2),                           // orilla del faro
    ...line('base', [7, -3, 1], [7, 2, 1]),       // base del faro
    ...harbor.blocks,
  ],
  rotors: [
    { pivot: [3, 0, 0], tiles: [[-1, 0], [0, 0], [1, 0]], orient: 1 },
    // Orientación 2: el brazo tapa el hueco del ascensor; 1: tiende el puente al faro
    { pivot: [7, 2, 4], tiles: [[0, 0], [1, 0]], orient: 2 },
  ],
  sliders: [
    { tiles: [[6, 0, 4]], axis: 'y', min: 0, max: 2, pos: 0 }, // ascensor del muelle
  ],
  lamps: [{ at: [6, 0, 6], dir: 3 }],
  decor: [
    { type: 'band', at: [0, -1, 0] },
    { type: 'band', at: [1, -1, 0] },
    { type: 'window', at: [1, -2, 0], face: 'z', lit: true },
    { type: 'band', at: [3, -1, -2] },
    { type: 'band', at: [3, -1, -3] },
    { type: 'window', at: [3, -2, -2], face: 'x', lit: true },
    { type: 'band', at: [5, -1, 0] },
    { type: 'band', at: [6, -1, 0] },
    { type: 'arch', at: [5, -2, 0], span: 'x' },
    { type: 'band', at: [5, -1, 3] },
    { type: 'band', at: [5, -1, 4] },
    { type: 'window', at: [5, -2, 4], face: 'z', lit: true },
    { type: 'band', at: [6, -1, 6] },
    { type: 'band', at: [7, 1, 4] },
    { type: 'window', at: [7, 0, 4], face: 'x', lit: true },
    { type: 'window', at: [7, -2, 4], face: 'z' },
    { type: 'band', at: [7, 1, 2] },
    { type: 'window', at: [7, 0, 2], face: 'x', lit: true },
    { type: 'band', at: [7, 2, 1] },
    { type: 'lighthouse', at: [7, 3, 1] },
    ...harbor.decor,
  ],
};
