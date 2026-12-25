import type * as THREE from 'three';
import type { Vec3 } from '../types';
import type { Cell } from './grid';
import type { Mechanism } from './Mechanism';

/** Un cubo del nivel. Si pertenece a una pieza móvil, x/y/z cambian al moverla. */
export interface Block extends Cell {
  walk: boolean;
  mesh: THREE.Mesh;
  mech?: Mechanism;
  /** Rotor: posición relativa al pivote */
  lx?: number;
  lz?: number;
  /** Deslizador: celda en el estado 0 */
  base?: Vec3;
}
