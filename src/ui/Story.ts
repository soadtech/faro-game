import * as THREE from 'three';
import { Hero } from '../actors/Hero';
import type { Game } from '../core/Game';
import type { SkyDef, SoundEvent } from '../types';
import type { Block } from '../world/Block';
import { buildDecor, type Decor } from '../world/decor';
import { Environment } from '../world/Environment';
import { BOX, ENV, MAT, SHARED } from '../world/materials';
import { PathGraph } from '../world/PathGraph';

/**
 * La historia en una cinemática de unos 35 segundos, antes del primer nivel.
 *
 *   A  (0–9 s)   El archipiélago al atardecer, con todos sus faros encendidos.
 *   B  (9–17 s)  Cae la noche, la niebla sube, los faros se apagan uno a uno
 *                y las islas se hunden en ella.
 *   C  (17–24 s) Solo queda una luz: el farol de la farolera, en su isla.
 *   D  (24–35 s) Camina hasta su faro y lo enciende: amanece, la niebla baja y
 *                vuelve a asomar una isla. Aparece el título.
 */

const LINES: { from: number; to: number; text: string }[] = [
  { from: 1.0, to: 7.6, text: 'Hubo un tiempo en que las islas del cielo vivían alrededor de sus faros.' },
  { from: 9.6, to: 13.2, text: 'Una noche, la niebla subió desde el mar de nubes.' },
  { from: 13.6, to: 17.0, text: 'Apagó los faros uno a uno y se tragó las islas.' },
  { from: 18.2, to: 21.4, text: 'Solo quedó una luz.' },
  { from: 21.8, to: 25.0, text: 'La de la última farolera.' },
  { from: 26.0, to: 30.6, text: 'Cada faro que encienda devolverá una isla a la luz.' },
];
const END = 36;
const TITLE_AT = 31;

const DUSK: SkyDef = { top: 0xfde6cc, mid: 0xf9bb9c, low: 0xee907f, sun: [0.78, 0.62] };
const NIGHT: SkyDef = { top: 0x0d1a33, mid: 0x1f3a63, low: 0x45648e, sun: [0.22, 0.82], tint: 0x7684b8 };
const DAWN: SkyDef = { top: 0xf3d7cf, mid: 0xf2b1a0, low: 0xf08f86, sun: [0.3, 0.42] };

interface Island {
  group: THREE.Group;
  base: number;
  light?: Decor;
  /** Momento en que se apaga su faro (en la escena B) */
  outAt: number;
  /** ¿Vuelve a subir al encender la farolera su faro? */
  returns?: boolean;
}

export interface StoryHost {
  sound(e: SoundEvent): void;
}

export class Story {
  private game: Game;
  private host: StoryHost;
  private el: HTMLElement;
  private line: HTMLElement;
  private title: HTMLElement;
  private done: (() => void) | null = null;
  private ending = false;

  constructor(game: Game, host: StoryHost, el: HTMLElement) {
    this.game = game;
    this.host = host;
    this.el = el;
    this.line = el.querySelector('.story-line')!;
    this.title = el.querySelector('.story-title')!;
    el.querySelector('.story-skip')!.addEventListener('click', () => this.skip());
  }

  get playing() { return !!this.done; }

  /** Reproduce la cinemática; se resuelve al acabar o al saltarla */
  play(): Promise<void> {
    if (this.done) return Promise.resolve();
    const scene = this.build();
    this.ending = false;
    this.line.textContent = '';
    this.line.classList.remove('show');
    this.title.classList.remove('show');
    this.el.classList.remove('out');
    this.game.startCinema(scene);
    return new Promise(resolve => (this.done = resolve));
  }

  /** Termina ya (con un fundido corto) */
  skip() {
    if (!this.done || this.ending) return;
    this.ending = true;
    this.el.classList.add('out');
    setTimeout(() => this.finish(), 600);
  }

  private finish() {
    this.game.endCinema();
    // Libera lo que es solo de la cinemática (no lo compartido ni la figura de la farolera)
    const keep = new Set<THREE.Object3D>();
    this.hero?.mesh.traverse(o => keep.add(o));
    const free = (r: { dispose(): void }) => { if (!SHARED.has(r) && r !== BOX) r.dispose(); };
    this.scene?.traverse(o => {
      if (keep.has(o) || !(o instanceof THREE.Mesh || o instanceof THREE.Sprite || o instanceof THREE.Points)) return;
      if (!(o instanceof THREE.Sprite)) free(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) free(m);
    });
    this.scene = null;
    this.hero = null;
    const d = this.done;
    this.done = null;
    d?.();
  }

  private scene: THREE.Scene | null = null;
  private hero: Hero | null = null;

  private build() {
    const scene = (this.scene = new THREE.Scene());
    const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 400);
    const env = new Environment();
    env.setFocus(new THREE.Vector3(0, 0, 0), 16);
    scene.add(env.root);

    // ---- El archipiélago ----
    const islands: Island[] = [
      { ...this.island(scene, -8, -4, 1, 3, 3, true), outAt: 10.6, returns: true },
      { ...this.island(scene, 7, -7, 2, 2, 3, true), outAt: 11.7 },
      { ...this.island(scene, -6, 7, 0, 3, 2, true), outAt: 12.8 },
      { ...this.island(scene, 9, 5, 1, 2, 2, true), outAt: 13.9 },
      { ...this.island(scene, -1, -13, 3, 3, 2, true), outAt: 14.6 },
    ];
    // La isla de la farolera: más alta, la niebla no llega a cubrirla
    const home = this.island(scene, 0, 0, 4, 3, 2, false);
    const homeLight = buildDecor({ type: 'lighthouse', at: [1, 5, 0] });
    home.group.add(homeLight.object);
    const homeIsland: Island = { ...home, light: homeLight, outAt: 15.6 };

    const graph = new PathGraph();
    graph.rebuild(home.blocks, 0);
    const hero = (this.hero = new Hero());
    hero.place(graph.get(-1, 4, 1)!);
    scene.add(hero.mesh);
    let igniteAt = Infinity;
    let walking = false;
    hero.onArrive = () => {
      igniteAt = clock;
      hero.celebrate();
      this.host.sound('ignite');
    };

    let clock = 0;
    const said = new Set<number>();
    const sky = new THREE.Color();
    const lerpSky = (a: SkyDef, b: SkyDef, k: number) => {
      ENV.uSkyTop.value.lerpColors(sky.set(a.top), new THREE.Color(b.top), k);
      ENV.uSkyMid.value.lerpColors(sky.set(a.mid), new THREE.Color(b.mid), k);
      ENV.uSkyLow.value.lerpColors(sky.set(a.low), new THREE.Color(b.low), k);
      ENV.uSun.value.set(a.sun[0] + (b.sun[0] - a.sun[0]) * k, a.sun[1] + (b.sun[1] - a.sun[1]) * k);
      ENV.uTint.value.lerpColors(sky.set(a.tint ?? 0xffffff), new THREE.Color(b.tint ?? 0xffffff), k);
    };
    const target = new THREE.Vector3();
    const camPos = (t: number) => {
      // Cada plano: ángulo, distancia, altura y punto al que mira
      if (t < 17) {
        const k = t / 17;
        target.set(0, 1.5 - k * 0.5, -1);
        return orbit(target, 0.55 + k * 0.6, 30 - k * 4, 13 - k * 2);
      }
      if (t < 24) {
        const k = ease((t - 17) / 7);
        target.set(-0.2, 5.0, 0.6);
        return orbit(target, 0.85 + k * 0.12, 7.5 - k * 2.6, 2.4 - k * 0.6);
      }
      const k = ease(Math.min(1, (t - 24) / 11));
      target.set(0.3, 5.4 + k * 0.4, 0.4 - k * 1.2);
      return orbit(target, 0.97 - k * 0.35, 4.9 + k * 13, 1.8 + k * 7.5);
    };

    const update = (dt: number, t: number) => {
      if (this.ending) dt *= 0.5;
      clock += dt;
      const c = clock;

      // Cielo: atardecer → noche → (al encender el faro) amanecer
      if (c < igniteAt) lerpSky(DUSK, NIGHT, smooth((c - 9) / 7));
      else lerpSky(NIGHT, DAWN, smooth((c - igniteAt) / 5));

      // Niebla: sube con la noche y baja al encender el faro
      const up = smooth((c - 10) / 6.5);
      const down = c < igniteAt ? 0 : smooth((c - igniteAt) / 5);
      ENV.uFogHigh.value = -1 + up * 4.4 - down * 5.2;
      ENV.uFogLow.value = ENV.uFogHigh.value - 3.6;

      // Faros que se apagan y islas que se hunden en la niebla
      for (const isl of [...islands, homeIsland]) {
        const lit = isl === homeIsland ? c < isl.outAt || c >= igniteAt : c < isl.outAt;
        isl.light?.update?.(dt, t, { lit, animate: true });
        if (c >= isl.outAt && !said.has(isl.outAt)) { said.add(isl.outAt); this.host.sound('tap'); }
        if (isl === homeIsland) continue;
        const sink = smooth((c - isl.outAt - 0.4) / 4) * 3.2;
        const rise = isl.returns && c >= igniteAt ? smooth((c - igniteAt - 1) / 4) * 3.2 : 0;
        isl.group.position.y = -(sink - rise);
      }
      if (c >= 9.6 && !said.has(-1)) { said.add(-1); this.host.sound('view'); }

      // La farolera echa a andar hacia su faro
      if (c >= 26 && !walking) {
        walking = true;
        hero.walkTo(graph, graph.get(0, 4, 0)!);
      }
      hero.update(dt, t, true);

      camera.position.copy(camPos(c));
      camera.lookAt(target);
      ENV.uFocus.value.copy(target);
      camera.getWorldDirection(ENV.uView.value).negate();
      ENV.uTime.value = t;
      env.update(t);

      this.subtitles(c);
      if (c >= END) this.skip();
    };

    return { scene, camera, update };
  }

  private shown = -1;
  private subtitles(c: number) {
    const i = LINES.findIndex(l => c >= l.from && c < l.to);
    if (i !== this.shown) {
      this.shown = i;
      if (i < 0) this.line.classList.remove('show');
      else {
        this.line.textContent = LINES[i].text;
        this.line.classList.remove('show');
        void this.line.offsetWidth;
        this.line.classList.add('show');
      }
    }
    this.title.classList.toggle('show', c >= TITLE_AT);
  }

  /**
   * Una isla flotante: plataforma de caminos, columnas de base, una roca por
   * debajo y (si se pide) un faro en una esquina. Devuelve sus bloques.
   */
  private island(scene: THREE.Scene, cx: number, cz: number, top: number, w: number, d: number, light: boolean) {
    const group = new THREE.Group();
    const blocks: Block[] = [];
    const x0 = cx - Math.floor(w / 2), z0 = cz;
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
      const x = x0 + i, z = z0 + j;
      const corner = i === w - 1 && j === 0;
      // La esquina del faro es de base (no se pisa); en la isla de la farolera también
      const kind = corner ? 'base' : 'path';
      const mesh = new THREE.Mesh(BOX, MAT[kind]);
      mesh.position.set(x + 0.5, top + 0.5, z + 0.5);
      group.add(mesh);
      blocks.push({ x, y: top, z, walk: kind === 'path', mesh });
      for (let y = top - 1; y >= top - 2; y--) {
        const col = new THREE.Mesh(BOX, MAT.base);
        col.position.set(x + 0.5, y + 0.5, z + 0.5);
        group.add(col);
        blocks.push({ x, y, z, walk: false, mesh: col });
      }
    }
    const rock = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.75, 2.6, 7), MAT.rock);
    rock.rotation.x = Math.PI;
    rock.position.set(x0 + w / 2, top - 3.3, z0 + d / 2);
    group.add(rock);
    let lighthouse: Decor | undefined;
    if (light) {
      lighthouse = buildDecor({ type: 'lighthouse', at: [x0 + w - 1, top + 1, z0] });
      group.add(lighthouse.object);
    }
    scene.add(group);
    return { group, base: top, light: lighthouse, blocks };
  }
}

const smooth = (k: number) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
const ease = smooth;

/** Cámara en órbita alrededor de un punto */
function orbit(target: THREE.Vector3, angle: number, dist: number, height: number) {
  return new THREE.Vector3(target.x + Math.cos(angle) * dist, target.y + height, target.z + Math.sin(angle) * dist);
}
