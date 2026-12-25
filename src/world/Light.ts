import * as THREE from 'three';
import type { LampDef, MirrorDef } from '../types';
import type { Block } from './Block';
import { QUARTER, UP, key } from './grid';
import { MAT, share } from './materials';
import { Mechanism, type ScreenPoint, type ToScreen } from './Mechanism';

const BASE_GEO = share(new THREE.CylinderGeometry(0.32, 0.38, 0.14, 8));
const KNOB_GEO = share(new THREE.SphereGeometry(0.11, 14, 10));
const PEG_GEO = share(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8));
// Zona invisible para tocar la pieza: en el móvil la manivela es muy pequeña
const HIT_GEO = share(new THREE.SphereGeometry(0.55, 10, 8));
const HIT_MAT = share(new THREE.MeshBasicMaterial({ visible: false }));

/**
 * Pieza que gira sobre su propia casilla en cuartos de vuelta (foco o espejo).
 * Ocupa la celda: no se puede pisar ni atravesar, y para cualquier haz que no
 * sepa desviar.
 */
abstract class Spinner extends Mechanism {
  readonly unit = QUARTER;
  protected readonly initialState: number;
  readonly cell: THREE.Vector3Tuple;
  /** Cuántos estados distintos tiene antes de repetirse */
  protected abstract readonly turns: number;
  protected readonly head = new THREE.Group();

  constructor(at: THREE.Vector3Tuple, state: number, locked: boolean) {
    super();
    this.cell = at;
    this.initialState = state;
    this.locked = locked;
    const [x, y, z] = at;
    this.group.position.set(x + 0.5, y, z + 0.5);
    const base = new THREE.Mesh(BASE_GEO, locked ? MAT.linked : MAT.wheel);
    base.position.y = 0.07;
    this.addPart(base);
    this.group.add(this.head);
    // La celda queda ocupada (sin malla propia: la pieza ya se ve)
    const block: Block = { x, y, z, walk: false, mesh: base, mech: this };
    this.blocks.push(block);
    if (!locked) {
      const hit = new THREE.Mesh(HIT_GEO, HIT_MAT);
      hit.position.y = 0.55;
      hit.userData.mech = this;
      this.group.add(hit);
      this.pickables.push(hit);
    }
  }

  /** Manivela para girarla a mano (no la tienen las que mueven los botones) */
  protected addKnob(x: number, z: number, y = 0.44) {
    if (this.locked) return;
    const peg = new THREE.Mesh(PEG_GEO, MAT.wheel);
    peg.position.set(x, y - 0.19, z);
    const knob = new THREE.Mesh(KNOB_GEO, MAT.knob);
    knob.position.set(x, y, z);
    this.head.add(peg, knob);
    peg.userData.mech = knob.userData.mech = this;
    this.pickables.push(peg, knob);
    this.knobs.push(knob);
  }

  protected updateCells() { /* no se mueve de su casilla */ }

  protected clampState(s: number) {
    return ((s % this.turns) + this.turns) % this.turns;
  }

  protected nextState() {
    return this.state + 1;
  }

  override valueForState(s: number) {
    let d = ((s - this.state) % 4 + 4) % 4;
    if (this.turns === 2) d %= 2;
    if (d === 3) d = -1;
    return this.value + d * this.unit;
  }

  override settle() {
    this.setState(Math.round(this.value / this.unit));
  }

  override setState(s: number) {
    this.state = this.clampState(Math.round(s));
    // El valor sigue continuo (sin saltos de media vuelta en los espejos)
    const turns = Math.round(this.value / this.unit);
    const delta = ((this.state - turns) % this.turns + this.turns) % this.turns;
    this.setValue((turns + delta) * this.unit);
    this.updateCells();
  }

  neighborStates() {
    return this.turns === 2 ? [1 - this.state] : [this.clampState(this.state + 1), this.clampState(this.state + 3)];
  }

  dragDelta(from: ScreenPoint, to: ScreenPoint, toScreen: ToScreen) {
    const p = toScreen(this.group.getWorldPosition(new THREE.Vector3()));
    const a0 = Math.atan2(from.y - p.y, from.x - p.x);
    const a1 = Math.atan2(to.y - p.y, to.x - p.x);
    return -Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0));
  }

  center() {
    return this.group.position.clone().setY(this.group.position.y + 0.5);
  }

  reachPoints() {
    const c = this.group.position;
    return [new THREE.Vector3(c.x - 0.5, c.y, c.z - 0.5), new THREE.Vector3(c.x + 0.5, c.y + 1.3, c.z + 0.5)]; // incluye la manivela
  }
}

/** Foco: lanza un haz en horizontal hacia donde apunta (+x en el estado 0) */
export class Lamp extends Spinner {
  protected readonly turns = 4;

  constructor(def: LampDef) {
    super(def.at, def.dir, !!def.locked);
    // Cuerpo del foco, con la lente mirando a +x
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.42, 8).rotateZ(Math.PI / 2), MAT.brass);
    body.position.set(0, 0.5, 0);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12).rotateZ(Math.PI / 2), MAT.lantern);
    lens.position.set(0.23, 0.5, 0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 8), MAT.brass);
    post.position.y = 0.23;
    for (const m of [body, lens, post]) { m.userData.mech = this; this.head.add(m); this.pickables.push(m); }
    // Manivela detrás del foco y por encima de él, para que no la tape
    this.addKnob(-0.34, 0, 0.86);
    this.reset();
  }

  /** Dirección del haz en la cuadrícula */
  get dir(): [number, number] {
    const v = new THREE.Vector3(1, 0, 0).applyAxisAngle(UP, this.state * QUARTER);
    return [Math.round(v.x), Math.round(v.z)];
  }

  protected applyValue() {
    this.head.rotation.y = this.value;
  }
}

/**
 * Espejo vertical en diagonal: desvía el haz 90°. Solo tiene dos posiciones
 * útiles (girarlo media vuelta lo deja igual).
 */
export class Mirror extends Spinner {
  protected readonly turns = 2;

  constructor(def: MirrorDef) {
    super(def.at, def.state, !!def.locked);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.06), MAT.mirror);
    glass.position.y = 0.52;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 0.1), MAT.brass);
    frame.position.y = 0.88;
    // Brazo en lo alto del marco con la manivela en la punta: por encima del
    // cristal, se ve desde cualquier vista (antes quedaba escondida detrás)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.4), MAT.brass);
    arm.position.set(0, 0.93, 0.18);
    for (const m of [glass, frame, arm]) { m.userData.mech = this; this.head.add(m); this.pickables.push(m); }
    this.addKnob(0, 0.36, 1.12);
    this.reset();
  }

  /**
   * Dirección de salida para un haz que entra con dirección (dx, dz).
   * Estado 0: espejo a lo largo de la diagonal (1, 1); estado 1: de (1, -1).
   */
  reflect(dx: number, dz: number): [number, number] {
    return this.state === 0 ? [dz, dx] : [-dz, -dx];
  }

  protected applyValue() {
    this.head.rotation.y = -Math.PI / 4 + this.value;
  }
}

export interface BeamSegment { from: THREE.Vector3; to: THREE.Vector3 }

/**
 * Sigue el haz de cada foco por la cuadrícula. Atraviesa el aire y el cristal
 * (que se enciende), se desvía en los espejos y para en cualquier otro bloque.
 * Devuelve las celdas de cristal iluminadas y los tramos que dibujar.
 */
export function traceBeams(lamps: Lamp[], mirrors: Mirror[], solid: Set<string>, glass: Set<string>, maxSteps = 48) {
  const lit = new Set<string>();
  const segments: BeamSegment[] = [];
  const mirrorAt = new Map(mirrors.map(m => [key(...m.cell), m]));
  for (const lamp of lamps) {
    let [x, y, z] = lamp.cell;
    let [dx, dz] = lamp.dir;
    let start = new THREE.Vector3(x + 0.5 + dx * 0.3, y + 0.5, z + 0.5 + dz * 0.3);
    const seen = new Set<string>();
    for (let i = 0; i < maxSteps; i++) {
      x += dx; z += dz;
      const k = key(x, y, z);
      const mirror = mirrorAt.get(k);
      if (mirror) {
        const mid = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5);
        segments.push({ from: start, to: mid });
        start = mid;
        const loop = `${k}|${dx},${dz}`;
        if (seen.has(loop)) break; // dos espejos que se devuelven el haz
        seen.add(loop);
        [dx, dz] = mirror.reflect(dx, dz);
        continue;
      }
      if (glass.has(k)) { lit.add(k); continue; }
      if (solid.has(k)) {
        segments.push({ from: start, to: new THREE.Vector3(x + 0.5 - dx * 0.5, y + 0.5, z + 0.5 - dz * 0.5) });
        start = null as unknown as THREE.Vector3;
        break;
      }
    }
    // Sin nada que lo pare: se pierde a lo lejos
    if (start) segments.push({ from: start, to: new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5) });
  }
  return { lit, segments };
}
