import * as THREE from 'three';
import type { RotorDef } from '../types';
import type { Block } from './Block';
import { QUARTER, UP } from './grid';
import { BOX, MAT } from './materials';
import { Mechanism, type ScreenPoint, type ToScreen } from './Mechanism';

/** Plataforma que gira en cuartos de vuelta alrededor de su pivote */
export class Rotor extends Mechanism {
  readonly unit = QUARTER;
  protected readonly initialState: number;
  private def: RotorDef;

  constructor(def: RotorDef) {
    super();
    this.def = def;
    this.initialState = def.orient;
    this.locked = !!def.locked;
    const tileMat = def.locked ? MAT.linked : MAT.rotor;
    const [px, py, pz] = def.pivot;
    this.group.position.set(px + 0.5, py, pz + 0.5);

    for (const [lx, lz] of def.tiles) {
      const mesh = new THREE.Mesh(BOX, tileMat);
      mesh.position.set(lx, 0.5, lz);
      const block: Block = { x: 0, y: py, z: 0, walk: true, mesh, mech: this, lx, lz };
      mesh.userData.block = block;
      this.blocks.push(block);
      this.addPart(mesh);
    }

    // Rueda con manivela bajo el pivote
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.16, 40), MAT.wheel);
    wheel.position.y = -0.1;
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.45, 12), MAT.wheel);
    peg.position.set(0.8, 0.12, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), MAT.knob);
    knob.position.set(0.8, 0.38, 0);
    this.addPart(wheel);
    // Sin manivela si está bloqueada: no se puede girar a mano
    if (!def.locked) {
      for (const m of [peg, knob]) this.addPart(m);
      this.knobs.push(knob);
    }

    this.reset();
  }

  protected applyValue() {
    this.group.rotation.y = this.value;
  }

  protected updateCells() {
    const [px, , pz] = this.def.pivot;
    for (const b of this.blocks) {
      const v = new THREE.Vector3(b.lx, 0, b.lz).applyAxisAngle(UP, this.state * QUARTER);
      b.x = px + Math.round(v.x);
      b.z = pz + Math.round(v.z);
    }
  }

  protected clampState(s: number) {
    return ((s % 4) + 4) % 4;
  }

  protected nextState() {
    return this.state + 1;
  }

  override valueForState(s: number) {
    let d = this.clampState(s - this.state);
    if (d === 3) d = -1;
    return this.value + d * this.unit;
  }

  neighborStates() {
    return [this.clampState(this.state + 1), this.clampState(this.state + 3)];
  }

  /** Arrastre circular alrededor del pivote, tal como se ve en pantalla */
  dragDelta(from: ScreenPoint, to: ScreenPoint, toScreen: ToScreen) {
    const p = toScreen(this.group.getWorldPosition(new THREE.Vector3()));
    const a0 = Math.atan2(from.y - p.y, from.x - p.x);
    const a1 = Math.atan2(to.y - p.y, to.x - p.x);
    return -Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
  }

  center() {
    return this.group.position.clone();
  }

  reachPoints() {
    const r = Math.max(1, ...this.def.tiles.map(([x, z]) => Math.hypot(x, z) + 0.75));
    const c = this.group.position;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      for (const y of [-0.2, 1]) pts.push(new THREE.Vector3(c.x + Math.cos(a) * r, c.y + y, c.z + Math.sin(a) * r));
    }
    return pts;
  }
}
