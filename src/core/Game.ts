import * as THREE from 'three';
import { Hero } from '../actors/Hero';
import { IsoCamera } from '../camera/IsoCamera';
import { LEVELS } from '../levels';
import type { LevelDef, SaveState, SoundEvent, Vec3 } from '../types';
import type { Block } from '../world/Block';
import { QUARTER, viewYaw } from '../world/grid';
import { Effects } from '../world/Effects';
import { Environment } from '../world/Environment';
import { Level } from '../world/Level';
import { ENV, applySky, decal, glowSprite } from '../world/materials';

const FOG = { high: -0.3, low: -3.8 };
/** Secuencia de encender el faro (segundos desde que llega a la meta) */
const ORB_START = 0.8, IGNITE = 2.0, ZOOM_BACK = 3.4;
const smooth01 = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };

/** Escena que se pinta en lugar del nivel (la cinemática de la historia) */
export interface Cinema {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(dt: number, t: number): void;
}
import { Mechanism, type ScreenPoint } from '../world/Mechanism';
import type { PathNode } from '../world/PathGraph';
import { Slider } from '../world/Slider';
import { Input, type Hit } from './Input';
import { type Action, solve } from './solver';
import { Lamp, Mirror } from '../world/Light';

export interface GameEvents {
  onWin(): void;
  onTip(text: string): void;
  /** El estado guardable ha cambiado */
  onChange(): void;
  /** Ha recogido la chispa de luz del nivel */
  onSpark?(): void;
  /** La chispa de este nivel ya se recogió en otra partida */
  isSparkTaken?(index: number): boolean;
  /** Algo que debe sonar; value es la velocidad de movimiento en 'turn' */
  onSound?(e: SoundEvent, value?: number): void;
}

/** Animación de una pieza hacia su posición de encaje */
interface Move { mech: Mechanism; from: number; to: number; t: number; dur: number }

/** Lo necesario para deshacer un paso */
interface Undo { states: number[]; view: number; hero: Vec3 }

export class Game {
  readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  private scene = new THREE.Scene();
  private iso = new IsoCamera();
  private hero = new Hero();
  private env = new Environment();
  private fx = new Effects();
  private followPt = new THREE.Vector3();
  private marker: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private clock = new THREE.Clock();
  private level!: Level;
  private def!: LevelDef;
  /** Índice en LEVELS, o -1 para un nivel suelto (el borrador del editor) */
  private levelIndex = 0;
  /** Modo editor: el juego no responde a toques ni teclas */
  private editing = false;
  /** Altura de la niebla: sube al empezar cada nivel y se retira al encender el faro */
  private fog = { high: FOG.high, low: FOG.low, toHigh: FOG.high, toLow: FOG.low };
  private won = false;
  private move: Move | null = null;
  private drag: { mech: Mechanism; last: ScreenPoint } | null = null;
  private events: GameEvents;
  private animate: boolean;
  private paused = false;
  /** Segundos desde que llegó a la meta (secuencia de encender el faro) */
  private winT = -1;
  private lightOrb = glowSprite(0xffe6a8, 1.1, 0);
  private orbFrom = new THREE.Vector3();
  private orbTo = new THREE.Vector3();
  /** Cinemática en curso: se pinta su escena en lugar del nivel */
  private cinema: Cinema | null = null;
  private envBackup = new Map<string, unknown>();
  private zoomTarget = 1;
  /** Segundos que le quedan a la intro (el faro encendido al pulsar Jugar) */
  private intro = 0;
  private introDone: (() => void) | null = null;
  /** Vista a la que se está girando la cámara (se aplica al grafo al terminar) */
  private pendingView: number | null = null;
  private undoStack: Undo[] = [];
  /** Estado de la pieza antes de moverla (para devolverla si no cabe) */
  private moveFrom: number | null = null;
  /** Arrastre sobre el cielo para girar la vista */
  private viewDrag: { x: number; yaw: number } | null = null;
  private wheelAccum = 0;
  private wheelIdle = 0;
  /** Ya giró en este gesto de rueda (la inercia del trackpad no encadena giros) */
  private wheelSpent = false;
  private hinted: Mechanism | null = null;

  constructor(container: HTMLElement, events: GameEvents, opts: { reduceMotion?: boolean } = {}) {
    this.events = events;
    this.animate = !opts.reduceMotion;

    // En móviles, algo menos de resolución: mucho más fluido y apenas se nota
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.75 : 2));
    container.prepend(this.renderer.domElement);

    // Sin luces: los materiales "facet" pintan cada cara con su tono (ver materials.ts)
    this.scene.add(this.env.root);

    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.32, 32),
      decal(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })),
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.scene.add(this.marker, this.hero.mesh, this.fx.root, this.lightOrb);
    // Modelo de Blender: llega en segundo plano y sustituye a la figura por código
    void Hero.loadModel(`${import.meta.env.BASE_URL}models/farolera.glb`).then(ok => ok && this.hero.refreshFigure());

    this.hero.onArrive = n => {
      this.takeSpark(n);
      this.lightBeacon(n);
      if (n !== this.level.goalNode) return;
      if (this.level.beaconsLeft) {
        const k = this.level.beaconsLeft;
        this.events.onTip(k === 1 ? 'El faro sigue a oscuras: falta un brasero por encender.' : `El faro sigue a oscuras: faltan ${k} braseros por encender.`);
        return;
      }
      this.win();
    };
    this.hero.onBlocked = () => {
      this.sound('blocked');
      this.events.onTip('Ese camino aún no está conectado. Prueba a mover alguna pieza o a girar la vista.');
    };
    this.hero.onIllusion = (_from, to) => {
      if (!this.animate) return;
      this.fx.sparkle(to, 7);
      this.sound('illusion');
    };
    this.hero.onStep = n => {
      this.sound('step');
      this.takeSpark(n);
      this.lightBeacon(n);
      this.pressButton(n);
    };

    new Input(this.renderer.domElement, () => this.iso.camera, () => this.level.pickables, {
      canDrag: hit => this.canMove() && (!!freeMech(hit) || this.canRotateView),
      onDragStart: (hit, p) => {
        const mech = freeMech(hit);
        if (!mech) { this.viewDrag = { x: p.x, yaw: this.iso.currentYaw }; this.clearHint(); return; }
        this.pushUndo();
        this.drag = { mech, last: p };
        this.beginMove(mech);
      },
      onDrag: p => {
        if (this.viewDrag) { this.dragView(p.x); return; }
        const d = this.drag;
        if (!d) return;
        const delta = d.mech.dragDelta(d.last, p, this.toScreen);
        d.mech.setValue(d.mech.value + delta);
        d.last = p;
        this.sound('turn', delta * (d.mech instanceof Slider ? 0.8 : 1));
      },
      onDragEnd: () => {
        if (this.viewDrag) { this.endViewDrag(); return; }
        const d = this.drag;
        this.drag = null;
        if (d) this.moveTo(d.mech, d.mech.snapValue());
      },
      onTap: hit => this.tap(hit),
      cursor: hit => (this.editing ? 'crosshair' : freeMech(hit) && this.canMove() ? 'grab' : this.topNodeOf(hit) ? 'pointer' :
        this.canRotateView && this.canMove() ? 'grab' : 'default'),
      onWheel: d => this.wheel(d),
    });

    const resize = () => {
      this.renderer.setSize(container.clientWidth, container.clientHeight, false);
      this.renderer.getDrawingBufferSize(ENV.uRes.value);
      ENV.uPx.value = this.renderer.getPixelRatio();
      this.iso.resize(container.clientWidth, container.clientHeight);
    };
    new ResizeObserver(resize).observe(container);
    resize();
  }

  // ---------- Partida ----------

  get currentLevel() { return this.levelIndex; }
  get levelCount() { return LEVELS.length; }
  /** ¿Este nivel deja girar la cámara? */
  get canRotateView() { return !!this.level?.def.rotateView; }
  get canUndo() { return this.undoStack.length > 0; }

  // Acceso para el editor
  get camera() { return this.iso.camera; }
  get world() { return this.scene; }
  get currentLevelObject() { return this.level; }
  get currentDef() { return this.def; }

  load(index: number, state: Partial<SaveState> = {}) {
    this.levelIndex = Math.min(Math.max(0, index), LEVELS.length - 1);
    this.setup(LEVELS[this.levelIndex], state, false);
  }

  /** Carga un nivel que no está en la lista (el del editor). keepCamera: no reencuadra. */
  loadDef(def: LevelDef, state: Partial<SaveState> = {}, opts: { keepCamera?: boolean } = {}) {
    this.levelIndex = -1;
    this.setup(def, state, !!opts.keepCamera);
  }

  private setup(def: LevelDef, state: Partial<SaveState>, keepCamera: boolean) {
    this.level?.dispose();
    this.def = def;
    this.level = new Level(def);
    this.scene.add(this.level.root);
    applySky(def.sky);

    const states = this.level.mechs.map((m, i) => state.states?.[i] ?? m.state);
    const view = def.rotateView || this.editing ? (state.view ?? this.level.view) : this.level.view;
    this.level.applyState(states, view);
    this.level.setBeaconMask(state.won ? ~0 : state.beacons ?? 0);

    this.move = null;
    this.drag = null;
    this.pendingView = null;
    this.undoStack = [];
    this.hinted = null;
    this.hero.stop();
    this.scene.attach(this.hero.mesh);
    // En el editor puede que el inicio aún no sea caminable: entonces no hay personaje
    const startNode = (state.hero && this.level.graph.get(...state.hero)) || this.level.graph.get(...def.start);
    this.hero.mesh.visible = !!startNode;
    if (startNode) this.hero.place(startNode);
    this.marker.material.opacity = 0;
    this.won = !!state.won;
    this.setSparkTaken(this.levelIndex >= 0 && !!this.events.isSparkTaken?.(this.levelIndex));
    this.resetIgnite();
    this.viewDrag = null;
    this.fx.clear();
    this.iso.setFollow(this.editing ? null : this.followPt);
    // La isla aparece entre la niebla (ya resuelto, la niebla queda baja)
    const done = !!state.won;
    this.fog.toHigh = done ? FOG.high - 1.4 : FOG.high;
    this.fog.toLow = done ? FOG.low - 2.5 : FOG.low;
    if (this.animate && !this.editing && !keepCamera) { this.fog.high = 1.8; this.fog.low = -0.6; }
    else { this.fog.high = this.fog.toHigh; this.fog.low = this.fog.toLow; }

    if (!keepCamera) this.refocus(view);
    if (this.won) this.events.onWin();
    this.events.onChange();
  }

  /** Encuadra la cámara en el nivel y recoloca el decorado (sin argumento, en la vista actual) */
  refocus(view = this.level.view) {
    const pts = this.level.fitPoints();
    if (pts.length < 2) pts.push(new THREE.Vector3(-3, -1, -3), new THREE.Vector3(4, 3, 4));
    const box = new THREE.Box3().setFromPoints(pts);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    this.iso.setYaw(viewYaw(view), true);
    this.iso.setFocus(pts);
    ENV.uFocus.value.copy(center);
    this.env.setFocus(center, Math.max(size.x, size.z) / 2, this.level.blocks);
  }

  reset() {
    if (this.levelIndex >= 0) this.load(this.levelIndex);
    else this.loadDef(this.def);
  }

  /** Activa o quita el modo editor */
  setEditing(on: boolean) {
    this.editing = on;
    this.hero.stop();
    this.move = null;
    this.drag = null;
    this.pendingView = null;
    this.clearHint();
    this.won = false;
    this.resetIgnite();
    this.zoomTarget = 1;
  }

  /** Editor: cambia la vista sin pasar por las reglas del nivel */
  setView(v: number, animate = true) {
    this.level.applyState(this.level.mechs.map(m => m.state), v);
    this.iso.setYaw(this.nearestYaw(v), !animate || !this.animate);
  }

  /** Editor: acercar o alejar la cámara */
  setZoom(z: number) {
    this.zoomTarget = Math.min(3, Math.max(0.3, z));
  }

  get zoom() { return this.zoomTarget; }

  snapshot(): SaveState {
    const n = this.hero.node;
    return {
      level: this.levelIndex, states: this.level.mechs.map(m => m.state), view: this.level.view,
      hero: [n.x, n.y, n.z], won: this.won, beacons: this.level.beaconMask,
    };
  }

  start() {
    this.renderer.setAnimationLoop(() => {
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const t = this.clock.elapsedTime;
      if (this.cinema) {
        const c = this.cinema, el = this.renderer.domElement;
        c.camera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
        c.camera.updateProjectionMatrix();
        c.update(dt, t);
        this.renderer.render(c.scene, c.camera);
        return;
      }
      if (!this.paused) {
        this.updateMove(dt);
        this.hero.update(dt, t, this.animate);
      }
      this.updateIgnite(dt);
      this.updateZoom(dt);
      this.updateIntro(dt);
      if (this.hero.mesh.visible) this.hero.mesh.getWorldPosition(this.followPt);
      this.fx.update(dt);
      const f = this.fog, k = Math.min(1, dt * 1.1);
      f.high += (f.toHigh - f.high) * k;
      f.low += (f.toLow - f.low) * k;
      ENV.uFogHigh.value = f.high;
      ENV.uFogLow.value = f.low;
      this.iso.update(dt, this.animate);
      this.env.setYaw(this.iso.currentYaw); // lo lejano acompaña a la cámara en todo momento
      this.updateView();
      this.wheelIdle += dt;
      this.iso.camera.getWorldDirection(ENV.uView.value).negate();
      ENV.uTime.value = this.animate ? t : 0;
      this.env.update(this.animate ? t : 0);
      this.level.update(dt, t, this.animate, this.canMove(), this.lit || this.intro > 0);
      if (this.hinted) for (const k of this.hinted.knobs) k.scale.setScalar(1.5 + Math.sin(t * 8) * 0.25);
      this.marker.material.opacity = Math.max(0, this.marker.material.opacity - dt * 1.2);
      this.renderer.render(this.scene, this.iso.camera);
    });
  }

  // ---------- Acciones de la interfaz ----------

  /**
   * Pinta otra escena en lugar del nivel hasta endCinema(). La cinemática puede
   * tocar el cielo y la niebla (ENV) a su gusto: al acabar se deja todo como estaba.
   */
  startCinema(c: Cinema) {
    if (!this.cinema) {
      for (const [k, u] of Object.entries(ENV)) {
        if (k === 'uRes' || k === 'uPx') continue; // los lleva el tamaño de la ventana
        const v = u.value as unknown;
        this.envBackup.set(k, typeof v === 'number' ? v : (v as THREE.Vector3).clone());
      }
    }
    this.cinema = c;
  }

  endCinema() {
    if (!this.cinema) return;
    this.cinema = null;
    for (const [k, v] of this.envBackup) {
      const u = (ENV as Record<string, { value: unknown }>)[k];
      if (typeof v === 'number') u.value = v;
      else (u.value as THREE.Vector3).copy(v as THREE.Vector3);
    }
    this.clock.getDelta();
  }

  get playingCinema() { return !!this.cinema; }

  /** Congela al personaje y las piezas (el decorado sigue vivo) */
  setPaused(paused: boolean) {
    this.paused = paused;
  }

  /** Modo escaparate de la pantalla de título: cámara algo más abierta */
  setAttract(on: boolean) {
    this.zoomTarget = on ? 0.8 : 1;
    if (!this.animate) this.updateZoom(1);
  }

  /**
   * Intro al pulsar Jugar: el faro se enciende y barre el cielo mientras la
   * cámara se acerca; después vuelve a su brillo tenue y empieza la partida.
   */
  playIntro(seconds = 2.6): Promise<void> {
    this.skipIntro();
    this.intro = this.animate ? seconds : 0.01;
    this.setAttract(false);
    this.sound('ignite');
    return new Promise(resolve => (this.introDone = resolve));
  }

  get introPlaying() { return this.intro > 0; }

  skipIntro() {
    if (!this.introDone) return;
    this.intro = 0;
    const done = this.introDone;
    this.introDone = null;
    done();
  }

  /** Mueve un paso la pieza más cercana al personaje */
  moveNearest() {
    const free = this.level.mechs.filter(m => !m.locked);
    if (!this.canMove() || !free.length) return;
    const p = this.hero.mesh.getWorldPosition(new THREE.Vector3());
    const mech = free.reduce((a, b) => (a.center().distanceTo(p) <= b.center().distanceTo(p) ? a : b));
    this.pushUndo();
    this.beginMove(mech);
    this.moveTo(mech, mech.nextValue(), 0.4);
  }

  /** Gira la cámara 90° (dir = 1 o -1). Las conexiones cambian al terminar el giro. */
  rotateView(dir: 1 | -1) {
    if (!this.canRotateView || !this.canMove()) return;
    this.pushUndo();
    this.clearHint();
    this.pendingView = (this.level.view + (dir === 1 ? 1 : 3)) % 4;
    this.iso.setYaw(this.iso.currentYaw - dir * Math.PI / 2);
    this.sound('view');
  }

  /** Vuelve al estado anterior a la última acción */
  undo() {
    if (!this.canUndo || this.move || this.drag || this.iso.turning || this.won || this.intro > 0) return;
    const u = this.undoStack.pop()!;
    this.clearHint();
    this.hero.stop();
    this.scene.attach(this.hero.mesh);
    const viewChanged = u.view !== this.level.view;
    const litBefore = new Set(this.level.lit);
    this.level.applyState(u.states, u.view);
    this.hero.place(this.level.graph.get(...u.hero) ?? this.level.startNode);
    if (viewChanged) this.iso.setYaw(this.nearestYaw(u.view));
    this.sound('settle');
    this.lightCue(litBefore);
    this.events.onChange();
  }

  /** Muestra el siguiente paso de la solución, calculada desde el estado actual */
  hint() {
    if (!this.canMove()) return;
    this.clearHint();
    const n = this.hero.node;
    const sol = solve(this.level, {
      states: this.level.mechs.map(m => m.state), view: this.level.view, hero: [n.x, n.y, n.z], mask: this.level.beaconMask,
    }, 60000);
    if (!sol) { this.events.onTip('Desde aquí no hay salida. Prueba a deshacer o reiniciar.'); return; }
    this.showHint(sol.actions[0]);
  }

  toggleReveal(): boolean {
    if (this.move || this.drag || this.iso.turning) return this.iso.revealing;
    this.marker.material.opacity = 0;
    return this.iso.toggleReveal();
  }

  // ---------- Internos ----------

  /** Posición en pantalla (píxeles de la ventana) de un punto del mundo */
  screenOf(p: THREE.Vector3): ScreenPoint {
    return this.toScreen(p);
  }

  private toScreen = (p: THREE.Vector3): ScreenPoint => {
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = p.clone().project(this.iso.camera);
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  };

  private sound(e: SoundEvent, value?: number) {
    this.events.onSound?.(e, value);
  }

  private canMove() {
    return !this.paused && !this.intro && !this.hero.moving && !this.move && !this.iso.revealing &&
      !this.iso.turning && !this.viewDrag && !this.won && !this.editing;
  }

  private pushUndo() {
    const n = this.hero.node;
    this.undoStack.push({ states: this.level.mechs.map(m => m.state), view: this.level.view, hero: [n.x, n.y, n.z] });
    if (this.undoStack.length > 100) this.undoStack.shift();
  }

  /** Giro de cámara equivalente a la vista v más cercano al actual (sin dar vueltas de más) */
  private nearestYaw(v: number) {
    const cur = this.iso.currentYaw, q = Math.PI / 2;
    const base = viewYaw(v);
    const k = Math.round((cur - base) / (4 * q));
    return base + k * 4 * q;
  }

  private updateView() {
    if (this.pendingView === null || this.iso.turning) return;
    this.level.view = this.pendingView;
    this.pendingView = null;
    this.level.rebuild();
    const n = this.hero.node;
    this.hero.place(this.level.graph.get(n.x, n.y, n.z) ?? this.level.startNode);
    this.sound('settle');
    this.events.onChange();
  }

  /** El mundo sigue al dedo: un cuarto de vuelta por cada ~35 % del ancho */
  private dragView(x: number) {
    const d = this.viewDrag!;
    const w = this.renderer.domElement.clientWidth || 1;
    // Arrastrar a la derecha mueve el mundo a la derecha (la cámara orbita al revés)
    this.iso.setYaw(d.yaw - ((x - d.x) / (w * 0.35)) * QUARTER, true);
  }

  /** Al soltar, encaja en la vista más cercana; un tirón corto ya cuenta como giro */
  private endViewDrag() {
    const d = this.viewDrag!;
    this.viewDrag = null;
    const cur = this.iso.currentYaw, moved = cur - d.yaw;
    let steps = Math.round(moved / QUARTER);
    if (steps === 0 && Math.abs(moved) > QUARTER * 0.25) steps = Math.sign(moved);
    const target = d.yaw + steps * QUARTER;
    const view = (((Math.round(-target / QUARTER)) % 4) + 4) % 4;
    this.iso.setYaw(target);
    if (view !== this.level.view) {
      // El estado de deshacer es el de antes del arrastre (la vista aún no ha cambiado)
      this.pushUndo();
      this.pendingView = view;
      this.sound('view');
    }
  }

  /** Rueda o trackpad: al acumular un golpe completo, un cuarto de vuelta */
  private wheel(delta: number) {
    if (!this.canRotateView || this.editing) return;
    if (this.wheelIdle > 0.25) { this.wheelAccum = 0; this.wheelSpent = false; } // gesto nuevo
    this.wheelIdle = 0;
    if (this.wheelSpent || !this.canMove()) { this.wheelAccum = 0; return; }
    this.wheelAccum += delta;
    if (Math.abs(this.wheelAccum) < 80) return;
    this.rotateView(this.wheelAccum > 0 ? 1 : -1);
    this.wheelAccum = 0;
    this.wheelSpent = true;
  }

  private tap(hit: Hit | undefined) {
    if (this.iso.revealing || this.iso.turning || this.won || this.move || this.intro > 0 || this.editing) return;
    // Tocar un foco o un espejo lo gira un cuarto de vuelta (más fácil que arrastrar en el móvil)
    const spin = freeMech(hit);
    if ((spin instanceof Lamp || spin instanceof Mirror) && this.canMove()) {
      this.clearHint();
      this.pushUndo();
      this.beginMove(spin);
      this.moveTo(spin, spin.valueForState(spin.neighborStates()[0]), 0.3);
      return;
    }
    const node = this.topNodeOf(hit);
    if (!node) return;
    this.marker.position.copy(node.center).setY(node.center.y + 0.02);
    this.marker.material.opacity = 1;
    this.sound('tap');
    if (this.hero.moving) this.hero.pending = node;
    else this.hero.walkTo(this.level.graph, node);
  }

  /** La casilla cuya superficie se ha tocado */
  private topNodeOf(hit: Hit | undefined): PathNode | undefined {
    const b = hit?.object.userData.block as Block | undefined;
    if (!b || !hit?.face) return undefined;
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    return normal.y > 0.5 ? this.level.graph.get(b.x, b.y, b.z) : undefined;
  }

  /** Si la casilla tiene un botón activo: el personaje se para y la pieza se mueve */
  private pressButton(n: PathNode) {
    const b = this.level.activeButtonAt(n);
    if (!b) return;
    this.hero.stop();
    this.pushUndo();
    const mech = this.level.mechs[b.mech];
    this.sound('press');
    if (this.animate) this.fx.ring(n.center, 0xffd08a, 0.8);
    this.beginMove(mech);
    this.moveTo(mech, mech.valueForState(b.state), 0.6);
  }

  private beginMove(mech: Mechanism) {
    this.hero.pending = null;
    this.clearHint();
    this.sound('turnStart');
    this.moveFrom = mech.state;
    // Si el personaje está encima, viaja con la pieza
    if (this.hero.node.block.mech === mech) mech.group.attach(this.hero.mesh);
  }

  private moveTo(mech: Mechanism, to: number, dur = 0.25) {
    this.move = { mech, from: mech.value, to, t: 0, dur: this.animate ? dur : 0.01 };
  }

  private updateMove(dt: number) {
    const mv = this.move;
    if (!mv) return;
    mv.t = Math.min(1, mv.t + dt / mv.dur);
    const e = 1 - (1 - mv.t) ** 3;
    const prev = mv.mech.value;
    mv.mech.setValue(mv.from + (mv.to - mv.from) * e);
    this.sound('turn', (mv.mech.value - prev) * (mv.mech instanceof Slider ? 0.8 : 1));
    if (mv.t < 1) return;
    this.move = null;
    this.endMove(mv.mech);
  }

  private endMove(mech: Mechanism) {
    const old = this.hero.node;
    mech.settle();
    // Si al encajar se mete dentro de un bloque, vuelve a donde estaba (con el personaje encima)
    const from = this.moveFrom;
    if (from !== null && mech.state !== from && this.level.collides(this.level.mechs.indexOf(mech), mech.state)) {
      this.sound('blocked');
      this.events.onTip('Ahí no cabe: chocaría con otro bloque.');
      this.moveTo(mech, mech.valueForState(from), 0.3);
      return;
    }
    // Polvo al encajar en una posición nueva
    if (this.animate && from !== null && mech.state !== from) {
      for (const b of mech.blocks) this.fx.puff(new THREE.Vector3(b.x + 0.5, b.y + 1, b.z + 0.5), 3);
    }
    // Si al girar un foco o un espejo se apaga el cristal que pisa el personaje, tampoco
    const litBefore = new Set(this.level.lit);
    this.level.rebuild();
    if (from !== null && mech.state !== from && old.block.mech !== mech && !this.level.hasNode(old)) {
      this.sound('blocked');
      this.events.onTip('Sin luz, el cristal desaparecería bajo tus pies.');
      this.moveTo(mech, mech.valueForState(from), 0.3);
      return;
    }
    this.moveFrom = null;
    this.sound('settle');
    this.lightCue(litBefore);
    this.scene.attach(this.hero.mesh);
    this.hero.place(
      this.level.graph.nearest(this.hero.mesh.position) ??
      this.level.graph.get(old.x, old.y, old.z) ??
      this.level.startNode,
    );
    // Un movimiento que no cambia nada no merece un paso de deshacer
    const top = this.undoStack.at(-1);
    if (top && top.states.every((s, i) => s === this.level.mechs[i].state) && top.view === this.level.view &&
      top.hero.join() === [this.hero.node.x, this.hero.node.y, this.hero.node.z].join()) this.undoStack.pop();
    this.events.onChange();
  }

  private showHint(a: Action) {
    const here = this.hero.node;
    const atHere = a.at.join() === [here.x, here.y, here.z].join();
    const target = this.level.graph.get(...a.at);
    const mark = () => {
      if (!target) return;
      this.marker.position.copy(target.center).setY(target.center.y + 0.02);
      this.marker.material.opacity = 1.6;
    };
    if (a.type === 'goal') { mark(); this.events.onTip('Ya puedes llegar al faro: ve a la casilla marcada.'); return; }
    if (a.type === 'button') { mark(); this.events.onTip('Pisa el botón marcado.'); return; }
    if (a.type === 'beacon') { mark(); this.events.onTip('Enciende el brasero de la casilla marcada.'); return; }
    if (!atHere && (a.type === 'view' || (a.type === 'mech' && a.ride))) {
      mark();
      this.events.onTip(a.type === 'mech' ? 'Súbete a la casilla marcada antes de mover la pieza.' : 'Ve primero a la casilla marcada.');
      return;
    }
    if (a.type === 'view') {
      const dir = (a.view - this.level.view + 4) % 4 === 1 ? 'a la derecha' : 'a la izquierda';
      this.events.onTip(`Gira la vista ${dir}.`);
      return;
    }
    if (!atHere) { mark(); this.events.onTip('Ve a la casilla marcada y luego mueve la pieza que brilla.'); }
    else this.events.onTip('Mueve la pieza que brilla.');
    this.hinted = this.level.mechs[a.mech];
  }

  private clearHint() {
    if (!this.hinted) return;
    for (const k of this.hinted.knobs) k.scale.setScalar(1);
    this.hinted = null;
  }

  private updateZoom(dt: number) {
    const cam = this.iso.camera;
    if (Math.abs(cam.zoom - this.zoomTarget) < 1e-3) return;
    cam.zoom += (this.zoomTarget - cam.zoom) * (this.animate ? Math.min(1, dt * (this.intro > 0 ? 1.2 : 2.5)) : 1);
    cam.updateProjectionMatrix();
  }

  private updateIntro(dt: number) {
    if (this.intro <= 0) return;
    this.intro = Math.max(0, this.intro - dt);
    if (this.intro === 0) this.skipIntro();
  }

  /** Depuración: pone al personaje en la meta, gana y congela la secuencia en el segundo "at" */
  debugWin(at = Infinity) {
    const goal = this.level.goalNode;
    if (!goal) return;
    this.hero.place(goal);
    this.freezeAt = at;
    this.win();
    // Avanza de golpe hasta "at" (en pruebas sin ventana apenas hay fotogramas)
    for (let t = 0; t < at && t < 6; t += 1 / 60) {
      this.updateIgnite(1 / 60);
      this.hero.update(1 / 60, t, true);
      this.updateZoom(1 / 60);
      this.iso.update(1 / 60, true);
      this.fx.update(1 / 60);
    }
  }
  private freezeAt = Infinity;

  private sparkTaken = false;
  /** La chispa ya se recogió (en otra partida): no se muestra */
  setSparkTaken(taken: boolean) {
    this.sparkTaken = taken;
    if (this.level.spark) this.level.spark.visible = !taken;
  }
  get hasSpark() { return !!this.level.def.spark; }

  /** Pisar un brasero apagado lo enciende (y se queda encendido) */
  private lightBeacon(n: PathNode) {
    const k = this.level.beaconAt(n);
    if (k < 0 || this.level.beaconMask & (1 << k)) return;
    this.level.setBeaconMask(this.level.beaconMask | (1 << k));
    this.sound('light');
    if (this.animate) this.fx.sparkle(n.center.clone().setY(n.center.y + 0.4), 16, 0xffc46b, 0.5);
    if (!this.level.beaconsLeft) this.events.onTip('Todos los braseros arden: el faro te espera.');
    this.events.onChange();
  }

  private takeSpark(n: PathNode) {
    if (this.sparkTaken || !this.level.spark || n !== this.level.sparkNode) return;
    this.setSparkTaken(true);
    this.sound('spark');
    if (this.animate) {
      const p = this.level.spark.position.clone();
      this.fx.sparkle(p, 22, 0xdff0ff, 0.6);
      this.fx.ring(n.center, 0xcfe6ff, 1.1);
    }
    this.events.onSpark?.();
  }

  private resetIgnite() {
    this.winT = -1;
    this.iso.setSpot(null);
    this.lightOrb.material.opacity = 0;
  }

  /** Si el haz ha encendido cristal nuevo (o lo ha apagado), que se oiga y se vea */
  private lightCue(before: ReadonlySet<string>) {
    const lit = this.level.lit;
    const gained = this.level.blocks.filter(b => b.glass && lit.has(`${b.x},${b.y},${b.z}`) && !before.has(`${b.x},${b.y},${b.z}`));
    if (gained.length) {
      this.sound('light');
      if (this.animate) for (const b of gained) this.fx.sparkle(new THREE.Vector3(b.x + 0.5, b.y + 0.7, b.z + 0.5), 4, 0xfff0c0, 0.35);
    } else if ([...before].some(k => !lit.has(k))) this.sound('dark');
  }

  /** El faro está encendido (tras pasarle la luz) */
  private get lit() {
    return this.won && (this.winT < 0 || this.winT >= IGNITE);
  }

  /**
   * Al llegar a la meta: la cámara se acerca, la farolera alza el farol hacia
   * el faro y una luz sube desde él hasta la lámpara; al llegar, el faro se
   * enciende. Sin animaciones, se enciende al momento.
   */
  private win() {
    this.won = true;
    this.clearHint();
    this.events.onWin();
    this.events.onChange();
    if (!this.animate) { this.winT = -1; this.ignite(); return; }
    this.winT = 0;
    const lamp = this.level.lampPosition();
    this.hero.offer(lamp);
    this.orbTo.copy(lamp);
    // Encuadre: entre la farolera y la lámpara, para que se vean las dos
    this.iso.setSpot(this.hero.mesh.position.clone().lerp(lamp, 0.45));
    this.zoomTarget = 1.65;
    this.sound('turnStart');
  }

  private updateIgnite(dt: number) {
    if (this.winT < 0) return;
    const before = this.winT;
    this.winT = Math.min(this.winT + dt, this.freezeAt);
    const t = this.winT;
    // La luz sale del farol y sube en arco hasta la lámpara del faro
    if (before < ORB_START && t >= ORB_START) { this.hero.lanternPosition(this.orbFrom); this.sound('tap'); }
    if (t >= ORB_START && t < IGNITE) {
      const k = smooth01((t - ORB_START) / (IGNITE - ORB_START));
      const p = this.lightOrb.position.lerpVectors(this.orbFrom, this.orbTo, k);
      p.y += Math.sin(k * Math.PI) * 0.9;
      this.lightOrb.material.opacity = Math.min(1, (t - ORB_START) * 4);
      this.lightOrb.scale.setScalar(1.1 + k * 0.6 + Math.sin(t * 20) * 0.08);
      if (Math.floor(t * 20) !== Math.floor(before * 20)) this.fx.sparkle(p.clone(), 3, 0xffe2a0, 0.1);
    }
    if (before < IGNITE && t >= IGNITE) this.ignite();
    // Vuelve el encuadre normal antes de la pantalla de victoria
    if (before < ZOOM_BACK && t >= ZOOM_BACK) {
      this.iso.setSpot(null);
      this.zoomTarget = 1;
      this.winT = -1;
    }
  }

  /** El faro se enciende: destello, sonido de victoria, la niebla se retira y ella lo celebra */
  private ignite() {
    this.lightOrb.material.opacity = 0;
    this.fog.toHigh = FOG.high - 1.4;
    this.fog.toLow = FOG.low - 2.5;
    this.hero.celebrate();
    if (this.animate) {
      const lamp = this.level.lampPosition();
      this.fx.sparkle(lamp, 30, 0xffd27a, 0.6);
      this.fx.ring(lamp, 0xffe2a8, 1.6);
      const g = this.level.goalNode?.center ?? this.hero.mesh.position;
      this.fx.ring(g, 0xffe2a8, 1.2);
    }
    this.sound('win');
  }
}

/** La pieza bajo el puntero, si se puede mover a mano */
function freeMech(hit: Hit | undefined): Mechanism | null {
  const m = hit?.object.userData.mech;
  return m instanceof Mechanism && !m.locked ? m : null;
}
