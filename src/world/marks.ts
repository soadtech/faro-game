import * as THREE from 'three';
import type { Vec3 } from '../types';
import { topOf } from './grid';
import { MAT, decal, glowSprite, share } from './materials';

/** Colores de cada pareja de arcos gemelos */
export const PORTAL_COLORS = [0x7fd8d0, 0xc59cff, 0xffa8c8, 0xa8d8ff];

const COLUMN_GEO = share(new THREE.CylinderGeometry(0.34, 0.34, 1.1, 28, 1, true));
const RING_GEO = share(new THREE.TorusGeometry(0.34, 0.035, 8, 36));
const DISC_GEO = share(new THREE.CircleGeometry(0.36, 32));
const POST_GEO = share(new THREE.CylinderGeometry(0.045, 0.06, 0.42, 8));
const BOWL_GEO = share(new THREE.CylinderGeometry(0.13, 0.07, 0.09, 10));
const FLAME_GEO = share(new THREE.ConeGeometry(0.075, 0.2, 8));
const MARK_GEO = share(new THREE.RingGeometry(0.3, 0.35, 32));
const COAL = share(new THREE.MeshBasicMaterial({ color: 0x4a3a35 }));
const FLAME = share(new THREE.MeshBasicMaterial({ color: 0xffb347 }));

/**
 * Arco gemelo: un círculo en el suelo, una columna de luz y un aro flotando.
 * Todo es horizontal o de revolución, así que se lee igual en las cuatro vistas.
 */
export class PortalMark {
  readonly object = new THREE.Group();
  private column: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private disc: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private ring: THREE.Mesh;
  private top: THREE.Vector3;
  private phase: number;
  active = true;

  constructor(readonly cell: Vec3, color: number, phase: number) {
    const [x, y, z] = cell;
    this.top = topOf({ x, y, z });
    this.phase = phase;
    this.disc = new THREE.Mesh(DISC_GEO, decal(new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 })));
    this.disc.rotation.x = -Math.PI / 2;
    this.disc.position.y = 0.02;
    this.column = new THREE.Mesh(COLUMN_GEO, new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.column.position.y = 0.55;
    this.ring = new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({ color }));
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 1.15;
    this.ring.add(glowSprite(color, 0.9, 0.5));
    for (const m of [this.disc, this.column, this.ring]) m.raycast = () => {};
    this.object.add(this.disc, this.column, this.ring);
    this.object.position.copy(this.top);
  }

  /** Sin casilla debajo (p. ej. se la llevó una rueda) el arco se apaga */
  setActive(on: boolean) {
    this.active = on;
    this.column.material.opacity = on ? 0.16 : 0.04;
    this.disc.material.opacity = on ? 0.55 : 0.15;
    this.ring.visible = on;
  }

  update(t: number, animate: boolean) {
    if (!animate || !this.active) return;
    this.ring.position.y = 1.15 + Math.sin(t * 2 + this.phase) * 0.06;
    this.column.material.opacity = 0.13 + Math.sin(t * 3 + this.phase) * 0.04;
  }
}

/** Brasero: un cuenco sobre un poste en la esquina de la casilla y una marca en el suelo */
export class BeaconMark {
  readonly object = new THREE.Group();
  private flame: THREE.Mesh;
  private glow: THREE.Sprite;
  private coal: THREE.Mesh;
  private mark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  lit = false;

  constructor(readonly cell: Vec3) {
    const [x, y, z] = cell;
    const top = topOf({ x, y, z });
    this.object.position.copy(top);
    this.mark = new THREE.Mesh(MARK_GEO, decal(new THREE.MeshBasicMaterial({ color: 0xe0765a, transparent: true, opacity: 0.55 })));
    this.mark.rotation.x = -Math.PI / 2;
    this.mark.position.y = 0.02;
    // En la esquina del fondo (vista inicial), para no tapar al personaje
    const corner = new THREE.Group();
    corner.position.set(-0.28, 0, -0.28);
    corner.scale.setScalar(1.35);
    const post = new THREE.Mesh(POST_GEO, MAT.brass);
    post.position.y = 0.21;
    const bowl = new THREE.Mesh(BOWL_GEO, MAT.brass);
    bowl.position.y = 0.46;
    this.coal = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10).rotateX(-Math.PI / 2), COAL);
    this.coal.position.y = 0.505;
    this.flame = new THREE.Mesh(FLAME_GEO, FLAME);
    this.flame.position.y = 0.6;
    this.glow = glowSprite(0xffb347, 0.9, 0.9);
    this.glow.position.y = 0.6;
    corner.add(post, bowl, this.coal, this.flame, this.glow);
    for (const m of [post, bowl, this.coal, this.flame, this.mark]) m.raycast = () => {};
    this.object.add(this.mark, corner);
    this.setLit(false);
  }

  setLit(on: boolean) {
    this.lit = on;
    this.flame.visible = this.glow.visible = on;
    this.mark.material.color.setHex(on ? 0xffc46b : 0xe0765a);
    this.mark.material.opacity = on ? 0.8 : 0.55;
  }

  update(t: number, animate: boolean) {
    if (!this.lit || !animate) return;
    const f = 1 + Math.sin(t * 13 + this.cell[0]) * 0.12 + Math.sin(t * 7.3) * 0.08;
    this.flame.scale.set(1, f, 1);
    this.glow.material.opacity = 0.75 + Math.sin(t * 9) * 0.15;
  }
}
