import * as THREE from 'three';
import type { Game } from '../core/Game';
import { describeAction, solve, walkOnly } from '../core/solver';
import { LEVELS } from '../levels';
import { line } from '../levels/helpers';
import type { Facing, LampDef, LevelDef, MirrorDef, RotorDef, SkyDef, SliderDef, Vec3 } from '../types';
import type { Block } from '../world/Block';
import type { Level } from '../world/Level';
import { buildSlope } from '../world/shapes';
import { levelToCode, validName } from './serialize';

type Tool =
  | 'select' | 'path' | 'base' | 'stair' | 'ramp' | 'glass' | 'rotor' | 'slider' | 'lamp' | 'mirror' | 'button'
  | 'start' | 'goal' | 'erase' | 'lighthouse' | 'dome' | 'spire' | 'band' | 'window' | 'arch';

const TOOLS: { id: Tool; label: string; key: string; group: string; help: string }[] = [
  { id: 'select', label: 'Elegir', key: '1', group: 'Editar', help: 'Clic en una pieza o un botón para ver y cambiar sus propiedades.' },
  { id: 'erase', label: 'Borrar', key: 'X', group: 'Editar', help: 'Clic en un bloque, pieza o adorno para quitarlo. Mayús+clic o clic derecho borra con cualquier herramienta.' },
  { id: 'path', label: 'Camino', key: '2', group: 'Bloques', help: 'Clic en una cara para poner un bloque al lado, o en la rejilla. Si «Columna automática» está activa, se rellena por debajo.' },
  { id: 'base', label: 'Base', key: '3', group: 'Bloques', help: 'Bloque decorativo: no se camina por encima.' },
  { id: 'stair', label: 'Escalera', key: '4', group: 'Bloques', help: 'Sube una altura hacia la orientación actual (R para girarla).' },
  { id: 'ramp', label: 'Rampa', key: '5', group: 'Bloques', help: 'Como la escalera, pero lisa. R para girarla.' },
  { id: 'glass', label: 'Cristal', key: 'G', group: 'Bloques', help: 'Pasarela de cristal: solo se pisa mientras la atraviesa el haz de un foco. Va a la misma altura que el foco.' },
  { id: 'rotor', label: 'Rueda', key: '6', group: 'Piezas', help: 'Clic donde va el eje. Crea una plataforma de 3 casillas hacia la orientación actual; ajústala en el panel.' },
  { id: 'slider', label: 'Deslizador', key: '7', group: 'Piezas', help: 'Plataforma sobre raíl. Elige eje y recorrido en el panel (eje y = ascensor).' },
  { id: 'lamp', label: 'Foco', key: 'L', group: 'Piezas', help: 'Lanza un haz horizontal hacia la orientación actual (R para girarla). Ocupa su casilla: ponlo sobre una base, a la altura del cristal.' },
  { id: 'mirror', label: 'Espejo', key: 'M', group: 'Piezas', help: 'Desvía el haz 90°. Tiene dos posiciones; cámbiala en el panel.' },
  { id: 'button', label: 'Botón', key: '8', group: 'Piezas', help: 'Elige antes una pieza; luego clic sobre un camino. Al pisarlo, la pieza va al estado indicado.' },
  { id: 'start', label: 'Inicio', key: '9', group: 'Recorrido', help: 'Clic sobre la casilla donde empieza el personaje.' },
  { id: 'goal', label: 'Meta', key: '0', group: 'Recorrido', help: 'Clic sobre la casilla a la que hay que llegar.' },
  { id: 'lighthouse', label: 'Faro', key: 'F', group: 'Adornos', help: 'Clic sobre un bloque para poner el faro encima.' },
  { id: 'dome', label: 'Cúpula', key: 'C', group: 'Adornos', help: 'Clic sobre un bloque para poner una cúpula encima.' },
  { id: 'spire', label: 'Aguja', key: 'T', group: 'Adornos', help: 'Clic sobre un bloque para poner encima una torre con tejado puntiagudo.' },
  { id: 'band', label: 'Cornisa', key: 'B', group: 'Adornos', help: 'Clic en un bloque para ponerle una cornisa arriba.' },
  { id: 'window', label: 'Ventana', key: 'V', group: 'Adornos', help: 'Clic en una cara lateral visible de un bloque (las que miran a la cámara en la vista 0).' },
  { id: 'arch', label: 'Arco', key: 'A', group: 'Adornos', help: 'Bloque con arco, como los bloques: R cambia su dirección.' },
];

const SKIES: { name: string; sky?: SkyDef }[] = [
  { name: 'Atardecer (por defecto)' },
  { name: 'Mañana', sky: { top: 0xe3eef5, mid: 0xbcd6e6, low: 0xf2c4ae, sun: [0.2, 0.72], tint: 0xf4f6ff } },
  { name: 'Brisa', sky: { top: 0x3c6e8f, mid: 0x9ec4c9, low: 0xf2dcc0, sun: [0.78, 0.7] } },
  { name: 'Crepúsculo', sky: { top: 0x5a4a7a, mid: 0xc48fa0, low: 0xf6c99a, sun: [0.3, 0.62] } },
  { name: 'Noche', sky: { top: 0x0f1d3a, mid: 0x23406b, low: 0x4f6f99, sun: [0.24, 0.8], tint: 0x8090c4 } },
];

const FACINGS: Facing[] = ['x', 'z', '-x', '-z'];
const FACING_VEC: Record<Facing, [number, number]> = { x: [1, 0], '-x': [-1, 0], z: [0, 1], '-z': [0, -1] };
const FACING_LABEL: Record<Facing, string> = { x: '+x', z: '+z', '-x': '−x', '-z': '−z' };
const FLOOR = -4; // hasta dónde bajan las columnas automáticas
const STORE = 'faro.editor';

const k = (v: readonly number[]) => v.join(',');
const same = (a: readonly number[], b: readonly number[]) => k(a) === k(b);

function blank(): LevelDef {
  return {
    title: 'Nivel nuevo',
    start: [0, 0, 0],
    goal: [3, 0, 0],
    blocks: [
      ...line('path', [0, 0, 0], [3, 0, 0]),
      ...line('base', [0, FLOOR, 0], [0, -1, 0]),
      ...line('base', [3, FLOOR, 0], [3, -1, 0]),
      ...line('base', [4, FLOOR, 0], [4, 0, 0]),
    ],
    decor: [{ type: 'lighthouse', at: [4, 1, 0] }],
  };
}

interface Target {
  ok: boolean;
  /** Celda afectada */
  cell: Vec3;
  /** Cómo dibujar la previsualización */
  shape: 'cube' | 'top' | 'face' | 'slope';
  normal?: THREE.Vector3;
  block?: Block;
  mech?: number;
  decor?: number;
  why?: string;
}

type Selection = { kind: 'mech'; index: number } | { kind: 'button'; index: number } | null;

export interface EditorHost {
  /** Jugar el borrador */
  play(def: LevelDef): void;
  exit(): void;
  tip(text: string): void;
}

/** Editor de niveles (solo en desarrollo) */
export class Editor {
  private draft: LevelDef = blank();
  private name = `level${LEVELS.length + 1}`;
  private tool: Tool = 'path';
  private facing: Facing = 'x';
  private layer = 0;
  private view = 0;
  private autoColumn = true;
  private showLinks = true;
  private sel: Selection = null;
  private history: string[] = [];
  private future: string[] = [];
  private active = false;
  private press: { x: number; y: number; erase: boolean } | null = null;
  private hover: Target | null = null;
  private analyzeTimer = 0;
  private overwrite = '';

  private root: HTMLElement;
  private overlay = new THREE.Group();
  private grid: THREE.GridHelper;
  private links = new THREE.Group();
  private ghost = new THREE.Group();
  private ghostMat = new THREE.MeshBasicMaterial({ color: 0x7be0a0, transparent: true, opacity: 0.4, depthWrite: false });
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private game: Game;
  private host: EditorHost;
  private canvas: HTMLCanvasElement;

  constructor(game: Game, host: EditorHost) {
    this.game = game;
    this.host = host;
    this.canvas = game.renderer.domElement;
    this.grid = new THREE.GridHelper(24, 24, 0xffffff, 0xffffff);
    const gm = this.grid.material as THREE.Material;
    gm.transparent = true;
    gm.opacity = 0.22;
    gm.depthWrite = false;
    this.overlay.add(this.grid, this.links, this.ghost);
    this.root = this.buildUI();
    document.getElementById('stage')!.append(this.root);
    this.restore();
  }

  get isActive() { return this.active; }

  // ---------- Abrir y cerrar ----------

  open() {
    if (this.active) return;
    this.active = true;
    this.game.setEditing(true);
    this.game.world.add(this.overlay);
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointerleave', this.onLeave);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.onContext);
    this.rebuild(true);
  }

  close() {
    if (!this.active) return;
    this.active = false;
    this.overlay.removeFromParent();
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContext);
    this.game.setEditing(false);
  }

  /** Copia del borrador (para jugarlo) */
  get level(): LevelDef { return structuredClone(this.draft); }

  // ---------- Estado ----------

  private get lv(): Level { return this.game.currentLevelObject; }
  private get rotors() { return (this.draft.rotors ??= []); }
  private get sliders() { return (this.draft.sliders ??= []); }
  private get lamps() { return (this.draft.lamps ??= []); }
  private get mirrors() { return (this.draft.mirrors ??= []); }
  /** Número de piezas móviles, en el orden del nivel: ruedas, deslizadores, focos y espejos */
  private get mechCount() { return this.rotors.length + this.sliders.length + this.lamps.length + this.mirrors.length; }

  /**
   * Añade una pieza al final de su lista. Las piezas de las listas siguientes
   * cambian de número, así que los botones que las mueven se corrigen.
   */
  private addMech(kind: 'rotor' | 'slider' | 'lamp' | 'mirror', add: () => number) {
    const lists = { rotor: this.rotors, slider: this.sliders, lamp: this.lamps, mirror: this.mirrors };
    const order = ['rotor', 'slider', 'lamp', 'mirror'] as const;
    let index = 0;
    for (const o of order) { index += lists[o].length; if (o === kind) break; }
    add();
    this.draft.buttons = this.buttons.map(b => (b.mech >= index ? { ...b, mech: b.mech + 1 } : b));
    this.sel = { kind: 'mech', index };
  }
  private get buttons() { return (this.draft.buttons ??= []); }
  private get decor() { return (this.draft.decor ??= []); }

  private save() {
    try {
      localStorage.setItem(STORE, JSON.stringify({
        draft: this.draft, name: this.name, view: this.view, layer: this.layer, tool: this.tool, facing: this.facing,
        autoColumn: this.autoColumn, showLinks: this.showLinks,
      }));
    } catch { /* sin almacenamiento */ }
  }

  private restore() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) ?? 'null');
      if (!s?.draft) return;
      Object.assign(this, {
        draft: s.draft, name: s.name ?? this.name, view: s.view ?? 0, layer: s.layer ?? 0, tool: s.tool ?? 'path',
        facing: s.facing ?? 'x', autoColumn: s.autoColumn ?? true, showLinks: s.showLinks ?? true,
      });
    } catch { /* borrador dañado: se empieza de cero */ }
  }

  /** Guarda el estado para deshacer y aplica un cambio */
  private change(fn: () => void) {
    this.history.push(JSON.stringify(this.draft));
    if (this.history.length > 200) this.history.shift();
    this.future = [];
    fn();
    this.overwrite = '';
    this.rebuild();
  }

  undo() {
    const prev = this.history.pop();
    if (!prev) return;
    this.future.push(JSON.stringify(this.draft));
    this.draft = JSON.parse(prev);
    this.sel = null;
    this.rebuild();
  }

  redo() {
    const next = this.future.pop();
    if (!next) return;
    this.history.push(JSON.stringify(this.draft));
    this.draft = JSON.parse(next);
    this.sel = null;
    this.rebuild();
  }

  private load(def: LevelDef, name: string) {
    this.change(() => {
      this.draft = structuredClone(def);
      this.name = name;
      this.view = def.view ?? 0;
      this.sel = null;
    });
    this.rebuild(true);
  }

  /** Vuelve a montar el nivel en la escena y actualiza todo lo que depende de él */
  private rebuild(refocus = false) {
    if (!this.active) return;
    if (this.sel?.kind === 'mech' && this.sel.index >= this.mechCount) this.sel = null;
    if (this.sel?.kind === 'button' && this.sel.index >= this.buttons.length) this.sel = null;
    this.game.loadDef(this.draft, { view: this.view }, { keepCamera: !refocus });
    if (refocus) this.game.setView(this.view, false);
    this.placeGrid();
    this.drawLinks();
    this.drawGhost();
    this.renderPanel();
    this.save();
    clearTimeout(this.analyzeTimer);
    this.status('Analizando…', 'busy');
    this.analyzeTimer = window.setTimeout(() => this.analyze(), 250);
  }

  // ---------- Escena auxiliar ----------

  private placeGrid() {
    const bs = this.draft.blocks;
    const cx = bs.length ? Math.round(bs.reduce((s, b) => s + b.at[0], 0) / bs.length) : 0;
    const cz = bs.length ? Math.round(bs.reduce((s, b) => s + b.at[2], 0) / bs.length) : 0;
    this.grid.position.set(cx, this.layer, cz);
  }

  /** Conexiones de la vista actual: blancas las reales, doradas las ilusiones */
  private drawLinks() {
    for (const c of [...this.links.children]) {
      c.removeFromParent();
      const o = c as THREE.LineSegments | THREE.Points;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    }
    if (!this.showLinks) return;
    const real: number[] = [], fake: number[] = [], dots: number[] = [];
    const seen = new Set<string>();
    const lift = (v: THREE.Vector3) => [v.x, v.y + 0.04, v.z];
    for (const n of this.lv.graph.all()) {
      dots.push(...lift(n.center));
      for (const l of n.links) {
        const id = [k([n.x, n.y, n.z]), k([l.to.x, l.to.y, l.to.z])].sort().join('|');
        if (seen.has(id)) continue;
        seen.add(id);
        const out = l.exit.distanceTo(l.enter) < 1e-6 ? real : fake;
        out.push(...lift(n.center), ...lift(l.exit), ...lift(l.enter), ...lift(l.to.center));
      }
    }
    const lines = (pts: number[], color: number) => {
      const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }));
      m.renderOrder = 10;
      this.links.add(m);
    };
    lines(real, 0xffffff);
    lines(fake, 0xffc046);
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 5, sizeAttenuation: false, depthTest: false }));
    p.renderOrder = 10;
    this.links.add(p);
    this.linkCount = { real: real.length / 12, fake: fake.length / 12 };
  }
  private linkCount = { real: 0, fake: 0 };

  private drawGhost() {
    this.ghost.clear();
    const t = this.hover;
    if (!t) return;
    const erase = this.tool === 'erase' || this.press?.erase;
    this.ghostMat.color.set(!t.ok ? 0xff6b6b : erase ? 0xff9a6b : 0x7be0a0);
    const [x, y, z] = t.cell;
    if (t.shape === 'slope' && (this.tool === 'stair' || this.tool === 'ramp')) {
      const { group } = buildSlope(this.tool, this.facing, this.ghostMat);
      group.position.set(x + 0.5, y + 0.5, z + 0.5);
      this.ghost.add(group);
      return;
    }
    const m = new THREE.Mesh(BOX_GHOST, this.ghostMat);
    m.renderOrder = 9;
    if (t.shape === 'cube') {
      m.position.set(x + 0.5, y + 0.5, z + 0.5);
      m.scale.setScalar(1.04);
    } else if (t.shape === 'top') {
      m.position.set(x + 0.5, y + 1.03, z + 0.5);
      m.scale.set(1, 0.06, 1);
    } else if (t.normal) {
      const n = t.normal;
      m.position.set(x + 0.5 + n.x * 0.53, y + 0.5, z + 0.5 + n.z * 0.53);
      m.scale.set(n.x ? 0.06 : 1, 1, n.z ? 0.06 : 1);
    }
    this.ghost.add(m);
  }

  // ---------- Ratón ----------

  private onDown = (e: PointerEvent) => {
    this.press = { x: e.clientX, y: e.clientY, erase: e.shiftKey || e.button === 2 };
    this.updateHover(e);
  };

  private onMove = (e: PointerEvent) => {
    if (this.press && Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > 6) this.press = null;
    this.updateHover(e);
  };

  private onUp = (e: PointerEvent) => {
    const p = this.press;
    this.press = null;
    if (!p) return;
    const t = this.targetAt(e, p.erase ? 'erase' : this.tool);
    if (t) this.apply(t, p.erase ? 'erase' : this.tool);
    this.updateHover(e);
  };

  private onLeave = () => {
    this.hover = null;
    this.drawGhost();
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.game.setZoom(this.game.zoom * Math.exp(-e.deltaY * 0.0015));
  };

  private onContext = (e: Event) => e.preventDefault();

  private updateHover(e: PointerEvent) {
    this.hover = this.targetAt(e, this.press?.erase || e.shiftKey ? 'erase' : this.tool);
    this.drawGhost();
  }

  /** Qué casilla toca el puntero para una herramienta dada */
  private targetAt(e: PointerEvent, tool: Tool): Target | null {
    const r = this.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.game.camera);
    const hits = this.ray.intersectObjects([...this.lv.pickables, ...this.lv.decorObjects], true)
      .filter(h => visible(h.object) && !(h.object instanceof THREE.Sprite));
    const hit = hits[0];
    const block = hit?.object.userData.block as Block | undefined;
    const mechObj = hit?.object.userData.mech;
    const mech = mechObj ? this.lv.mechs.indexOf(mechObj) : -1;
    const decor = hit?.object.userData.decor as number | undefined;
    const normal = hit?.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : undefined;
    const top = !!normal && normal.y > 0.5;
    const occupied = new Set(this.lv.blocks.map(b => k([b.x, b.y, b.z])));
    const archAt = (c: Vec3) => this.decor.some(d => d.type === 'arch' && same(d.at, c));
    const cellOf = (b: Block): Vec3 => [b.x, b.y, b.z];

    switch (tool) {
      case 'path': case 'base': case 'stair': case 'ramp': case 'glass': case 'rotor': case 'slider': case 'lamp': case 'mirror': case 'arch': {
        let cell: Vec3;
        if (block && normal && decor === undefined) {
          const n = dominant(normal);
          cell = [block.x + n.x, block.y + n.y, block.z + n.z];
        } else {
          const p = this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.layer), new THREE.Vector3());
          if (!p) return null;
          cell = [Math.floor(p.x), this.layer, Math.floor(p.z)];
        }
        const free = !occupied.has(k(cell)) && !archAt(cell);
        return { ok: free, cell, shape: tool === 'stair' || tool === 'ramp' ? 'slope' : 'cube', why: free ? '' : 'Casilla ocupada' };
      }
      case 'erase': case 'select': {
        if (decor !== undefined && tool === 'erase') {
          const d = this.decor[decor];
          return { ok: true, cell: d.at, shape: 'cube', decor };
        }
        if (mech >= 0) {
          const c = this.lv.mechs[mech].center();
          const cell: Vec3 = block ? cellOf(block) : [Math.floor(c.x), Math.floor(c.y), Math.floor(c.z)];
          return { ok: true, cell, shape: tool === 'select' ? 'top' : 'cube', mech, block };
        }
        if (!block) return null;
        return { ok: true, cell: cellOf(block), shape: tool === 'select' ? 'top' : 'cube', block };
      }
      case 'start': case 'goal': case 'button': {
        if (!block || !top) return null;
        const ok = block.walk && (tool !== 'button' || !block.mech);
        return { ok, cell: cellOf(block), shape: 'top', block, why: ok ? '' : 'Tiene que ser un camino' };
      }
      case 'lighthouse': case 'dome': case 'spire': {
        if (!block || !top || block.mech) return null;
        const cell: Vec3 = [block.x, block.y + 1, block.z];
        return { ok: !occupied.has(k(cell)), cell: cellOf(block), shape: 'top', block };
      }
      case 'band':
        if (!block || block.mech) return null;
        return { ok: true, cell: cellOf(block), shape: 'top', block };
      case 'window': {
        if (!block || !normal || block.mech) return null;
        const n = dominant(normal);
        const ok = n.x === 1 || n.z === 1;
        return { ok, cell: cellOf(block), shape: 'face', normal: n, block, why: ok ? '' : 'Solo en las caras +x o +z' };
      }
    }
  }

  // ---------- Acciones ----------

  private apply(t: Target, tool: Tool) {
    if (!t.ok) { if (t.why) this.host.tip(t.why); return; }
    const c = t.cell;
    const column = (from: Vec3) => {
      if (!this.autoColumn) return;
      const occ = new Set(this.lv.blocks.map(b => k([b.x, b.y, b.z])));
      for (let y = from[1] - 1; y >= FLOOR && !occ.has(k([from[0], y, from[2]])); y--) {
        this.draft.blocks.push({ kind: 'base', at: [from[0], y, from[2]] });
      }
    };

    switch (tool) {
      case 'path': case 'base':
        return this.change(() => { this.draft.blocks.push({ kind: tool, at: c }); if (tool === 'path') column(c); });
      case 'stair': case 'ramp':
        return this.change(() => { this.draft.blocks.push({ kind: tool, at: c, up: this.facing }); column(c); });
      case 'glass': // flota: sin columna
        return this.change(() => this.draft.blocks.push({ kind: 'glass', at: c }));
      case 'lamp': {
        const dir = { x: 0, '-z': 1, '-x': 2, z: 3 }[this.facing];
        return this.change(() => this.addMech('lamp', () => this.lamps.push({ at: c, dir })));
      }
      case 'mirror':
        return this.change(() => this.addMech('mirror', () => this.mirrors.push({ at: c, state: 0 })));
      case 'arch':
        return this.change(() => this.decor.push({ type: 'arch', at: c, span: this.facing.endsWith('x') ? 'x' : 'z' }));
      case 'rotor': {
        const [dx, dz] = FACING_VEC[this.facing];
        return this.change(() => {
          this.addMech('rotor', () => this.rotors.push({ pivot: c, tiles: [0, 1, 2].map(i => [dx * i, dz * i] as [number, number]), orient: 0 }));
          column(c);
        });
      }
      case 'slider':
        return this.change(() =>
          this.addMech('slider', () => this.sliders.push({ tiles: [c], axis: this.facing.endsWith('x') ? 'x' : 'z', min: 0, max: 2, pos: 0 })));
      case 'button': {
        if (this.sel?.kind !== 'mech') { this.host.tip('Elige primero la pieza que moverá el botón (herramienta Elegir).'); return; }
        const mech = this.sel.index;
        if (this.buttons.some(b => same(b.at, c))) { this.host.tip('Ya hay un botón ahí.'); return; }
        return this.change(() => {
          this.buttons.push({ at: c, mech, state: this.defaultButtonState(mech) });
          this.sel = { kind: 'button', index: this.buttons.length - 1 };
        });
      }
      case 'start': return this.change(() => (this.draft.start = c));
      case 'goal': return this.change(() => (this.draft.goal = c));
      case 'lighthouse': case 'dome': case 'spire':
        return this.change(() => this.decor.push({ type: tool, at: [c[0], c[1] + 1, c[2]] }));
      case 'band':
        if (this.decor.some(d => d.type === 'band' && same(d.at, c))) return;
        return this.change(() => this.decor.push({ type: 'band', at: c }));
      case 'window': {
        const face = t.normal!.x === 1 ? 'x' : 'z';
        const i = this.decor.findIndex(d => d.type === 'window' && same(d.at, c) && d.face === face);
        // Clic sobre una ventana que ya existe: la enciende o la apaga
        return this.change(() => {
          const d = this.decor[i];
          if (d?.type === 'window') d.lit = !d.lit;
          else this.decor.push({ type: 'window', at: c, face, lit: true });
        });
      }
      case 'select':
        if (t.mech !== undefined && t.mech >= 0) this.sel = { kind: 'mech', index: t.mech };
        else {
          const b = this.buttons.findIndex(bt => same(bt.at, c));
          this.sel = b >= 0 ? { kind: 'button', index: b } : null;
        }
        this.renderPanel();
        return;
      case 'erase': return this.erase(t);
    }
  }

  private erase(t: Target) {
    if (t.decor !== undefined) return this.change(() => this.decor.splice(t.decor!, 1));
    if (t.mech !== undefined && t.mech >= 0) return this.change(() => this.removeMech(t.mech!));
    const c = t.cell;
    const i = this.draft.blocks.findIndex(b => same(b.at, c));
    if (i < 0) return;
    this.change(() => {
      const [removed] = this.draft.blocks.splice(i, 1);
      // Adornos y botones de esa casilla
      this.draft.decor = this.decor.filter(d =>
        !same(d.at, c) && !((d.type === 'dome' || d.type === 'spire' || d.type === 'lighthouse') && same(d.at, [c[0], c[1] + 1, c[2]])));
      this.draft.buttons = this.buttons.filter(b => !same(b.at, c));
      // La columna automática se va con su camino
      if (this.autoColumn && removed.kind !== 'base') {
        for (let y = c[1] - 1; y >= FLOOR; y--) {
          const j = this.draft.blocks.findIndex(b => b.kind === 'base' && same(b.at, [c[0], y, c[2]]));
          if (j < 0) break;
          this.draft.blocks.splice(j, 1);
        }
      }
    });
  }

  private removeMech(mi: number) {
    const m = this.mechDef(mi);
    const list = { rotor: this.rotors, slider: this.sliders, lamp: this.lamps, mirror: this.mirrors }[m.kind] as unknown[];
    list.splice(m.n - 1, 1);
    this.draft.buttons = this.buttons.filter(b => b.mech !== mi).map(b => (b.mech > mi ? { ...b, mech: b.mech - 1 } : b));
    this.sel = null;
  }

  private mechDef(mi: number):
    | { kind: 'rotor'; def: RotorDef; n: number }
    | { kind: 'slider'; def: SliderDef; n: number }
    | { kind: 'lamp'; def: LampDef; n: number }
    | { kind: 'mirror'; def: MirrorDef; n: number } {
    const R = this.rotors.length, S = R + this.sliders.length, L = S + this.lamps.length;
    if (mi < R) return { kind: 'rotor', def: this.rotors[mi], n: mi + 1 };
    if (mi < S) return { kind: 'slider', def: this.sliders[mi - R], n: mi - R + 1 };
    if (mi < L) return { kind: 'lamp', def: this.lamps[mi - S], n: mi - S + 1 };
    return { kind: 'mirror', def: this.mirrors[mi - L], n: mi - L + 1 };
  }

  /** Estados posibles de una pieza (para los botones) */
  private mechStates(mi: number) {
    const m = this.mechDef(mi);
    if (m.kind === 'rotor' || m.kind === 'lamp') return [0, 1, 2, 3];
    if (m.kind === 'mirror') return [0, 1];
    return range(m.def.min, m.def.max);
  }

  /** Estado al que un botón nuevo lleva la pieza: el siguiente al inicial */
  private defaultButtonState(mi: number) {
    const m = this.mechDef(mi);
    if (m.kind === 'rotor') return (m.def.orient + 1) % 4;
    if (m.kind === 'lamp') return (m.def.dir + 1) % 4;
    if (m.kind === 'mirror') return 1 - m.def.state;
    return m.def.pos === m.def.max ? m.def.min : m.def.max;
  }

  /** Probar el nivel, si se puede empezar */
  tryPlay() {
    const lv = this.lv;
    const states = lv.mechs.map(m => m.state);
    lv.applyState(states, this.draft.view ?? 0);
    const ok = !!lv.graph.get(...this.draft.start);
    lv.applyState(states, this.view);
    if (!ok) { this.host.tip('El inicio tiene que estar sobre un camino libre (herramienta Inicio).'); return; }
    this.host.play(this.level);
  }

  setTool(t: Tool) {
    this.tool = t;
    this.renderPanel();
    this.drawGhost();
    this.save();
  }

  rotateFacing() {
    this.facing = FACINGS[(FACINGS.indexOf(this.facing) + 1) % 4];
    this.renderPanel();
    this.drawGhost();
    this.save();
  }

  turnView(dir: 1 | -1) {
    this.view = (this.view + (dir === 1 ? 1 : 3)) % 4;
    this.game.setView(this.view);
    this.drawLinks();
    this.renderPanel();
    this.save();
  }

  setLayer(y: number) {
    this.layer = Math.max(FLOOR, Math.min(12, y));
    this.placeGrid();
    this.renderPanel();
    this.save();
  }

  // ---------- Análisis ----------

  private analyze() {
    if (!this.active) return;
    const lv = this.lv;
    const before = { states: lv.mechs.map(m => m.state), view: lv.view };
    const start = { states: before.states.slice(), view: this.draft.view ?? 0, hero: this.draft.start };
    lv.applyState(start.states, start.view);
    const problems: string[] = [];
    if (!lv.graph.get(...this.draft.start)) problems.push('El inicio no está sobre un camino libre.');
    if (!this.draft.decor?.some(d => d.type === 'lighthouse')) problems.push('Falta el faro (adorno).');
    let html = '';
    if (!problems.length || lv.graph.get(...this.draft.start)) {
      const trivial = walkOnly(lv, start);
      const stats = { explored: 0, exhausted: false };
      const t0 = performance.now();
      const sol = solve(lv, start, 30000, stats);
      const ms = Math.round(performance.now() - t0);
      if (!sol) {
        this.status(stats.exhausted ? `Sin solución en ${stats.explored} estados (búsqueda cortada)` : 'Sin solución', 'bad');
      } else if (trivial) {
        this.status('Se gana sin hacer nada: falta un obstáculo', 'warn');
      } else {
        this.status(`Se resuelve en ${sol.actions.length - 1} ${sol.actions.length === 2 ? 'acción' : 'acciones'}`, 'good');
      }
      if (sol) html = `<ol>${sol.actions.map(a => `<li>${esc(describeAction(a))}</li>`).join('')}</ol>`;
      html += `<p class="ed-dim">${stats.explored} estados · ${ms} ms</p>`;
    } else {
      this.status('No se puede analizar', 'bad');
    }
    lv.applyState(before.states, before.view);
    const warn = problems.map(p => `<p class="ed-warn">${esc(p)}</p>`).join('');
    this.q('#ed-steps').innerHTML = warn + html;
  }

  private status(text: string, kind: 'good' | 'warn' | 'bad' | 'busy') {
    const el = this.q('#ed-status');
    el.textContent = text;
    el.className = `ed-status ${kind}`;
  }

  // ---------- Guardar ----------

  private async saveFile() {
    const name = (this.q<HTMLInputElement>('#ed-name').value || '').trim();
    if (!validName(name) || name === 'index' || name === 'helpers') { this.host.tip('Nombre no válido: letras y números, empezando por letra (p. ej. level6).'); return; }
    this.name = name;
    this.save();
    const url = `/__faro/levels?name=${encodeURIComponent(name)}`;
    try {
      const { exists } = await (await fetch(url)).json();
      if (exists && this.overwrite !== name) {
        this.overwrite = name;
        this.q('#ed-save').textContent = `¿Sobrescribir ${name}.ts?`;
        return;
      }
      const res = await fetch(url, { method: 'POST', body: JSON.stringify({ code: levelToCode(this.draft, name) }) });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error);
      this.overwrite = '';
      // Vite recargará la página: el aviso se muestra al volver
      sessionStorage.setItem('faro.flash', `Guardado en src/levels/${name}.ts${out.added ? ' y añadido a la lista de niveles' : ''}.`);
      this.host.tip(sessionStorage.getItem('faro.flash')!);
      this.renderPanel();
    } catch (e) {
      this.host.tip(`No se pudo guardar (${(e as Error).message}). Usa «Copiar código».`);
    }
  }

  private async copyCode() {
    const code = levelToCode(this.draft, validName(this.name) ? this.name : 'levelNuevo');
    try {
      await navigator.clipboard.writeText(code);
      this.host.tip('Código copiado. Pégalo en src/levels/ y añádelo a LEVELS.');
    } catch {
      console.log(code);
      this.host.tip('No se pudo copiar: el código está en la consola del navegador.');
    }
  }

  // ---------- Teclado ----------

  /** Devuelve true si la tecla era del editor */
  handleKey(e: KeyboardEvent): boolean {
    const typing = (e.target as HTMLElement).matches?.('input, select, textarea');
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { if (!typing) { e.preventDefault(); if (e.shiftKey) this.redo(); else this.undo(); } return !typing; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); this.redo(); return true; }
    if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); void this.saveFile(); return true; }
    if (typing || mod) return false;
    const key = e.key.toUpperCase();
    const tool = TOOLS.find(t => t.key === key);
    if (tool) { this.setTool(tool.id); return true; }
    switch (e.key) {
      case 'r': case 'R': this.rotateFacing(); return true;
      case 'q': case 'Q': this.turnView(-1); return true;
      case 'e': case 'E': this.turnView(1); return true;
      case '[': case 'PageDown': this.setLayer(this.layer - 1); return true;
      case ']': case 'PageUp': this.setLayer(this.layer + 1); return true;
      case 'p': case 'P': this.tryPlay(); return true;
      case 'Escape': if (this.sel) { this.sel = null; this.renderPanel(); return true; } return false;
      case 'Delete': case 'Backspace':
        if (this.sel?.kind === 'mech') { const i = this.sel.index; this.change(() => this.removeMech(i)); return true; }
        if (this.sel?.kind === 'button') { const i = this.sel.index; this.change(() => { this.buttons.splice(i, 1); this.sel = null; }); return true; }
        return false;
    }
    return false;
  }

  // ---------- Interfaz ----------

  private q<T extends HTMLElement = HTMLElement>(sel: string) { return this.root.querySelector(sel) as T; }

  private buildUI(): HTMLElement {
    const el = document.createElement('section');
    el.id = 'editor';
    el.className = 'screen editor';
    el.hidden = true;
    const groups = [...new Set(TOOLS.map(t => t.group))];
    el.innerHTML = `
      <header class="ed-top ed-panel">
        <input id="ed-title" class="ed-title" aria-label="Título del nivel" maxlength="40">
        <button data-act="new">Nuevo</button>
        <select id="ed-open" aria-label="Abrir un nivel"><option value="">Abrir…</option>${LEVELS.map((l, i) => `<option value="${i}">${i + 1}. ${esc(l.title)}</option>`).join('')}</select>
        <span class="ed-sep"></span>
        <button data-act="undo" title="Deshacer (Ctrl+Z)">↶</button>
        <button data-act="redo" title="Rehacer (Ctrl+Mayús+Z)">↷</button>
        <button data-act="fit" title="Encuadrar el nivel">Encuadrar</button>
        <span class="ed-sep"></span>
        <button data-act="play" class="ed-primary" title="Probar (P)">▶ Probar</button>
        <input id="ed-name" class="ed-name" aria-label="Nombre del fichero" spellcheck="false">
        <button data-act="save" id="ed-save" title="Guardar en src/levels (Ctrl+S)">Guardar</button>
        <button data-act="copy" title="Copiar el código del nivel">Copiar código</button>
        <span class="ed-sep"></span>
        <button data-act="exit">Salir</button>
      </header>
      <nav class="ed-tools ed-panel" aria-label="Herramientas">
        ${groups.map(g => `<p>${g}</p>${TOOLS.filter(t => t.group === g).map(t =>
          `<button data-tool="${t.id}" title="${esc(t.help)}"><span>${t.label}</span><kbd>${t.key}</kbd></button>`).join('')}`).join('')}
      </nav>
      <aside class="ed-side">
        <div class="ed-panel"><h3>Análisis</h3><p id="ed-status" class="ed-status"></p><div id="ed-steps"></div></div>
        <div class="ed-panel" id="ed-props"></div>
        <div class="ed-panel" id="ed-level"></div>
      </aside>
      <footer class="ed-bar ed-panel">
        <span>Vista <button data-act="view-l" title="Q">◀</button> <b id="ed-view"></b> <button data-act="view-r" title="E">▶</button></span>
        <span>Rejilla <button data-act="layer-d" title="[">−</button> <b id="ed-layer"></b> <button data-act="layer-u" title="]">+</button></span>
        <span>Orientación <button data-act="facing" title="R" id="ed-facing"></button></span>
        <span id="ed-links" class="ed-dim"></span>
        <span class="ed-dim">Mayús+clic borra · rueda: zoom</span>
      </footer>`;

    el.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if (b.dataset.tool) return this.setTool(b.dataset.tool as Tool);
      switch (b.dataset.act) {
        case 'new': return this.load(blank(), `level${LEVELS.length + 1}`);
        case 'undo': return this.undo();
        case 'redo': return this.redo();
        case 'fit': this.game.refocus(this.view); this.game.setZoom(1); return;
        case 'play': return this.tryPlay();
        case 'save': return void this.saveFile();
        case 'copy': return void this.copyCode();
        case 'exit': return this.host.exit();
        case 'view-l': return this.turnView(-1);
        case 'view-r': return this.turnView(1);
        case 'layer-d': return this.setLayer(this.layer - 1);
        case 'layer-u': return this.setLayer(this.layer + 1);
        case 'facing': return this.rotateFacing();
        case 'use-view': return this.change(() => (this.draft.view = this.view || undefined));
        case 'del-sel':
          if (this.sel?.kind === 'mech') { const i = this.sel.index; this.change(() => this.removeMech(i)); }
          else if (this.sel?.kind === 'button') { const i = this.sel.index; this.change(() => { this.buttons.splice(i, 1); this.sel = null; }); }
          return;
      }
    });
    el.addEventListener('change', e => this.onField(e.target as HTMLInputElement));
    // Las teclas dentro de los campos no deben mover nada del juego
    el.addEventListener('keydown', e => { if ((e.target as HTMLElement).matches('input, select')) e.stopPropagation(); });
    return el;
  }

  private onField(f: HTMLInputElement) {
    const v = f.type === 'checkbox' ? f.checked : f.value;
    switch (f.id) {
      case 'ed-title': return this.change(() => (this.draft.title = String(v).trim() || 'Sin título'));
      case 'ed-name': this.name = String(v).trim(); this.overwrite = ''; this.q('#ed-save').textContent = 'Guardar'; this.save(); return;
      case 'ed-open': {
        if (v === '') return;
        const i = Number(v);
        f.value = '';
        return this.load(LEVELS[i], `level${i + 1}`);
      }
      case 'ed-sky': return this.change(() => (this.draft.sky = SKIES[Number(v)].sky));
      case 'ed-rotate': return this.change(() => (this.draft.rotateView = v ? true : undefined));
      case 'ed-autocol': this.autoColumn = !!v; this.save(); return;
      case 'ed-showlinks': this.showLinks = !!v; this.drawLinks(); this.save(); return;
    }
    // Propiedades de la pieza o el botón elegidos
    const sel = this.sel;
    if (!sel) return;
    if (sel.kind === 'button') {
      const b = this.buttons[sel.index];
      if (f.name === 'mech') return this.change(() => { b.mech = Number(v); b.state = this.defaultButtonState(b.mech); });
      if (f.name === 'state') return this.change(() => (b.state = Number(v)));
      return;
    }
    const m = this.mechDef(sel.index);
    if (f.name === 'locked') return this.change(() => (m.def.locked = v ? true : undefined));
    if (m.kind === 'lamp') {
      if (f.name === 'dir') return this.change(() => (m.def.dir = Number(v)));
      return;
    }
    if (m.kind === 'mirror') {
      if (f.name === 'mstate') return this.change(() => (m.def.state = Number(v)));
      return;
    }
    if (m.kind === 'rotor') {
      const r = m.def;
      if (f.name === 'orient') return this.change(() => (r.orient = Number(v)));
      if (f.name === 'tiles') {
        const tiles = parseTiles(String(v), 2) as [number, number][] | null;
        if (!tiles) { this.host.tip('Formato: x,z separados por espacios, p. ej. «0,0 1,0 2,0».'); this.renderPanel(); return; }
        return this.change(() => (r.tiles = tiles));
      }
    } else {
      const s = m.def;
      const num = (x: string) => Math.round(Number(x));
      if (f.name === 'axis') return this.change(() => (s.axis = v as 'x' | 'y' | 'z'));
      if (f.name === 'min') return this.change(() => { s.min = Math.min(num(String(v)), s.max); s.pos = Math.max(s.pos, s.min); });
      if (f.name === 'max') return this.change(() => { s.max = Math.max(num(String(v)), s.min); s.pos = Math.min(s.pos, s.max); });
      if (f.name === 'pos') return this.change(() => (s.pos = Math.min(s.max, Math.max(s.min, num(String(v))))));
      if (f.name === 'tiles') {
        const tiles = parseTiles(String(v), 3) as Vec3[] | null;
        if (!tiles) { this.host.tip('Formato: x,y,z separados por espacios, p. ej. «3,0,0 4,0,0».'); this.renderPanel(); return; }
        return this.change(() => (s.tiles = tiles));
      }
    }
  }

  private renderPanel() {
    if (!this.active) return;
    const d = this.draft;
    const title = this.q<HTMLInputElement>('#ed-title');
    if (document.activeElement !== title) title.value = d.title;
    const name = this.q<HTMLInputElement>('#ed-name');
    if (document.activeElement !== name) name.value = this.name;
    if (!this.overwrite) this.q('#ed-save').textContent = 'Guardar';
    for (const b of this.root.querySelectorAll<HTMLElement>('[data-tool]')) b.classList.toggle('on', b.dataset.tool === this.tool);
    this.q('#ed-view').textContent = String(this.view);
    this.q('#ed-layer').textContent = String(this.layer);
    this.q('#ed-facing').textContent = FACING_LABEL[this.facing];
    this.q('#ed-links').textContent = this.showLinks ? `${this.linkCount.real} uniones · ${this.linkCount.fake} ilusiones` : '';

    // Propiedades: lo elegido, o la ayuda de la herramienta
    const props = this.q('#ed-props');
    const sel = this.sel;
    const mechNames = [
      ...this.rotors.map((_, i) => `Rueda ${i + 1}`), ...this.sliders.map((_, i) => `Deslizador ${i + 1}`),
      ...this.lamps.map((_, i) => `Foco ${i + 1}`), ...this.mirrors.map((_, i) => `Espejo ${i + 1}`),
    ];
    if (sel?.kind === 'mech') {
      const m = this.mechDef(sel.index);
      const lock = `<label class="ed-check"><input type="checkbox" name="locked" ${m.def.locked ? 'checked' : ''}> Solo la mueven botones</label>`;
      if (m.kind === 'lamp') {
        const DIR = ['+x', '−z', '−x', '+z'];
        props.innerHTML = `<h3>Foco ${m.n}</h3>
          <p class="ed-dim">En (${m.def.at.join(', ')}). El haz va en horizontal a esa altura.</p>
          <label>Apunta hacia <select name="dir">${DIR.map((d, i) => `<option value="${i}" ${i === m.def.dir ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
          ${lock}<button data-act="del-sel" class="ed-danger">Eliminar foco</button>`;
      } else if (m.kind === 'mirror') {
        props.innerHTML = `<h3>Espejo ${m.n}</h3>
          <p class="ed-dim">En (${m.def.at.join(', ')})</p>
          <label>Posición <select name="mstate"><option value="0" ${m.def.state === 0 ? 'selected' : ''}>0: +x ↔ +z</option><option value="1" ${m.def.state === 1 ? 'selected' : ''}>1: +x ↔ −z</option></select></label>
          ${lock}<button data-act="del-sel" class="ed-danger">Eliminar espejo</button>`;
      } else if (m.kind === 'rotor') {
        const r = m.def;
        props.innerHTML = `<h3>Rueda ${m.n}</h3>
          <p class="ed-dim">Eje en (${r.pivot.join(', ')})</p>
          <label>Orientación inicial <select name="orient">${[0, 1, 2, 3].map(o => `<option ${o === r.orient ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
          <label>Casillas (x,z respecto al eje) <input name="tiles" value="${r.tiles.map(t => t.join(',')).join(' ')}" spellcheck="false"></label>
          ${lock}<button data-act="del-sel" class="ed-danger">Eliminar rueda</button>`;
      } else {
        const s = m.def;
        props.innerHTML = `<h3>Deslizador ${m.n}</h3>
          <label>Eje <select name="axis">${(['x', 'y', 'z'] as const).map(a => `<option value="${a}" ${a === s.axis ? 'selected' : ''}>${a === 'y' ? 'y (ascensor)' : a}</option>`).join('')}</select></label>
          <div class="ed-row"><label>Mín <input type="number" name="min" value="${s.min}"></label>
          <label>Máx <input type="number" name="max" value="${s.max}"></label>
          <label>Inicio <input type="number" name="pos" value="${s.pos}"></label></div>
          <label>Casillas (x,y,z en el estado 0) <input name="tiles" value="${s.tiles.map(t => t.join(',')).join(' ')}" spellcheck="false"></label>
          ${lock}<button data-act="del-sel" class="ed-danger">Eliminar deslizador</button>`;
      }
      props.insertAdjacentHTML('beforeend', '<p class="ed-dim">Con la herramienta Botón, clic en un camino para que esta pieza se mueva al pisarlo.</p>');
    } else if (sel?.kind === 'button') {
      const b = this.buttons[sel.index];
      const states = this.mechStates(b.mech);
      props.innerHTML = `<h3>Botón en (${b.at.join(', ')})</h3>
        <label>Mueve <select name="mech">${mechNames.map((n, i) => `<option value="${i}" ${i === b.mech ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Al estado <select name="state">${states.map(s => `<option ${s === b.state ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <button data-act="del-sel" class="ed-danger">Eliminar botón</button>`;
    } else {
      const t = TOOLS.find(x => x.id === this.tool)!;
      props.innerHTML = `<h3>${t.label}</h3><p class="ed-dim">${esc(t.help)}</p>`;
    }

    const skyIndex = Math.max(0, SKIES.findIndex(s => JSON.stringify(s.sky) === JSON.stringify(d.sky)));
    this.q('#ed-level').innerHTML = `<h3>Nivel</h3>
      <label>Cielo <select id="ed-sky">${SKIES.map((s, i) => `<option value="${i}" ${i === skyIndex ? 'selected' : ''}>${s.name}</option>`).join('')}</select></label>
      <label class="ed-check"><input type="checkbox" id="ed-rotate" ${d.rotateView ? 'checked' : ''}> El jugador puede girar la vista</label>
      <p class="ed-dim">Vista inicial: ${d.view ?? 0} <button data-act="use-view" ${(d.view ?? 0) === this.view ? 'disabled' : ''}>Usar la actual (${this.view})</button></p>
      <label class="ed-check"><input type="checkbox" id="ed-autocol" ${this.autoColumn ? 'checked' : ''}> Columna automática bajo caminos</label>
      <label class="ed-check"><input type="checkbox" id="ed-showlinks" ${this.showLinks ? 'checked' : ''}> Mostrar conexiones</label>`;
  }
}

const BOX_GHOST = new THREE.BoxGeometry(1, 1, 1);

/** Eje dominante de una normal, como vector unitario entero */
function dominant(n: THREE.Vector3) {
  const a = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
  const i = a.indexOf(Math.max(...a));
  const v = new THREE.Vector3();
  v.setComponent(i, Math.sign(n.getComponent(i)));
  return v;
}

function visible(o: THREE.Object3D | null): boolean {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}

function parseTiles(text: string, dims: 2 | 3): number[][] | null {
  const parts = text.trim().split(/[\s;]+/).filter(Boolean);
  if (!parts.length) return null;
  const out = parts.map(p => p.split(',').map(Number));
  return out.every(t => t.length === dims && t.every(Number.isInteger)) ? out : null;
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

function esc(s: string) {
  return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

