import * as THREE from 'three';
import type { Facing } from '../types';
import { share } from './materials';

export const FACING: Record<Facing, readonly [number, number]> = { x: [1, 0], '-x': [-1, 0], z: [0, 1], '-z': [0, -1] };

const STEPS = 4;
const STEP_GEOS = Array.from({ length: STEPS }, (_, i) => {
  const h = (i + 1) / STEPS;
  // Peldaño i: ocupa su franja en x y sube hasta su altura; local con subida hacia +x
  return share(new THREE.BoxGeometry(1 / STEPS, h, 1)).translate(-0.5 + (i + 0.5) / STEPS, h / 2 - 0.5, 0);
});

const RAMP_GEO = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(1, 0);
  s.lineTo(1, 1);
  s.lineTo(0, 0);
  return share(new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(-0.5, -0.5, -0.5));
})();

/** Giro sobre Y que lleva la subida local (+x) a la dirección "up" */
const yawFor = ([ux, uz]: readonly [number, number]) => Math.atan2(-uz, ux);

/**
 * Escalera o rampa centrada en la celda [x,y,z] que sube hacia "up".
 * Devuelve el grupo y sus mallas (para poder tocarlas).
 */
export function buildSlope(kind: 'stair' | 'ramp', up: Facing, material: THREE.Material) {
  const g = new THREE.Group();
  const meshes = kind === 'stair' ? STEP_GEOS.map(geo => new THREE.Mesh(geo, material)) : [new THREE.Mesh(RAMP_GEO, material)];
  g.add(...meshes);
  g.rotation.y = yawFor(FACING[up]);
  return { group: g, meshes };
}
