import * as THREE from 'three';
import { Hero } from '../actors/Hero';
import type { Game } from '../core/Game';
import type { SkyDef, SoundEvent, Vec3 } from '../types';
import type { Block } from '../world/Block';
import { buildDecor, type Decor } from '../world/decor';
import { Effects } from '../world/Effects';
import { Environment } from '../world/Environment';
import { BOX, ENV, MAT, SHARED, facet, glowSprite } from '../world/materials';
import { PathGraph } from '../world/PathGraph';

/**
 * La historia de Faro, en una cinemática de algo más de un minuto.
 *
 *  1  0–10 s   Las islas del cielo viven de la luz de sus faros; los barcos de nube
 *              navegan entre ellas.
 *  2  10–21 s  En el Faro Mayor viven la vieja farolera y su aprendiz. Avivan la
 *              llama cada noche. Abajo, la niebla espera.
 *  3  21–33 s  La vieja farolera se apaga: antes, le confía a su aprendiz la última
 *              llama (y sube al cielo como una estrella).
 *  4  33–45 s  Sin ella, el Faro Mayor se apaga y la niebla sube: los faros se
 *              apagan, los barcos se pierden, las islas desaparecen.
 *  5  45–52 s  Solo queda una luz: la del farol de la aprendiz.
 *  6  52–72 s  Cruza el puente y enciende el primer faro: la niebla retrocede y
 *              vuelve una isla. Su misión: llegar hasta el Faro Mayor. Título.
 */

interface Script { lines: { from: number; to: number; text: string }[]; cuts: number[]; titleAt: number; title: string; sub: string }

const LINES: { from: number; to: number; text: string }[] = [
  { from: 1.0, to: 5.0, text: 'Las islas del cielo vivían de la luz de sus faros.' },
  { from: 5.4, to: 9.6, text: 'Sus haces guiaban a los barcos de nube de una isla a otra.' },
  { from: 10.6, to: 14.6, text: 'En el faro más alto vivía la vieja farolera con su aprendiz.' },
  { from: 15.0, to: 18.6, text: 'Cada noche subían juntas a avivar la llama.' },
  { from: 19.0, to: 21.0, text: 'Allá abajo, la niebla esperaba.' },
  { from: 21.6, to: 26.0, text: 'Pero la vieja farolera se hacía mayor, y su llama, cada vez más débil.' },
  { from: 26.4, to: 32.4, text: 'Una noche, antes de apagarse, le confió a su aprendiz la última llama.' },
  { from: 33.6, to: 37.6, text: 'Sin ella, el Faro Mayor se apagó. Y la niebla subió.' },
  { from: 38.0, to: 44.4, text: 'Uno a uno, los faros se apagaron. Los barcos se perdieron. Las islas desaparecieron.' },
  { from: 45.6, to: 48.6, text: 'Solo quedó una luz.' },
  { from: 48.9, to: 51.8, text: 'La que ahora llevaba ella.' },
  { from: 56.0, to: 60.0, text: 'Cada faro que encienda hará retroceder la niebla…' },
  { from: 60.4, to: 64.4, text: '…hasta devolver la luz al Faro Mayor.' },
];
/** Cortes de plano: un fundido breve a oscuro */
const CUTS = [10, 19, 21, 33, 45, 52];
const TITLE_AT = 65;
const END = 72;
const INTRO: Script = { lines: LINES, cuts: CUTS, titleAt: TITLE_AT, title: 'Faro', sub: 'Un puzle de caminos imposibles' };

/**
 * El final, tras encender el Faro Mayor (unos 49 s):
 *  1  0–7 s    Noche y niebla; el Faro Mayor, apagado.
 *  2  7–16 s   Ella llega a lo alto y le devuelve la llama: el Gran Faro se enciende.
 *  3  16–28 s  La niebla baja, las islas vuelven una a una y los barcos regresan.
 *  4  28–36 s  Alza el farol hacia la estrella de la vieja farolera, que brilla más.
 *  5  36–49 s  Amanece sobre el archipiélago. Fin.
 */
const ENDING: Script = {
  lines: [
    { from: 1.0, to: 5.6, text: 'Faro a faro, la niebla fue retrocediendo.' },
    { from: 7.6, to: 11.6, text: 'Hasta que, por fin, llegó a lo alto del Faro Mayor.' },
    { from: 12.2, to: 16.0, text: 'Allí devolvió la llama que le habían confiado.' },
    { from: 17.2, to: 21.6, text: 'La niebla se retiró, y las islas volvieron una a una.' },
    { from: 22.2, to: 26.8, text: 'Los barcos de nube encontraron otra vez el camino.' },
    { from: 29.0, to: 33.6, text: 'Y allá arriba, una estrella brilló un poco más que las demás.' },
    { from: 36.6, to: 41.0, text: 'Desde aquella noche, el Faro Mayor nunca volvió a apagarse.' },
  ],
  cuts: [7, 16, 28, 36],
  titleAt: 42,
  title: 'Fin',
  sub: 'Gracias por jugar',
};
const ENDING_END = 49;

const DUSK: SkyDef = { top: 0xfde6cc, mid: 0xf9bb9c, low: 0xee907f, sun: [0.78, 0.62] };
const EVENING: SkyDef = { top: 0x5a4a7a, mid: 0xc48fa0, low: 0xf6c99a, sun: [0.3, 0.5], tint: 0xe8dcef };
const NIGHT: SkyDef = { top: 0x13224a, mid: 0x2c4a7a, low: 0x5a7aa8, sun: [0.2, 0.84], tint: 0x8a96c8 };
const DAWN: SkyDef = { top: 0xf3d7cf, mid: 0xf2b1a0, low: 0xf08f86, sun: [0.32, 0.42] };

interface Island { group: THREE.Group; light: ReturnType<typeof storyLight>; outAt: number; returns?: boolean }
interface Ship { g: THREE.Group; glow: THREE.Sprite; radius: number; height: number; speed: number; phase: number; lostAt: number }
interface Cam { target: [number, number, number]; angle: number; dist: number; height: number }
interface Shot { from: number; to: number; a: Cam; b: Cam }
interface IslandSpec { x0: number; z0: number; top: number; w: number; d: number; base: [number, number][]; depth: number; houses: number; trees: number }

export interface StoryHost {
  sound(e: SoundEvent): void;
}

export class Story {
  private game: Game;
  private host: StoryHost;
  private el: HTMLElement;
  private line: HTMLElement;
  private title: HTMLElement;
  private fade: HTMLElement;
  private done: (() => void) | null = null;
  private ending = false;
  private scene: THREE.Scene | null = null;
  /** Objetos que no se liberan al acabar (las figuras comparten el modelo del juego) */
  private keep = new Set<THREE.Object3D>();
  private shown = -1;
  private script: Script = INTRO;

  constructor(game: Game, host: StoryHost, el: HTMLElement) {
    this.game = game;
    this.host = host;
    this.el = el;
    this.line = el.querySelector('.story-line')!;
    this.title = el.querySelector('.story-title')!;
    this.fade = el.querySelector('.story-fade') ?? document.createElement('div');
    el.querySelector('.story-skip')!.addEventListener('click', () => this.skip());
  }

  get playing() { return !!this.done; }

  /**
   * Reproduce una cinemática (la historia o el final); se resuelve al acabar o
   * al saltarla. "from": empezar en ese segundo (para depurar).
   */
  play(from = 0, kind: 'intro' | 'ending' = 'intro'): Promise<void> {
    if (this.done) return Promise.resolve();
    this.script = kind === 'ending' ? ENDING : INTRO;
    const [name, sub] = [this.title.querySelector('span'), this.title.querySelector('small')];
    if (name) name.textContent = this.script.title;
    if (sub) sub.textContent = this.script.sub;
    this.ending = false;
    this.shown = -1;
    this.line.textContent = '';
    this.line.classList.remove('show');
    this.title.classList.remove('show');
    this.el.classList.remove('out');
    const cinema = kind === 'ending' ? this.buildEnding() : this.build();
    // Avanza en silencio hasta "from"
    const sound = this.host.sound;
    this.host.sound = () => {};
    for (let t = 0; t < from; t += 1 / 30) cinema.update(1 / 30, t);
    this.host.sound = sound;
    this.game.startCinema(cinema);
    return new Promise(resolve => (this.done = resolve));
  }

  /** Termina ya (con un fundido corto) */
  skip() {
    if (!this.done || this.ending) return;
    this.ending = true;
    this.el.classList.add('out');
    setTimeout(() => this.finish(), 700);
  }

  private finish() {
    this.game.endCinema();
    const free = (r: { dispose(): void }) => { if (!SHARED.has(r) && r !== BOX) r.dispose(); };
    this.scene?.traverse(o => {
      if (this.keep.has(o) || !(o instanceof THREE.Mesh || o instanceof THREE.Sprite || o instanceof THREE.Points)) return;
      if (!(o instanceof THREE.Sprite)) free(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) free(m);
    });
    this.scene = null;
    this.keep.clear();
    const d = this.done;
    this.done = null;
    d?.();
  }

  // ------------------------------------------------------------------
  /** El archipiélago, el Faro Mayor, los barcos y las dos faroleras: lo comparten las dos cinemáticas */
  private world() {
    const scene = (this.scene = new THREE.Scene());
    const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 400);
    const env = new Environment();
    env.setFocus(new THREE.Vector3(0, 0, 0), 18);
    const fx = new Effects();
    scene.add(env.root, fx.root);
    const rnd = seeded(11);

    // ---- El Faro Mayor, su puente y el islote del primer faro ----
    const blocks: Block[] = [];
    const mayor = this.island(scene, rnd, { x0: -2, z0: -1, top: 6, w: 4, d: 3, base: [[3, 0]], depth: 4, houses: 0, trees: 0 }, blocks);
    const great = buildDecor({ type: 'lighthouse', at: [1, 7, -1] });
    great.object.scale.setScalar(1.6);
    mayor.add(great.object);
    for (const x of [2, 3]) {
      this.addBlock(mayor, 'path', [x, 6, 1], blocks);                       // puente
      mayor.add(buildDecor({ type: 'band', at: [x, 5, 1] }).object);
    }
    const islet = this.island(scene, rnd, { x0: 4, z0: 0, top: 6, w: 2, d: 2, base: [[1, 0]], depth: 3, houses: 0, trees: 0 }, blocks);
    const first = buildDecor({ type: 'lighthouse', at: [5, 7, 0] });
    islet.add(first.object);
    const greatLight = storyLight(great), firstLight = storyLight(first);
    // Árboles en casillas por las que no pasa nadie
    mayor.add(this.tree(-1.6, 7, -0.5, 0.85));
    islet.add(this.tree(4.5, 7, 0.4, 0.9));

    // ---- El resto del archipiélago: [x, z, altura, ancho, fondo, cuándo se apaga] ----
    const others: Island[] = [];
    const spots: [number, number, number, number, number, number][] = [
      [-11, -6, 2, 3, 3, 38.4], [9, -10, 3, 3, 2, 39.2], [-9, 8, 1, 3, 3, 40.0],
      [12, 5, 2, 2, 3, 40.8], [-2, -16, 4, 3, 2, 41.6], [3, 13, 0, 3, 2, 42.4],
    ];
    spots.forEach(([x0, z0, top, w, d, outAt], i) => {
      const group = this.island(scene, rnd, { x0, z0, top, w, d, base: [[w - 1, 0]], depth: 3, houses: 1 + (i % 2), trees: 1 + ((i + 1) % 2) });
      const light = buildDecor({ type: 'lighthouse', at: [x0 + w - 1, top + 1, z0] });
      group.add(light.object);
      others.push({ group, light: storyLight(light), outAt, returns: i === 0 });
    });

    // ---- Barcos de nube ----
    const ships: Ship[] = [
      { ...this.ship(scene), radius: 8.5, height: 4.2, speed: 0.11, phase: 0.4, lostAt: 39.6 },
      { ...this.ship(scene), radius: 13, height: 5.4, speed: -0.08, phase: 2.6, lostAt: 41.0 },
      { ...this.ship(scene), radius: 17, height: 3.2, speed: 0.06, phase: 4.4, lostAt: 42.6 },
    ];

    // ---- La vieja farolera y su aprendiz ----
    const graph = new PathGraph();
    graph.rebuild(blocks, 0);
    const elder = new Hero();
    const apprentice = new Hero();
    for (const h of [elder, apprentice]) { scene.add(h.mesh); h.mesh.traverse(o => this.keep.add(o)); }
    elder.place(graph.get(-1, 6, 0)!);
    apprentice.place(graph.get(0, 6, 0)!);
    elder.face(Math.PI / 2);      // mira a +x, hacia la aprendiz
    apprentice.face(-Math.PI / 2);
    // La vieja farolera: capa ciruela, bufanda crema, algo encorvada y más bajita
    const elderCape = facet(0x6a5276, { x: 0x56425f, z: 0x45344d });
    const elderScarf = facet(0xe6d6b0, { x: 0xcdb98f, z: 0xa9946c });
    elder.mesh.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.material === MAT.heroBody) o.material = elderCape;
      else if (o.material === MAT.heroScarf) o.material = elderScarf;
    });
    elder.mesh.children[1].rotation.x = 0.16;
    // En espejo: así lleva el farol en la mano que ve la cámara
    elder.mesh.scale.set(-0.95, 0.95, 0.95);

    // Faroles: el de la aprendiz está apagado hasta que recibe la llama
    const unlit = facet(0x9c8a72, { x: 0x857360, z: 0x6d5d4e });
    const lanternOf = (h: Hero) => {
      const glass: THREE.Mesh[] = [], glow: THREE.Sprite[] = [];
      h.mesh.traverse(o => {
        if (o instanceof THREE.Mesh && o.material === MAT.lantern) glass.push(o);
        if (o instanceof THREE.Sprite) glow.push(o);
      });
      return { glass, glow };
    };
    const appL = lanternOf(apprentice), eldL = lanternOf(elder);
    const setLantern = (l: ReturnType<typeof lanternOf>, on: number) => {
      for (const g of l.glass) g.material = on > 0.5 ? MAT.lantern : unlit;
      for (const s of l.glow) s.material.opacity = 0.95 * on;
    };
    // La chispa que pasa de un farol a otro, y la estrella en que se convierte la vieja farolera
    const spark = glowSprite(0xffd27a, 0.7, 0);
    const star = glowSprite(0xfff3d6, 0.9, 0);
    scene.add(spark, star);

    return { scene, camera, env, fx, great, greatLight, firstLight, others, ships, graph, elder, apprentice, appL, eldL, setLantern, spark, star };
  }

  // ------------------------------------------------------------------
  private build() {
    const { scene, camera, env, fx, greatLight, firstLight, others, ships, graph, elder, apprentice, appL, eldL, setLantern, spark, star } = this.world();
    setLantern(appL, 0);

    let clock = 0;
    let igniteAt = Infinity;
    let walking = false;
    apprentice.onArrive = () => {
      igniteAt = clock;
      apprentice.celebrate();
      fx.sparkle(new THREE.Vector3(5.5, 9.6, 0.5), 26, 0xffd27a, 0.8);
      this.host.sound('ignite');
    };

    // ---- Planos: de dónde a dónde va la cámara en cada uno ----
    const shots: Shot[] = [
      { from: 0, to: 10, a: { target: [0, 3, 0], angle: 0.45, dist: 36, height: 15 }, b: { target: [0, 3.5, 0], angle: 0.85, dist: 31, height: 12 } },
      { from: 10, to: 19, a: { target: [0, 8, 0], angle: 1.05, dist: 13, height: 3.6 }, b: { target: [-0.3, 7.6, 0.2], angle: 0.8, dist: 8.5, height: 2.2 } },
      { from: 19, to: 21, a: { target: [0, 3, 0], angle: 0.9, dist: 12, height: 6.5 }, b: { target: [0, 1.8, 0], angle: 0.95, dist: 11, height: 7.5 } },
      { from: 21, to: 33, a: { target: [-0.5, 7.5, 0.5], angle: 1.42, dist: 5.2, height: 1.1 }, b: { target: [-0.5, 7.6, 0.5], angle: 1.6, dist: 3.9, height: 0.9 } },
      { from: 33, to: 45, a: { target: [0, 3, 0], angle: 2.2, dist: 33, height: 13 }, b: { target: [0, 4, 0], angle: 2.6, dist: 29, height: 16 } },
      { from: 45, to: 52, a: { target: [0, 7.45, 0.3], angle: 2.55, dist: 4.6, height: 0.9 }, b: { target: [0, 7.45, 0.3], angle: 2.35, dist: 3.3, height: 0.7 } },
      { from: 52, to: 58, a: { target: [0, 7.4, 0.5], angle: 1.1, dist: 7, height: 2.4 }, b: { target: [4.2, 7.6, 0.6], angle: 1.0, dist: 7.5, height: 2.6 } },
      { from: 58, to: END + 2, a: { target: [4.2, 7.6, 0.6], angle: 1.0, dist: 7.5, height: 2.6 }, b: { target: [-4.5, 4, -2.5], angle: 1.3, dist: 36, height: 11 } },
    ];
    const target = new THREE.Vector3();
    const frame = (c: number) => {
      const s = shots.find(x => c < x.to) ?? shots[shots.length - 1];
      const k = smooth((c - s.from) / (s.to - s.from));
      const lerp = (p: number, q: number) => p + (q - p) * k;
      target.set(lerp(s.a.target[0], s.b.target[0]), lerp(s.a.target[1], s.b.target[1]), lerp(s.a.target[2], s.b.target[2]));
      const angle = lerp(s.a.angle, s.b.angle), dist = lerp(s.a.dist, s.b.dist), height = lerp(s.a.height, s.b.height);
      camera.position.set(target.x + Math.cos(angle) * dist, target.y + height, target.z + Math.sin(angle) * dist);
      camera.lookAt(target);
    };

    const once = new Set<string>();
    const at = (time: number, id: string, fn: () => void) => { if (clock >= time && !once.has(id)) { once.add(id); fn(); } };
    const ca = new THREE.Color(), cb = new THREE.Color();
    const sky = (a: SkyDef, b: SkyDef, k: number) => {
      const mix = (u: THREE.Color, p: number, q: number) => u.copy(ca.set(p)).lerp(cb.set(q), k);
      mix(ENV.uSkyTop.value, a.top, b.top);
      mix(ENV.uSkyMid.value, a.mid, b.mid);
      mix(ENV.uSkyLow.value, a.low, b.low);
      mix(ENV.uTint.value, a.tint ?? 0xffffff, b.tint ?? 0xffffff);
      ENV.uSun.value.set(a.sun[0] + (b.sun[0] - a.sun[0]) * k, a.sun[1] + (b.sun[1] - a.sun[1]) * k);
    };
    const elderPos = new THREE.Vector3(), appPos = new THREE.Vector3(), up = new THREE.Vector3();

    const update = (dt: number, t: number) => {
      if (this.ending) dt *= 0.5;
      clock += dt;
      const c = clock;

      // Cielo: atardecer → anochecer → noche → (al encender el faro) amanecer
      if (c < igniteAt) {
        if (c < 21) sky(DUSK, EVENING, smooth((c - 9) / 9));
        else sky(EVENING, NIGHT, smooth((c - 21) / 6));
      } else sky(NIGHT, DAWN, smooth((c - igniteAt) / 6));

      // Niebla: abajo, quieta pero viva; sube al apagarse el Faro Mayor; baja con el primer faro
      const lurk = c > 18.5 && c < 22 ? Math.sin(((c - 18.5) / 3.5) * Math.PI) * 0.8 : 0;
      const rise = smooth((c - 34.5) / 9) * 7;
      const fall = c < igniteAt ? 0 : smooth((c - igniteAt) / 6) * 7.6;
      ENV.uFogHigh.value = -1.6 + lurk + rise - fall;
      ENV.uFogLow.value = ENV.uFogHigh.value - 3.8;

      // La vieja farolera se apaga: su farol titila y le pasa la llama a la aprendiz
      elder.mesh.getWorldPosition(elderPos);
      apprentice.mesh.getWorldPosition(appPos);
      const weak = c > 22 ? 0.55 + 0.45 * Math.abs(Math.sin(c * 7.3) * Math.sin(c * 3.1)) : 1;
      setLantern(eldL, c < 28 ? weak : 1 - smooth((c - 28) / 1.6));
      setLantern(appL, smooth((c - 29.4) / 0.5));
      if (c > 28 && c < 29.8) {
        const k = (c - 28) / 1.8;
        spark.position.lerpVectors(elderPos, appPos, k).add(up.set(0.2, 0.55 + Math.sin(k * Math.PI) * 0.5, 0));
        spark.material.opacity = 1;
      } else spark.material.opacity = 0;
      at(29.4, 'flame', () => { this.host.sound('press'); fx.sparkle(appPos.clone().add(up.set(0.2, 0.5, 0)), 14); });
      // …y sube al cielo como una estrella
      at(30.6, 'elder-go', () => {
        fx.sparkle(elderPos.clone().add(up.set(0, 0.6, 0)), 30, 0xfff3d6, 0.6);
        elder.mesh.visible = false;
        this.host.sound('illusion');
      });
      if (c > 30.6) {
        const k = smooth((c - 30.6) / 5);
        star.position.set(elderPos.x, elderPos.y + 0.8 + k * 16, elderPos.z - k * 6);
        star.material.opacity = Math.min(1, (c - 30.6) * 2) * (0.75 + Math.sin(t * 3) * 0.15);
        star.scale.setScalar(0.9 - k * 0.3);
      }

      // Faros: el Mayor titila con su farolera y se apaga sin ella; luego, los demás
      const greatLit = c < 22 ? true : c < 33.8 ? Math.sin(c * 11) * Math.sin(c * 4.3) > -0.55 : false;
      greatLight(dt, t, greatLit);
      at(33.8, 'great-out', () => this.host.sound('blocked'));
      firstLight(dt, t, c < 37 || c >= igniteAt);
      at(37, 'first-out', () => this.host.sound('tap'));
      for (const isl of others) {
        isl.light(dt, t, c < isl.outAt);
        at(isl.outAt, `out${isl.outAt}`, () => this.host.sound('tap'));
        // Se hunden hondo: aunque la niebla baje luego, ya no están (salvo la que vuelve)
        const sink = smooth((c - isl.outAt - 0.3) / 6) * 12;
        const back = isl.returns && c >= igniteAt ? smooth((c - igniteAt - 1.5) / 5) * 12 : 0;
        isl.group.position.y = back - sink;
      }

      // Barcos: navegan alrededor; sin luz que los guíe, se hunden en la niebla
      for (const s of ships) {
        const a = t * s.speed + s.phase, lost = smooth((c - s.lostAt) / 5);
        s.g.position.set(Math.cos(a) * s.radius, s.height + Math.sin(t * 1.3 + s.phase) * 0.15 - lost * 7, Math.sin(a) * s.radius);
        s.g.rotation.y = -a + (s.speed > 0 ? -Math.PI / 2 : Math.PI / 2);
        s.g.rotation.z = Math.sin(t * 1.1 + s.phase) * 0.06 + lost * 0.4;
        s.glow.material.opacity = (1 - smooth((c - s.lostAt + 1.5) / 1.5)) * 0.9;
      }

      // La aprendiz cruza el puente hasta el primer faro
      if (c >= 53 && !walking) {
        walking = true;
        apprentice.walkTo(graph, graph.get(4, 6, 1)!);
      }
      elder.update(dt, t, true);
      apprentice.update(dt, t, true);
      fx.update(dt);

      frame(c);
      ENV.uFocus.value.copy(target);
      camera.getWorldDirection(ENV.uView.value).negate();
      ENV.uTime.value = t;
      env.update(t);

      this.overlay(c);
      if (c >= END) this.skip();
    };

    return { scene, camera, update };
  }

  /** El final: el Gran Faro se enciende y el archipiélago vuelve */
  private buildEnding() {
    const { scene, camera, env, fx, great, greatLight, firstLight, others, ships, graph, elder, apprentice, appL, setLantern, spark, star } = this.world();
    elder.mesh.visible = false;
    setLantern(appL, 1);
    apprentice.place(graph.get(-1, 6, 1)!);
    apprentice.face(0);
    const lamp = new THREE.Vector3(great.object.position.x, great.object.position.y + 2.47 * great.object.scale.y, great.object.position.z);
    const starAt = new THREE.Vector3(-4, 13.5, 3);
    star.position.copy(starAt);
    const orbFrom = new THREE.Vector3();

    const shots: Shot[] = [
      { from: 0, to: 7, a: { target: [0, 4, 0], angle: 0.6, dist: 34, height: 12 }, b: { target: [0, 6, 0], angle: 0.9, dist: 22, height: 7 } },
      { from: 7, to: 16, a: { target: [0.4, 8.8, 0.3], angle: 2.7, dist: 12, height: 1.4 }, b: { target: [1.2, 9.3, 0], angle: 3.0, dist: 10.5, height: 0.6 } },
      { from: 16, to: 28, a: { target: [0, 6, 0], angle: 0.9, dist: 20, height: 6 }, b: { target: [0, 4, 0], angle: 2.4, dist: 34, height: 13 } },
      { from: 28, to: 36, a: { target: [1.2, 8.4, 0.6], angle: 0.55, dist: 8, height: 0.4 }, b: { target: [-1.4, 10.8, 1.8], angle: 0.5, dist: 15, height: -2.6 } },
      { from: 36, to: ENDING_END + 2, a: { target: [0, 4, 0], angle: 2.4, dist: 34, height: 13 }, b: { target: [0, 5, 0], angle: 2.9, dist: 40, height: 15 } },
    ];
    const target = new THREE.Vector3();
    const IGNITE = 15;
    let clock = 0;
    const once = new Set<string>();
    const at = (time: number, id: string, fn: () => void) => { if (clock >= time && !once.has(id)) { once.add(id); fn(); } };

    const update = (dt: number, t: number) => {
      if (this.ending) dt *= 0.5;
      clock += dt;
      const c = clock;

      mixSky(NIGHT, DAWN, smooth((c - IGNITE) / 9));
      ENV.uFogHigh.value = 5.4 - smooth((c - IGNITE - 0.5) / 9) * 8.8;
      ENV.uFogLow.value = ENV.uFogHigh.value - 3.8;

      // Sube a lo alto del Faro Mayor y le pasa la llama
      at(7.5, 'walk', () => apprentice.walkTo(graph, graph.get(1, 6, 0)!));
      at(12, 'offer', () => { apprentice.offer(lamp); this.host.sound('turnStart'); });
      if (c >= 13 && c < IGNITE) {
        if (!once.has('orb')) { once.add('orb'); apprentice.lanternPosition(orbFrom); this.host.sound('tap'); }
        const k = smooth((c - 13) / (IGNITE - 13));
        spark.position.lerpVectors(orbFrom, lamp, k).y += Math.sin(k * Math.PI) * 1.2;
        spark.material.opacity = 1;
        spark.scale.setScalar(1 + k * 0.8);
        if (Math.floor(c * 20) !== Math.floor((c - dt) * 20)) fx.sparkle(spark.position.clone(), 3, 0xffe2a0, 0.1);
      } else spark.material.opacity = 0;
      at(IGNITE, 'ignite', () => {
        fx.sparkle(lamp, 40, 0xffd27a, 0.9);
        fx.ring(lamp, 0xffe2a8, 2.4);
        this.host.sound('win');
      });
      at(IGNITE + 0.6, 'joy', () => apprentice.celebrate());
      greatLight(dt, t, c >= IGNITE);
      firstLight(dt, t, true);

      // Las islas vuelven de la niebla, una a una, y sus faros se encienden
      others.forEach((isl, i) => {
        const riseAt = 17 + i * 1.3;
        isl.group.position.y = -12 + smooth((c - riseAt) / 4) * 12;
        isl.light(dt, t, c >= riseAt + 3);
        at(riseAt + 3, `on${i}`, () => this.host.sound('tap'));
      });
      // …y los barcos regresan
      ships.forEach((s, i) => {
        const backAt = 20 + i * 2, lost = 1 - smooth((c - backAt) / 5);
        const a = t * s.speed + s.phase;
        s.g.position.set(Math.cos(a) * s.radius, s.height + Math.sin(t * 1.3 + s.phase) * 0.15 - lost * 7, Math.sin(a) * s.radius);
        s.g.rotation.y = -a + (s.speed > 0 ? -Math.PI / 2 : Math.PI / 2);
        s.g.rotation.z = Math.sin(t * 1.1 + s.phase) * 0.06 + lost * 0.4;
        s.glow.material.opacity = smooth((c - backAt - 1.5) / 2) * 0.9;
      });

      // La estrella de la vieja farolera: tenue, hasta que ella alza el farol hacia el cielo
      at(29, 'to-star', () => apprentice.offer(starAt));
      at(30.6, 'star', () => { fx.sparkle(starAt, 30, 0xfff3d6, 0.8); this.host.sound('illusion'); });
      at(33.5, 'joy2', () => apprentice.celebrate());
      const bright = smooth((c - 30.6) / 1.5);
      star.material.opacity = (0.35 + bright * 0.65) * (0.85 + Math.sin(t * 3) * 0.15);
      star.scale.setScalar(1.2 + bright * 1.8 + Math.sin(t * 2) * 0.08);

      apprentice.update(dt, t, true);
      fx.update(dt);

      const sh = shots.find(x => c < x.to) ?? shots[shots.length - 1];
      aim(camera, target, sh, c);
      ENV.uFocus.value.copy(target);
      camera.getWorldDirection(ENV.uView.value).negate();
      ENV.uTime.value = t;
      env.update(t);

      this.overlay(c);
      if (c >= ENDING_END) this.skip();
    };

    return { scene, camera, update };
  }

  /** Subtítulos, fundidos entre planos y título final */
  private overlay(c: number) {
    const { lines, cuts, titleAt } = this.script;
    const i = lines.findIndex(l => c >= l.from && c < l.to);
    if (i !== this.shown) {
      this.shown = i;
      this.line.classList.remove('show');
      if (i >= 0) {
        this.line.textContent = lines[i].text;
        void this.line.offsetWidth;
        this.line.classList.add('show');
      }
    }
    const dip = Math.max(c < 1.2 ? 1 - c / 1.2 : 0, ...cuts.map(t => 1 - Math.abs(c - t) / 0.45));
    this.fade.style.opacity = String(Math.max(0, dip));
    this.title.classList.toggle('show', c >= titleAt);
  }

  // ------------------------------------------------------------------
  private addBlock(g: THREE.Group, kind: 'path' | 'base', [x, y, z]: Vec3, blocks?: Block[]) {
    const mesh = new THREE.Mesh(BOX, MAT[kind]);
    mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
    g.add(mesh);
    blocks?.push({ x, y, z, walk: kind === 'path', mesh });
  }

  /**
   * Isla flotante con detalle: plataforma, columnas con ventanas encendidas y
   * cornisas, casitas, árboles y una roca colgando por debajo. "base" son las
   * casillas (relativas a x0, z0) que no se pisan: ahí va el faro.
   */
  private island(scene: THREE.Scene, rnd: () => number, o: IslandSpec, blocks?: Block[]) {
    const g = new THREE.Group();
    const isBase = (i: number, j: number) => o.base.some(([a, b]) => a === i && b === j);
    const free: Vec3[] = [];
    for (let i = 0; i < o.w; i++) for (let j = 0; j < o.d; j++) {
      const x = o.x0 + i, z = o.z0 + j;
      this.addBlock(g, isBase(i, j) ? 'base' : 'path', [x, o.top, z], blocks);
      if (!isBase(i, j)) free.push([x, o.top, z]);
      for (let y = o.top - 1; y > o.top - o.depth; y--) {
        this.addBlock(g, 'base', [x, y, z], blocks);
        if (y === o.top - 1) g.add(buildDecor({ type: 'band', at: [x, y, z] }).object);
        else if (rnd() < 0.4) {
          const face = i === o.w - 1 ? 'x' : j === o.d - 1 ? 'z' : null;
          if (face) g.add(buildDecor({ type: 'window', at: [x, y, z], face, lit: rnd() < 0.7 }).object);
        }
      }
    }
    const rock = new THREE.Mesh(new THREE.ConeGeometry(Math.max(o.w, o.d) * 0.8, o.depth + 1.5, 7), MAT.rock);
    rock.rotation.x = Math.PI;
    rock.position.set(o.x0 + o.w / 2, o.top - o.depth - 0.2, o.z0 + o.d / 2);
    g.add(rock);
    // Casitas y árboles en casillas libres (lejos de las del medio, por donde se anda)
    const pick = () => free.splice(Math.floor(rnd() * free.length), 1)[0];
    for (let h = 0; h < o.houses && free.length > 2; h++) {
      const [x, y, z] = pick();
      g.add(this.house(x, y + 1, z, rnd));
    }
    for (let k = 0; k < o.trees && free.length > 2; k++) {
      const [x, y, z] = pick();
      g.add(this.tree(x + 0.5 + (rnd() - 0.5) * 0.3, y + 1, z + 0.5 + (rnd() - 0.5) * 0.3, 0.8 + rnd() * 0.4));
    }
    scene.add(g);
    return g;
  }

  private house(x: number, y: number, z: number, rnd: () => number) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.62), MAT.trim);
    body.position.set(x + 0.5, y + 0.25, z + 0.5);
    g.add(body);
    if (rnd() < 0.5) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.42, 4).rotateY(Math.PI / 4), MAT.linked);
      roof.position.set(x + 0.5, y + 0.71, z + 0.5);
      g.add(roof);
    } else {
      const dome = buildDecor({ type: 'dome', at: [x, y, z] }).object;
      dome.scale.setScalar(0.72);
      dome.position.set(x + 0.5, y + 0.5, z + 0.5);
      g.add(dome);
    }
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), MAT.windowLit);
    win.position.set(x + 0.5, y + 0.26, z + 0.815);
    g.add(win);
    return g;
  }

  private tree(x: number, y: number, z: number, s: number) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 6), MAT.rock);
    trunk.position.y = 0.1;
    g.add(trunk);
    for (const [r, h, py] of [[0.3, 0.4, 0.35], [0.22, 0.34, 0.58], [0.13, 0.26, 0.78]]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), MAT.rotor);
      cone.position.y = py;
      g.add(cone);
    }
    return g;
  }

  /** Barco de nube: casco afilado, mástil, vela, banderín y un farol en la proa (+x) */
  private ship(scene: THREE.Scene) {
    const g = new THREE.Group();
    const hullGeo = new THREE.BoxGeometry(1.3, 0.3, 0.5, 4, 1, 1);
    const pos = hullGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0) pos.setZ(i, pos.getZ(i) * 0.55);                // más estrecho por abajo
      const bow = Math.max(0, pos.getX(i)) / 0.65;
      pos.setZ(i, pos.getZ(i) * (1 - bow * 0.85));                          // afilado en la proa
    }
    hullGeo.computeVertexNormals();
    g.add(new THREE.Mesh(hullGeo, MAT.base));
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), MAT.rock);
    mast.position.set(-0.05, 0.65, 0);
    g.add(mast);
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.62, 0), new THREE.Vector2(0, 0.85)]);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(shape), facet(0xfff6ea, { x: 0xf6dcc8, z: 0xe9c2b0, side: THREE.DoubleSide }));
    sail.position.set(-0.02, 0.22, 0);
    g.add(sail);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), facet(0xe0765a, { side: THREE.DoubleSide }));
    flag.position.set(0.05, 1.15, 0);
    g.add(flag);
    const glow = glowSprite(0xffc46b, 0.7, 0.9);
    glow.position.set(0.66, 0.25, 0);
    g.add(glow);
    scene.add(g);
    return { g, glow };
  }
}

/**
 * Faro de la cinemática: el del juego conserva un brillo tenue apagado; aquí,
 * apagado del todo (sin halo ni cristal encendido), para que se note.
 */
function storyLight(d: Decor) {
  let glow: THREE.Sprite | undefined, glass: THREE.ShaderMaterial | undefined;
  d.object.traverse(o => {
    if (o instanceof THREE.Sprite) glow = o;
    else if (o instanceof THREE.Mesh && !SHARED.has(o.material) && (o.material as THREE.ShaderMaterial).uniforms?.uEmissive) glass = o.material;
  });
  let dark = 0;
  return (dt: number, t: number, lit: boolean) => {
    d.update?.(dt, t, { lit, animate: true });
    dark += ((lit ? 0 : 1) - dark) * Math.min(1, dt * 2.5);
    if (glow) glow.material.opacity = 0.7 * (1 - dark);
    glass?.uniforms.uEmissive.value.multiplyScalar(1 - dark * 0.95);
  };
}

const smooth = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };

const ca = new THREE.Color(), cb = new THREE.Color();
/** Mezcla dos cielos (k de 0 a 1) en los uniformes compartidos */
function mixSky(a: SkyDef, b: SkyDef, k: number) {
  const mix = (u: THREE.Color, p: number, q: number) => u.copy(ca.set(p)).lerp(cb.set(q), k);
  mix(ENV.uSkyTop.value, a.top, b.top);
  mix(ENV.uSkyMid.value, a.mid, b.mid);
  mix(ENV.uSkyLow.value, a.low, b.low);
  mix(ENV.uTint.value, a.tint ?? 0xffffff, b.tint ?? 0xffffff);
  ENV.uSun.value.set(a.sun[0] + (b.sun[0] - a.sun[0]) * k, a.sun[1] + (b.sun[1] - a.sun[1]) * k);
}

/** Coloca la cámara en el plano "s" en el segundo c (de a hasta b, suavizado) */
function aim(camera: THREE.PerspectiveCamera, target: THREE.Vector3, s: Shot, c: number) {
  const k = smooth((c - s.from) / (s.to - s.from));
  const lerp = (p: number, q: number) => p + (q - p) * k;
  target.set(lerp(s.a.target[0], s.b.target[0]), lerp(s.a.target[1], s.b.target[1]), lerp(s.a.target[2], s.b.target[2]));
  const angle = lerp(s.a.angle, s.b.angle), dist = lerp(s.a.dist, s.b.dist), height = lerp(s.a.height, s.b.height);
  camera.position.set(target.x + Math.cos(angle) * dist, target.y + height, target.z + Math.sin(angle) * dist);
  camera.lookAt(target);
}

/** Aleatorio con semilla: las islas salen siempre iguales */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
