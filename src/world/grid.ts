import * as THREE from 'three';

export const QUARTER = Math.PI / 2;
export const UP = new THREE.Vector3(0, 1, 0);
export const DIRS: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export interface Cell { x: number; y: number; z: number }

export const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

/** Centro de la cara superior del cubo: donde se apoya el personaje */
export const topOf = (c: Cell) => new THREE.Vector3(c.x + 0.5, c.y + 1, c.z + 0.5);

/** Mayor profundidad = más cerca de la cámara isométrica */
export const depth = (c: Cell) => c.x + c.y + c.z;

/**
 * Posición "aplanada" en pantalla. La cámara mira a lo largo de (1,1,1), así que
 * dos puntos que difieren en k·(1,1,1) caen en el mismo píxel: restar y a x y z
 * los lleva a todos a la misma referencia.
 */
export const screenKey = (c: Cell, dx = 0, dz = 0) => `${c.x - c.y + dx},${c.z - c.y + dz}`;
