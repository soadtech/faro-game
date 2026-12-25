import * as THREE from 'three';
import type { Game } from '../core/Game';
import { Rotor } from '../world/Rotor';
import { Slider } from '../world/Slider';
import { Lamp, Mirror } from '../world/Light';
import type { Mechanism } from '../world/Mechanism';

type Kind = 'walk' | 'rotor' | 'slider' | 'button' | 'view' | 'lamp' | 'mirror';

const TEXT: Record<Kind, string> = {
  walk: 'Toca un camino para andar hasta allí.',
  rotor: 'Arrastra la manivela en círculo para girar la plataforma.',
  slider: 'Arrastra el asa a lo largo del raíl para mover la plataforma.',
  button: 'Pisa el botón: mueve una pieza a distancia.',
  view: 'Arrastra sobre el cielo para girar la vista.',
  lamp: 'Toca el foco para girarlo: el cristal que ilumina se vuelve sólido.',
  mirror: 'Toca el espejo para girarlo y desviar la luz hacia otro lado.',
};
const ORDER: Kind[] = ['walk', 'rotor', 'slider', 'button', 'view', 'lamp', 'mirror'];
/** Qué pieza enseña cada gesto de arrastre */
const PIECE: Partial<Record<Kind, (m: Mechanism) => boolean>> = {
  rotor: m => m instanceof Rotor,
  slider: m => m instanceof Slider,
  lamp: m => m instanceof Lamp,
  mirror: m => m instanceof Mirror,
};
const STORE = 'faro.tutorial';
const CYCLE = 2.2; // segundos que dura cada repetición del gesto

export interface TutorialHost {
  tip(text: string, ms?: number): void;
  /** ¿Se está jugando ahora (sin menús ni intro)? */
  playing(): boolean;
}

/**
 * La primera vez que aparece cada mecánica, una mano animada enseña el gesto.
 * Desaparece en cuanto el jugador lo hace, y no vuelve a salir.
 */
export class Tutorial {
  private seen = new Set<Kind>();
  private hand: HTMLElement;
  private kind: Kind | null = null;
  private t = 0;
  private last = 0;
  private raf = 0;
  private timer = 0;
  private done: (() => boolean) | null = null;
  private pose: ((k: number) => { x: number; y: number; down: boolean } | null) | null = null;
  private game: Game;
  private host: TutorialHost;

  constructor(game: Game, host: TutorialHost) {
    this.game = game;
    this.host = host;
    try { for (const k of JSON.parse(localStorage.getItem(STORE) ?? '[]')) this.seen.add(k); } catch { /* sin almacenamiento */ }
    this.hand = document.createElement('div');
    this.hand.id = 'hand';
    this.hand.setAttribute('aria-hidden', 'true');
    this.hand.innerHTML = `<span class="ripple"></span><svg viewBox="0 0 24 24"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v4.5a6.5 6.5 0 0 1-6.5 6.5h-.7a6 6 0 0 1-4.7-2.3L4.3 15a1.6 1.6 0 0 1 2.4-2.1L9 15"/></svg>`;
    document.getElementById('stage')!.append(this.hand);
  }

  /** Vuelve a enseñar todos los gestos */
  reset() {
    this.seen.clear();
    this.save();
  }

  /** Al empezar un nivel: si tiene una mecánica nueva, la enseña tras el rótulo */
  begin(delay = 2400) {
    this.stop();
    this.timer = window.setTimeout(() => this.next(), delay);
  }

  stop() {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.raf);
    this.kind = null;
    this.hand.classList.remove('show');
  }

  private save() {
    try { localStorage.setItem(STORE, JSON.stringify([...this.seen])); } catch { /* sin almacenamiento */ }
  }

  private next() {
    const lv = this.game.currentLevelObject;
    const def = lv.def;
    const free = lv.mechs.filter(m => !m.locked);
    const has: Record<Kind, boolean> = {
      walk: this.game.currentLevel === 0,
      rotor: free.some(m => m instanceof Rotor),
      slider: free.some(m => m instanceof Slider),
      lamp: free.some(m => m instanceof Lamp),
      mirror: free.some(m => m instanceof Mirror),
      button: !!def.buttons?.length,
      view: !!def.rotateView,
    };
    const kind = ORDER.find(k => has[k] && !this.seen.has(k));
    if (!kind || this.game.snapshot().won) return;
    if (!this.setup(kind)) return;
    this.kind = kind;
    this.t = 0;
    this.last = performance.now();
    this.host.tip(TEXT[kind], 6000);
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Prepara el gesto y la condición que lo da por aprendido */
  private setup(kind: Kind): boolean {
    const g = this.game, lv = g.currentLevelObject;
    const heroKey = () => g.snapshot().hero.join();
    const startHero = heroKey();
    const states = () => lv.mechs.map(m => m.state).join();
    const startStates = states();
    const startView = lv.view;
    const ease = (k: number) => k * k * (3 - 2 * k);

    switch (kind) {
      case 'walk': {
        // Una casilla a dos o tres pasos del personaje
        const from = lv.graph.get(...g.snapshot().hero);
        if (!from) return false;
        const dist = new Map([[from, 0]]);
        const q = [from];
        while (q.length) {
          const n = q.shift()!;
          for (const { to } of n.links) if (!dist.has(to)) { dist.set(to, dist.get(n)! + 1); q.push(to); }
        }
        const target = [...dist].filter(([, d]) => d >= 1 && d <= 3).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (!target) return false;
        this.pose = k => tap(g.screenOf(target.center), k);
        this.done = () => heroKey() !== startHero;
        return true;
      }
      case 'rotor': case 'slider': case 'lamp': case 'mirror': {
        const m = lv.mechs.find(x => !x.locked && PIECE[kind]!(x));
        if (!m?.knobs[0]) return false;
        const knob = () => m.knobs[0].getWorldPosition(new THREE.Vector3());
        if (!(m instanceof Slider)) {
          this.pose = k => {
            const c = g.screenOf(m.center()), p = g.screenOf(knob());
            const a0 = Math.atan2(p.y - c.y, p.x - c.x), r = Math.hypot(p.x - c.x, p.y - c.y);
            const a = a0 - ease(phase(k, 0.25, 0.8)) * 1.1;
            return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, down: k > 0.2 && k < 0.85 };
          };
        } else {
          const s = m as Slider;
          this.pose = k => {
            const p0 = g.screenOf(knob()), p1 = g.screenOf(knob().add(s.axis.clone().multiplyScalar(s.state > 0 ? -1 : 1)));
            const e = ease(phase(k, 0.25, 0.8));
            return { x: p0.x + (p1.x - p0.x) * e, y: p0.y + (p1.y - p0.y) * e, down: k > 0.2 && k < 0.85 };
          };
        }
        this.done = () => states() !== startStates;
        return true;
      }
      case 'button': {
        const b = lv.def.buttons![0];
        const node = lv.graph.get(...b.at);
        if (!node) return false;
        this.pose = k => tap(g.screenOf(node.center), k);
        this.done = () => states() !== startStates || heroKey() === b.at.join();
        return true;
      }
      case 'view':
        this.pose = k => {
          const w = innerWidth, e = ease(phase(k, 0.25, 0.8));
          return { x: w * (0.38 + 0.24 * e), y: innerHeight * 0.2, down: k > 0.2 && k < 0.85 };
        };
        this.done = () => lv.view !== startView || this.game.currentLevelObject !== lv;
        return true;
    }
  }

  private frame = (now: number) => {
    if (!this.kind) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (this.done?.()) {
      this.seen.add(this.kind);
      this.save();
      this.stop();
      this.host.tip('');
      // Si el nivel tiene otra mecánica nueva, se enseña después
      this.timer = window.setTimeout(() => this.next(), 1500);
      return;
    }
    const playing = this.host.playing();
    if (playing) this.t += dt;
    const pose = playing ? this.pose?.((this.t % CYCLE) / CYCLE) : null;
    this.hand.classList.toggle('show', !!pose);
    if (pose) {
      this.hand.style.transform = `translate(${pose.x}px, ${pose.y}px)`;
      this.hand.classList.toggle('down', pose.down);
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}

/** k recorrido entre a y b, de 0 a 1 */
const phase = (k: number, a: number, b: number) => Math.min(1, Math.max(0, (k - a) / (b - a)));

/** Gesto de tocar: la mano llega, pulsa y se aparta */
function tap(p: { x: number; y: number }, k: number) {
  const off = (1 - phase(k, 0, 0.3)) * 26;
  return { x: p.x + off * 0.6, y: p.y + off, down: k > 0.35 && k < 0.6 };
}
