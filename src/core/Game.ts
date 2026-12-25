import * as THREE from 'three';
import { Hero } from '../actors/Hero';
import { IsoCamera } from '../camera/IsoCamera';
import { LEVELS } from '../levels';
import type { SaveState, SoundEvent } from '../types';
import type { Block } from '../world/Block';
import { topOf } from '../world/grid';
import { Environment } from '../world/Environment';
import { Level } from '../world/Level';
import { ENV, applySky } from '../world/materials';
import { Mechanism, type ScreenPoint } from '../world/Mechanism';
import type { PathNode } from '../world/PathGraph';
import { Slider } from '../world/Slider';
import { Input, type Hit } from './Input';

export interface GameEvents {
  onWin(): void;
  onTip(text: string): void;
  /** El estado guardable ha cambiado */
  onChange(): void;
  /** Algo que debe sonar; value es la velocidad de movimiento en 'turn' */
  onSound?(e: SoundEvent, value?: number): void;
}

/** Animación de una pieza hacia su posición de encaje */
interface Move { mech: Mechanism; from: number; to: number; t: number; dur: number }

export class Game {
  readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  private scene = new THREE.Scene();
  private iso = new IsoCamera();
  private hero = new Hero();
  private env = new Environment();
  private marker: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private clock = new THREE.Clock();
  private level!: Level;
  private levelIndex = 0;
  private won = false;
  private move: Move | null = null;
  private drag: { mech: Mechanism; last: ScreenPoint } | null = null;
  private events: GameEvents;
  private animate: boolean;
  private paused = false;
  private zoomTarget = 1;
  /** Segundos que le quedan a la intro (el faro encendido al pulsar Jugar) */
  private intro = 0;
  private introDone: (() => void) | null = null;

  constructor(container: HTMLElement, events: GameEvents, opts: { reduceMotion?: boolean } = {}) {
    this.events = events;
    this.animate = !opts.reduceMotion;

    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    container.prepend(this.renderer.domElement);

    // Sin luces: los materiales "facet" pintan cada cara con su tono (ver materials.ts)
    this.scene.add(this.env.root);

    this.marker = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.32, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }),
    );
    this.marker.rotation.x = -Math.PI / 2;
    this.scene.add(this.marker, this.hero.mesh);

    this.hero.onArrive = n => { if (n === this.level.goalNode) this.win(); };
    this.hero.onBlocked = () => {
      this.sound('blocked');
      this.events.onTip('Ese camino aún no está conectado. Prueba a mover alguna pieza.');
    };
    this.hero.onStep = () => this.sound('step');

    new Input(this.renderer.domElement, () => this.iso.camera, () => this.level.pickables, {
      canDrag: hit => !!mechOf(hit) && this.canMove(),
      onDragStart: (hit, p) => {
        const mech = mechOf(hit);
        if (!mech) return;
        this.drag = { mech, last: p };
        this.beginMove(mech);
      },
      onDrag: p => {
        const d = this.drag;
        if (!d) return;
        const delta = d.mech.dragDelta(d.last, p, this.toScreen);
        d.mech.setValue(d.mech.value + delta);
        d.last = p;
        this.sound('turn', delta * (d.mech instanceof Slider ? 0.8 : 1));
      },
      onDragEnd: () => {
        const d = this.drag;
        this.drag = null;
        if (d) this.moveTo(d.mech, d.mech.snapValue());
      },
      onTap: hit => this.tap(hit),
      cursor: hit => (mechOf(hit) && this.canMove() ? 'grab' : this.topNodeOf(hit) ? 'pointer' : 'default'),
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

  load(index: number, state: Partial<SaveState> = {}) {
    this.level?.dispose();
    this.levelIndex = Math.min(Math.max(0, index), LEVELS.length - 1);
    const def = LEVELS[this.levelIndex];
    this.level = new Level(def);
    this.scene.add(this.level.root);
    applySky(def.sky);

    this.level.mechs.forEach((m, i) => {
      const s = state.states?.[i];
      if (s !== undefined) m.setState(s);
    });
    this.level.rebuild();

    this.move = null;
    this.drag = null;
    this.hero.stop();
    this.scene.attach(this.hero.mesh);
    this.hero.place((state.hero && this.level.graph.get(...state.hero)) || this.level.startNode);
    this.marker.material.opacity = 0;
    this.won = !!state.won;

    const pts = this.level.fitPoints();
    this.iso.setFocus(pts);
    const box = new THREE.Box3().setFromPoints(pts);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    ENV.uFocus.value.copy(center);
    this.env.setFocus(center, Math.max(size.x, size.z) / 2);

    if (this.won) this.events.onWin();
    this.events.onChange();
  }

  reset() {
    this.load(this.levelIndex);
  }

  snapshot(): SaveState {
    const n = this.hero.node;
    return { level: this.levelIndex, states: this.level.mechs.map(m => m.state), hero: [n.x, n.y, n.z], won: this.won };
  }

  start() {
    this.renderer.setAnimationLoop(() => {
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const t = this.clock.elapsedTime;
      if (!this.paused) {
        this.updateMove(dt);
        this.hero.update(dt, t, this.animate);
      }
      this.updateZoom(dt);
      this.updateIntro(dt);
      this.iso.update(dt, this.animate);
      this.iso.camera.getWorldDirection(ENV.uView.value).negate();
      ENV.uTime.value = this.animate ? t : 0;
      this.env.update(this.animate ? t : 0);
      this.level.update(dt, t, this.animate, this.canMove(), this.won || this.intro > 0);
      this.marker.material.opacity = Math.max(0, this.marker.material.opacity - dt * 1.2);
      this.renderer.render(this.scene, this.iso.camera);
    });
  }

  // ---------- Acciones de la interfaz ----------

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

  private updateIntro(dt: number) {
    if (this.intro <= 0) return;
    this.intro = Math.max(0, this.intro - dt);
    if (this.intro === 0) this.skipIntro();
  }

  /** Mueve un paso la pieza más cercana al personaje */
  moveNearest() {
    if (!this.canMove() || !this.level.mechs.length) return;
    const p = this.hero.mesh.getWorldPosition(new THREE.Vector3());
    const mech = this.level.mechs.reduce((a, b) => (a.center().distanceTo(p) <= b.center().distanceTo(p) ? a : b));
    this.beginMove(mech);
    this.moveTo(mech, mech.nextValue(), 0.4);
  }

  toggleReveal(): boolean {
    if (this.move || this.drag) return this.iso.revealing;
    this.marker.material.opacity = 0;
    return this.iso.toggleReveal();
  }

  // ---------- Internos ----------

  private toScreen = (p: THREE.Vector3): ScreenPoint => {
    const r = this.renderer.domElement.getBoundingClientRect();
    const v = p.clone().project(this.iso.camera);
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  };

  private sound(e: SoundEvent, value?: number) {
    this.events.onSound?.(e, value);
  }

  private updateZoom(dt: number) {
    const cam = this.iso.camera;
    if (Math.abs(cam.zoom - this.zoomTarget) < 1e-3) return;
    cam.zoom += (this.zoomTarget - cam.zoom) * (this.animate ? Math.min(1, dt * (this.intro > 0 ? 1.2 : 2.5)) : 1);
    cam.updateProjectionMatrix();
  }

  private canMove() {
    return !this.paused && !this.intro && !this.hero.moving && !this.move && !this.iso.revealing && !this.won;
  }

  private tap(hit: Hit | undefined) {
    if (this.iso.revealing || this.won || this.move || this.intro > 0) return;
    const node = this.topNodeOf(hit);
    if (!node) return;
    this.marker.position.copy(topOf(node)).setY(node.y + 1.01);
    this.marker.material.opacity = 1;
    this.sound('tap');
    if (this.hero.moving) this.hero.pending = node;
    else this.hero.walkTo(this.level.graph, node);
  }

  /** La casilla cuya cara superior se ha tocado */
  private topNodeOf(hit: Hit | undefined): PathNode | undefined {
    const b = hit?.object.userData.block as Block | undefined;
    if (!b || !hit?.face) return undefined;
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    return normal.y > 0.5 ? this.level.graph.get(b.x, b.y, b.z) : undefined;
  }

  private beginMove(mech: Mechanism) {
    this.hero.pending = null;
    this.sound('turnStart');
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
    mech.settle();
    this.sound('settle');
    this.level.rebuild();
    this.scene.attach(this.hero.mesh);
    const p = this.hero.mesh.position;
    const old = this.hero.node;
    this.hero.place(
      this.level.graph.get(Math.floor(p.x), Math.round(p.y - 1), Math.floor(p.z)) ??
      this.level.graph.get(old.x, old.y, old.z) ??
      this.level.startNode,
    );
    this.events.onChange();
  }

  private win() {
    this.won = true;
    this.sound('win');
    this.events.onWin();
    this.events.onChange();
  }
}

function mechOf(hit: Hit | undefined): Mechanism | null {
  const m = hit?.object.userData.mech;
  return m instanceof Mechanism ? m : null;
}
