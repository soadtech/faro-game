import type * as THREE from 'three';
import type { Vec3 } from '../types';
import type { Cell } from './grid';
import type { Mechanism } from './Mechanism';

/** flat: cubo normal · slope: escalera o rampa que sube una altura en dirección "up" */
export type Shape = 'flat' | 'slope';

/** Un cubo del nivel. Si pertenece a una pieza móvil, x/y/z cambian al moverla. */
export interface Block extends Cell {
  walk: boolean;
  /** Malla que se toca para caminar (en escaleras, cada peldaño apunta a este bloque) */
  mesh: THREE.Object3D;
  shape?: Shape;
  /** Dirección [dx, dz] hacia la que sube una escalera o rampa */
  up?: readonly [number, number];
  mech?: Mechanism;
  /** Pasarela de cristal: solo cuenta como camino mientras está iluminada */
  glass?: boolean;
  /** Rotor: posición relativa al pivote */
  lx?: number;
  lz?: number;
  /** Deslizador: celda en el estado 0 */
  base?: Vec3;
}
