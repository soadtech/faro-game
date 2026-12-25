import * as THREE from 'three';
import type { SliderDef } from '../types';
import type { Block } from './Block';
import { BOX, MAT } from './materials';
import { Mechanism, type ScreenPoint, type ToScreen } from './Mechanism';

const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

/** Plataforma que se desliza por un raíl. Con axis 'y' es un ascensor. */
export class Slider extends Mechanism {
  readonly unit = 1;
  protected readonly initialState: number;
  private def: SliderDef;
  readonly axis: THREE.Vector3;
  private dir = 1;

  constructor(def: SliderDef) {
    super();
    this.def = def;
    this.axis = AXES[def.axis];
    this.initialState = def.pos;
    this.locked = !!def.locked;

    for (const [x, y, z] of def.tiles) {
      const mesh = new THREE.Mesh(BOX, def.locked ? MAT.linked : MAT.rotor);
      mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
      const block: Block = { x, y, z, walk: true, mesh, mech: this, base: [x, y, z] };
      mesh.userData.block = block;
      this.blocks.push(block);
      this.addPart(mesh);
    }

    // Asa en una cara visible del primer bloque
    const [kx, ky, kz] = def.tiles[0];
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), MAT.knob);
    if (def.axis === 'x') knob.position.set(kx + 0.5, ky + 0.5, kz + 1.08);
    else knob.position.set(kx + 1.08, ky + 0.5, kz + 0.5);
    if (!def.locked) {
      this.addPart(knob);
      this.knobs.push(knob);
    }

    this.buildRails();
    this.reset();
  }

  private buildRails() {
    const { min, max, axis } = this.def;
    const len = max - min + 1;
    for (const [x, y, z] of this.def.tiles) {
      if (axis === 'y') {
        // Dos postes a los lados del recorrido vertical
        for (const dz of [-0.08, 1.08]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, len, 0.1), MAT.wheel);
          post.position.set(x + 0.5, y + min + len / 2, z + dz);
          this.statics.add(post);
        }
      } else {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(axis === 'x' ? len : 0.16, 0.08, axis === 'z' ? len : 0.16),
          MAT.wheel,
        );
        const mid = (min + max) / 2;
        rail.position.set(x + 0.5 + (axis === 'x' ? mid : 0), y - 0.06, z + 0.5 + (axis === 'z' ? mid : 0));
        this.statics.add(rail);
      }
    }
  }

  protected applyValue() {
    const v = THREE.MathUtils.clamp(this.value, this.def.min - 0.15, this.def.max + 0.15);
    this.group.position.copy(this.axis).multiplyScalar(v);
  }

  protected updateCells() {
    for (const b of this.blocks) {
      const [x, y, z] = b.base!;
      b.x = x + this.axis.x * this.state;
      b.y = y + this.axis.y * this.state;
      b.z = z + this.axis.z * this.state;
    }
  }

  protected clampState(s: number) {
    return THREE.MathUtils.clamp(s, this.def.min, this.def.max);
  }

  protected nextState() {
    if (this.state + this.dir > this.def.max || this.state + this.dir < this.def.min) this.dir = -this.dir;
    return this.state + this.dir;
  }

  override snapValue() {
    return this.clampState(Math.round(this.value));
  }

  neighborStates() {
    return [this.state - 1, this.state + 1].filter(s => s >= this.def.min && s <= this.def.max);
  }

  /** Proyecta el movimiento del puntero sobre la dirección del raíl en pantalla */
  dragDelta(from: ScreenPoint, to: ScreenPoint, toScreen: ToScreen) {
    const o = this.center();
    const a = toScreen(o);
    const b = toScreen(o.clone().add(this.axis));
    const vx = b.x - a.x, vy = b.y - a.y;
    const len2 = vx * vx + vy * vy || 1;
    return ((to.x - from.x) * vx + (to.y - from.y) * vy) / len2;
  }

  center() {
    const c = new THREE.Vector3();
    for (const b of this.blocks) c.add(b.mesh.getWorldPosition(new THREE.Vector3()));
    return c.divideScalar(this.blocks.length);
  }

  reachPoints() {
    const pts: THREE.Vector3[] = [];
    for (const [x, y, z] of this.def.tiles) {
      for (const s of [this.def.min, this.def.max]) {
        const o = new THREE.Vector3(x, y, z).addScaledVector(this.axis, s);
        for (const c of [0, 1]) for (const d of [0, 1]) for (const e of [0, 1]) pts.push(o.clone().add(new THREE.Vector3(c, d, e)));
      }
    }
    return pts;
  }
}
