import * as THREE from 'three';
import type { LevelDef } from '../types';
import type { Block } from './Block';
import { buildDecor, type Decor } from './decor';
import { topOf } from './grid';
import { BOX, MAT, glowSprite } from './materials';
import { PathGraph, type PathNode } from './PathGraph';
import type { Mechanism } from './Mechanism';
import { Rotor } from './Rotor';
import { Slider } from './Slider';

/** Construye un nivel a partir de sus datos y mantiene su grafo de caminos */
export class Level {
  readonly def: LevelDef;
  readonly root = new THREE.Group();
  readonly blocks: Block[] = [];
  /** Piezas móviles: primero rotores, luego deslizadores */
  readonly mechs: Mechanism[] = [];
  readonly pickables: THREE.Object3D[] = [];
  readonly graph = new PathGraph();
  private decor: Decor[] = [];
  private goal: THREE.Mesh;
  private goalTop: THREE.Vector3;

  constructor(def: LevelDef) {
    this.def = def;

    for (const { kind, at: [x, y, z] } of def.blocks) {
      const mesh = new THREE.Mesh(BOX, MAT[kind]);
      mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
      const block: Block = { x, y, z, walk: kind === 'path', mesh };
      mesh.userData.block = block;
      this.blocks.push(block);
      this.pickables.push(mesh);
      this.root.add(mesh);
    }

    const mechs = [...(def.rotors ?? []).map(d => new Rotor(d)), ...(def.sliders ?? []).map(d => new Slider(d))];
    for (const m of mechs) {
      this.mechs.push(m);
      this.blocks.push(...m.blocks);
      this.pickables.push(...m.pickables);
      this.root.add(m.group, m.statics);
    }

    for (const dd of def.decor ?? []) {
      const d = buildDecor(dd);
      this.decor.push(d);
      this.root.add(d.object);
    }

    // Meta: una chispa de luz flotando sobre un halo
    const [gx, gy, gz] = def.goal;
    this.goalTop = topOf({ x: gx, y: gy, z: gz });
    this.goal = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), MAT.goal);
    this.goal.position.copy(this.goalTop).setY(this.goalTop.y + 0.55);
    this.goal.add(glowSprite(0xffc46b, 1.1, 0.8));
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.38, 32),
      new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.8 }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.copy(this.goalTop).setY(this.goalTop.y + 0.01);
    this.root.add(this.goal, halo);

    this.rebuild();
  }

  rebuild() {
    this.graph.rebuild(this.blocks);
  }

  get startNode(): PathNode {
    const n = this.graph.get(...this.def.start);
    if (!n) throw new Error(`La casilla de inicio ${this.def.start} no es caminable`);
    return n;
  }

  get goalNode(): PathNode | undefined {
    return this.graph.get(...this.def.goal);
  }

  /** Puntos que la cámara debe encuadrar */
  fitPoints(): THREE.Vector3[] {
    const pts: THREE.Vector3[] = [];
    for (const b of this.blocks) {
      if (b.mech) continue;
      for (const c of [0, 1]) for (const d of [0, 1]) for (const e of [0, 1]) {
        // Lo que queda bajo la niebla no se ve: no hace falta encuadrarlo
        pts.push(new THREE.Vector3(b.x + c, Math.max(b.y + d, -1.5), b.z + e));
      }
    }
    for (const m of this.mechs) pts.push(...m.reachPoints());
    for (const d of this.decor) pts.push(...d.points);
    pts.push(this.goal.position.clone().setY(this.goal.position.y + 0.4));
    return pts;
  }

  /** lit: el nivel está completado y el faro encendido */
  update(dt: number, t: number, animate: boolean, canRotate: boolean, lit: boolean) {
    for (const d of this.decor) d.update?.(dt, t, { lit, animate });
    this.goal.visible = !lit;
    if (!animate) return;
    this.goal.rotation.y += dt * 1.2;
    this.goal.position.y = this.goalTop.y + 0.55 + Math.sin(t * 2) * 0.06;
    const s = canRotate ? 1 + Math.sin(t * 3) * 0.08 : 1;
    for (const m of this.mechs) for (const k of m.knobs) k.scale.setScalar(s);
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse(o => {
      if (o instanceof THREE.Mesh && o.geometry !== BOX) o.geometry.dispose();
    });
  }
}
