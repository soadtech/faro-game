import * as THREE from 'three';

export const QUARTER = Math.PI / 2;
export const UP = new THREE.Vector3(0, 1, 0);
/** Las cuatro direcciones horizontales en las que se camina */
export const DIRS: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const opposite = (d: number) => d ^ 1; // 0↔1, 2↔3

export interface Cell { x: number; y: number; z: number }

export const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

/** Centro de la cara superior del cubo: donde se apoya el personaje */
export const topOf = (c: Cell) => new THREE.Vector3(c.x + 0.5, c.y + 1, c.z + 0.5);

/**
 * Las cuatro vistas isométricas, como (sx, sz): la cámara mira desde (sx, 1, sz)
 * hacia la escena. Cada una está girada 90° respecto a la anterior.
 */
export const VIEWS: ReadonlyArray<readonly [number, number]> = [[1, 1], [-1, 1], [-1, -1], [1, -1]];

/** Dirección (normalizada) desde la escena hacia la cámara en la vista v */
export const viewDir = (v: number) => {
  const [sx, sz] = VIEWS[v];
  return new THREE.Vector3(sx, 1, sz).normalize();
};

/** Giro sobre Y que lleva la vista 0 a la vista v */
export const viewYaw = (v: number) => -v * QUARTER;

/**
 * Posición de un punto en pantalla para la vista v. Dos puntos que difieren en
 * k·(sx, 1, sz) caen en el mismo píxel. Se usan coordenadas dobles para que los
 * bordes de las casillas (en x,5) sigan siendo enteros.
 */
export function screenKey(p: THREE.Vector3, v: number) {
  const [sx, sz] = VIEWS[v];
  const X = Math.round(p.x * 2), Y = Math.round(p.y * 2), Z = Math.round(p.z * 2);
  return `${X - sx * Y},${Z - sz * Y}`;
}

/** Profundidad en la vista v: mayor = más cerca de la cámara */
export const depthOf = (p: THREE.Vector3, v: number) => {
  const [sx, sz] = VIEWS[v];
  return sx * p.x + p.y + sz * p.z;
};
