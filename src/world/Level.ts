import * as THREE from 'three';
import type { ButtonDef, LevelDef } from '../types';
import type { Block } from './Block';
import { buildDecor, type Decor } from './decor';
import { key, topOf } from './grid';
import { BOX, MAT, SHARED, glowSprite, share } from './materials';
import type { Mechanism } from './Mechanism';
import { PathGraph, type PathNode } from './PathGraph';
import { Rotor } from './Rotor';
import { FACING, buildSlope } from './shapes';
import { Slider } from './Slider';

interface Button { def: ButtonDef; plate: THREE.Mesh; glow: THREE.Sprite }

const PLATE_GEO = share(new THREE.CylinderGeometry(0.3, 0.32, 0.08, 24));

/** Construye un nivel a partir de sus datos y mantiene su grafo de caminos */
export class Level {
  readonly def: LevelDef;
  readonly root = new THREE.Group();
  readonly blocks: Block[] = [];
  /** Piezas móviles: primero rotores, luego deslizadores */
  readonly mechs: Mechanism[] = [];
  readonly pickables: THREE.Object3D[] = [];
  readonly graph = new PathGraph();
  /** Objetos del decorado (el editor los toca para borrarlos); userData.decor = índice en def.decor */
  readonly decorObjects: THREE.Object3D[] = [];
  /** Vista isométrica actual (0–3): decide qué caminos se ven unidos */
  view: number;
  private buttons: Button[] = [];
  private decor: Decor[] = [];
  private goal: THREE.Mesh;
  private goalTop: THREE.Vector3;

  constructor(def: LevelDef) {
    this.def = def;
    this.view = def.view ?? 0;

    for (const { kind, at: [x, y, z], up } of def.blocks) {
      if (kind === 'stair' || kind === 'ramp') {
        const { group, meshes } = buildSlope(kind, up ?? 'x', MAT.path);
        group.position.set(x + 0.5, y + 0.5, z + 0.5);
        const block: Block = { x, y, z, walk: true, mesh: group, shape: 'slope', up: FACING[up ?? 'x'] };
        for (const m of meshes) { m.userData.block = block; this.pickables.push(m); }
        this.blocks.push(block);
        this.root.add(group);
        continue;
      }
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

    // Botones: una placa en el suelo que se hunde y brilla cuando su pieza está en posición
    for (const bd of def.buttons ?? []) {
      const plate = new THREE.Mesh(PLATE_GEO, MAT.knob);
      plate.position.copy(topOf({ x: bd.at[0], y: bd.at[1], z: bd.at[2] })).setY(bd.at[1] + 1.04);
      const glow = glowSprite(0xffc46b, 0.9, 0);
      glow.position.y = 0.1;
      plate.add(glow);
      this.root.add(plate);
      this.buttons.push({ def: bd, plate, glow });
    }

    (def.decor ?? []).forEach((dd, i) => {
      const d = buildDecor(dd);
      d.object.traverse(o => (o.userData.decor = i));
      this.decor.push(d);
      this.decorObjects.push(d.object);
      this.root.add(d.object);
    });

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
    this.graph.rebuild(this.blocks, this.view);
  }

  /** Coloca piezas y vista de golpe (lo usan deshacer y el solucionador) */
  applyState(states: readonly number[], view: number) {
    this.mechs.forEach((m, i) => m.setState(states[i]));
    this.view = view;
    this.rebuild();
  }

  get startNode(): PathNode {
    const n = this.graph.get(...this.def.start);
    if (!n) throw new Error(`La casilla de inicio ${this.def.start} no es caminable`);
    return n;
  }

  get goalNode(): PathNode | undefined {
    return this.graph.get(...this.def.goal);
  }

  /** ¿La pieza mi, en el estado s, se metería dentro de un bloque fijo o de otra pieza? */
  collides(mi: number, s: number): boolean {
    const m = this.mechs[mi];
    const prev = m.state;
    m.setState(s);
    const cells = m.blocks.map(b => key(b.x, b.y, b.z));
    m.setState(prev);
    const others = new Set(this.blocks.filter(b => b.mech !== m).map(b => key(b.x, b.y, b.z)));
    return cells.some(c => others.has(c));
  }

  /** Botón que se activaría al pisar esta casilla (su pieza aún no está en posición) */
  activeButtonAt(n: PathNode): ButtonDef | undefined {
    const k = key(n.x, n.y, n.z);
    return this.buttons.find(b => key(...b.def.at) === k && this.mechs[b.def.mech].state !== b.def.state)?.def;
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

  /** lit: el faro está encendido (nivel completado o intro) */
  update(dt: number, t: number, animate: boolean, canRotate: boolean, lit: boolean) {
    for (const d of this.decor) d.update?.(dt, t, { lit, animate });
    for (const b of this.buttons) {
      const on = this.mechs[b.def.mech].state === b.def.state;
      const y = b.def.at[1] + (on ? 1.01 : 1.04);
      b.plate.position.y += (y - b.plate.position.y) * Math.min(1, dt * 10);
      b.glow.material.opacity += ((on ? 0.8 : 0) - b.glow.material.opacity) * Math.min(1, dt * 4);
    }
    this.goal.visible = !lit;
    if (!animate) return;
    this.goal.rotation.y += dt * 1.2;
    this.goal.position.y = this.goalTop.y + 0.55 + Math.sin(t * 2) * 0.06;
    const s = canRotate ? 1 + Math.sin(t * 3) * 0.08 : 1;
    for (const m of this.mechs) for (const k of m.knobs) k.scale.setScalar(s);
  }

  /** Quita el nivel de la escena y libera lo que es solo suyo (lo compartido se queda) */
  dispose() {
    this.root.removeFromParent();
    const free = (o: { dispose(): void }) => { if (!SHARED.has(o)) o.dispose(); };
    this.root.traverse(o => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite || o instanceof THREE.Points || o instanceof THREE.Line)) return;
      // Todos los Sprite de Three.js comparten una misma geometría interna: esa no se toca
      if (!(o instanceof THREE.Sprite)) free(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) free(m);
    });
  }
}
