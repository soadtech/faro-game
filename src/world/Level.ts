import * as THREE from 'three';
import type { ButtonDef, LevelDef } from '../types';
import type { Block } from './Block';
import { buildDecor, type Decor } from './decor';
import { key, topOf } from './grid';
import { BOX, MAT, SHARED, decal, glowSprite, share } from './materials';
import type { Mechanism } from './Mechanism';
import { PathGraph, type PathNode } from './PathGraph';
import { Lamp, Mirror, traceBeams } from './Light';
import { BeaconMark, PORTAL_COLORS, PortalMark } from './marks';
import { Rotor } from './Rotor';
import { FACING, buildSlope } from './shapes';
import { Slider } from './Slider';

interface Button { def: ButtonDef; plate: THREE.Mesh; glow: THREE.Sprite }

const PLATE_GEO = share(new THREE.CylinderGeometry(0.3, 0.32, 0.08, 24));
// Cristal apagado: casi transparente, con las aristas marcadas
const GLASS_OFF = share(new THREE.MeshBasicMaterial({ color: 0xd4f1f6, transparent: true, opacity: 0.22, depthWrite: false }));
const GLASS_EDGES = share(new THREE.EdgesGeometry(BOX));
const GLASS_LINE = share(new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
// Haz de luz: un núcleo brillante y un halo más ancho, con mezcla aditiva
const BEAM_GEO = share(new THREE.BoxGeometry(1, 1, 1));
const BEAM_CORE = share(new THREE.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
const BEAM_HALO = share(new THREE.MeshBasicMaterial({ color: 0xffb85c, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));

/** Construye un nivel a partir de sus datos y mantiene su grafo de caminos */
export class Level {
  readonly def: LevelDef;
  readonly root = new THREE.Group();
  readonly blocks: Block[] = [];
  /** Chispa de luz (si el nivel tiene) y el punto sobre el que flota */
  spark?: THREE.Group;
  private sparkTop?: THREE.Vector3;
  /** Piezas móviles: rotores, deslizadores, focos y espejos, en ese orden */
  readonly mechs: Mechanism[] = [];
  readonly lamps: Lamp[] = [];
  readonly mirrors: Mirror[] = [];
  /** Celdas de cristal iluminadas ahora mismo */
  lit = new Set<string>();
  private beams = new THREE.Group();
  private segments: { from: THREE.Vector3; to: THREE.Vector3 }[] = [];
  private beamsDirty = false;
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
  private goalHalo: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private portals: PortalMark[] = [];
  private beacons: BeaconMark[] = [];
  /** Braseros encendidos, un bit por brasero */
  beaconMask = 0;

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
      const glass = kind === 'glass';
      const mesh = new THREE.Mesh(BOX, glass ? GLASS_OFF : MAT[kind]);
      mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
      if (glass) {
        const edges = new THREE.LineSegments(GLASS_EDGES, GLASS_LINE);
        edges.raycast = () => {}; // no se toca: se toca el cubo
        mesh.add(edges);
      }
      const block: Block = { x, y, z, walk: kind === 'path' || glass, mesh, glass };
      mesh.userData.block = block;
      this.blocks.push(block);
      this.pickables.push(mesh);
      this.root.add(mesh);
    }

    this.lamps.push(...(def.lamps ?? []).map(d => new Lamp(d)));
    this.mirrors.push(...(def.mirrors ?? []).map(d => new Mirror(d)));
    const mechs = [
      ...(def.rotors ?? []).map(d => new Rotor(d)), ...(def.sliders ?? []).map(d => new Slider(d)),
      ...this.lamps, ...this.mirrors,
    ];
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
      decal(new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.8 })),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.copy(this.goalTop).setY(this.goalTop.y + 0.02);
    this.goalHalo = halo;
    this.root.add(this.goal, halo, this.beams);

    (def.portals ?? []).forEach(({ a, b }, i) => {
      for (const [k, c] of [a, b].entries()) {
        const m = new PortalMark(c, PORTAL_COLORS[i % PORTAL_COLORS.length], i + k * 1.7);
        this.portals.push(m);
        this.root.add(m.object);
      }
    });
    for (const c of def.beacons ?? []) {
      const m = new BeaconMark(c);
      this.beacons.push(m);
      this.root.add(m.object);
    }

    // Chispa de luz (coleccionable): una estrellita blanca con halo frío
    if (def.spark) {
      const [sx, sy, sz] = def.spark;
      this.sparkTop = topOf({ x: sx, y: sy, z: sz });
      this.spark = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), MAT.spark);
      core.scale.set(0.7, 1.5, 0.7);
      const cross = core.clone();
      cross.rotation.z = Math.PI / 2;
      this.spark.add(core, cross, glowSprite(0xcfe6ff, 0.75, 0.9));
      this.spark.position.copy(this.sparkTop).setY(this.sparkTop.y + 0.5);
      this.root.add(this.spark);
    }

    this.rebuild();
  }

  rebuild() {
    this.traceLight();
    // El cristal sin luz no existe para el personaje: ni se pisa ni tapa nada
    const blocks = this.lit.size || this.blocks.some(b => b.glass)
      ? this.blocks.filter(b => !b.glass || this.lit.has(key(b.x, b.y, b.z)))
      : this.blocks;
    const portals = (this.def.portals ?? []).map(({ a, b }) => ({
      a: { x: a[0], y: a[1], z: a[2] }, b: { x: b[0], y: b[1], z: b[2] },
    }));
    this.graph.rebuild(blocks, this.view, portals);
    for (const p of this.portals) p.setActive(!!this.graph.get(...p.cell));
  }

  /** Sigue los haces de luz, enciende el cristal que tocan y dibuja los rayos */
  private traceLight() {
    if (!this.lamps.length && !this.blocks.some(b => b.glass)) return;
    const solid = new Set<string>(), glass = new Set<string>();
    for (const b of this.blocks) {
      if (b.mech instanceof Mirror) continue;
      (b.glass ? glass : solid).add(key(b.x, b.y, b.z));
    }
    const { lit, segments } = traceBeams(this.lamps, this.mirrors, solid, glass);
    this.lit = lit;
    for (const b of this.blocks) {
      if (b.glass) (b.mesh as THREE.Mesh).material = lit.has(key(b.x, b.y, b.z)) ? MAT.glassLit : GLASS_OFF;
    }
    this.segments = segments;
    this.beamsDirty = true;
  }

  /** Dibuja los rayos (solo al pintar: el solucionador reconstruye miles de veces) */
  private drawBeams() {
    this.beamsDirty = false;
    this.beams.clear();
    for (const { from, to } of this.segments) {
      const len = from.distanceTo(to);
      if (len < 1e-3) continue;
      const mid = from.clone().add(to).multiplyScalar(0.5);
      const alongX = Math.abs(to.x - from.x) > Math.abs(to.z - from.z);
      for (const [mat, w] of [[BEAM_CORE, 0.07], [BEAM_HALO, 0.22]] as const) {
        const m = new THREE.Mesh(BEAM_GEO, mat);
        m.position.copy(mid);
        m.scale.set(alongX ? len : w, w, alongX ? w : len);
        m.raycast = () => {};
        this.beams.add(m);
      }
    }
  }

  /** ¿Seguiría existiendo esta casilla (el cristal iluminado) tras el último cambio? */
  hasNode(cell: { x: number; y: number; z: number }) {
    return !!this.graph.get(cell.x, cell.y, cell.z);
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

  /** Índice del brasero de esa casilla, o -1 */
  beaconAt(n: PathNode) {
    return (this.def.beacons ?? []).findIndex(([x, y, z]) => n.x === x && n.y === y && n.z === z);
  }

  /** Cuántos braseros quedan por encender */
  get beaconsLeft() {
    return this.beacons.filter((_, k) => !(this.beaconMask & (1 << k))).length;
  }

  setBeaconMask(mask: number) {
    this.beaconMask = mask & ((1 << this.beacons.length) - 1);
    this.beacons.forEach((b, k) => b.setLit(!!(this.beaconMask & (1 << k))));
    // Con braseros apagados, la meta se ve pequeña y apagada
    const ready = !this.beaconsLeft;
    this.goal.scale.setScalar(ready ? 1 : 0.55);
    this.goalHalo.material.opacity = ready ? 0.8 : 0.25;
  }

  /** Casilla de la chispa, si el nivel tiene */
  get sparkNode(): PathNode | undefined {
    return this.def.spark ? this.graph.get(...this.def.spark) : undefined;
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

  /** La lámpara del faro del nivel (o, si no tiene, un poco por encima de la meta) */
  lampPosition(): THREE.Vector3 {
    const lh = this.def.decor?.find(d => d.type === 'lighthouse');
    if (lh) return new THREE.Vector3(lh.at[0] + 0.5, lh.at[1] + 2.47 * (lh.scale ?? 1), lh.at[2] + 0.5);
    return this.goalTop.clone().setY(this.goalTop.y + 1.5);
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
      // La farolera, de pie en las casillas por las que se anda
      if (b.walk) pts.push(new THREE.Vector3(b.x + 0.5, b.y + 2.6, b.z + 0.5));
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
    if (this.beamsDirty) this.drawBeams();
    this.goal.visible = !lit;
    if (!animate) return;
    this.goal.rotation.y += dt * 1.2;
    this.goal.position.y = this.goalTop.y + 0.55 + Math.sin(t * 2) * 0.06;
    for (const p of this.portals) p.update(t, animate);
    for (const b of this.beacons) b.update(t, animate);
    if (this.spark && this.sparkTop) {
      this.spark.rotation.y += dt * 2;
      this.spark.position.y = this.sparkTop.y + 0.5 + Math.sin(t * 2.6 + 1) * 0.07;
    }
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
