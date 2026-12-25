import * as THREE from 'three';
import { topOf } from '../world/grid';
import { MAT, glowSprite } from '../world/materials';
import type { PathGraph, PathNode } from '../world/PathGraph';

interface Waypoint { p: THREE.Vector3; jump?: boolean; node?: PathNode }

const SPEED = 2.6; // casillas por segundo

/** Farolero con sombrero de ala ancha que camina por el grafo */
export class Hero {
  readonly mesh = new THREE.Group();
  private body = new THREE.Group();
  private queue: Waypoint[] = [];
  private graph: PathGraph | null = null;
  node!: PathNode;
  /** Destino pedido mientras caminaba: se recalcula al llegar a la siguiente casilla */
  pending: PathNode | null = null;
  onArrive?: (n: PathNode) => void;
  onBlocked?: () => void;
  /** Cada vez que pisa una casilla nueva */
  onStep?: () => void;

  constructor() {
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      this.body.add(m);
    };
    add(new THREE.CylinderGeometry(0.13, 0.2, 0.44, 16), MAT.heroBody, 0, 0.22, 0);
    add(new THREE.SphereGeometry(0.12, 16, 12), MAT.heroSkin, 0, 0.56, 0);
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24), MAT.rotor, 0, 0.64, 0);
    add(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 16), MAT.rotor, 0, 0.71, 0);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), MAT.heroBody, 0.2, 0.36, 0.04);
    add(new THREE.SphereGeometry(0.07, 12, 10), MAT.lantern, 0.2, 0.26, 0.04);
    const glow = glowSprite(0xffb85c, 0.55, 0.9);
    glow.position.set(0.2, 0.26, 0.04);
    this.body.add(glow);

    // Sombra de contacto: un disco oscuro y suave bajo los pies
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.2, 20),
      new THREE.MeshBasicMaterial({ color: 0x5a2a2a, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.005;
    this.mesh.add(shadow, this.body);
  }

  get moving() { return this.queue.length > 0; }

  place(n: PathNode) {
    this.node = n;
    this.mesh.position.copy(topOf(n));
  }

  stop() {
    this.queue.length = 0;
    this.pending = null;
  }

  walkTo(graph: PathGraph, target: PathNode): boolean {
    this.graph = graph;
    const steps = graph.findPath(this.node, target);
    if (!steps) { this.onBlocked?.(); return false; }
    this.queue.length = 0;
    for (const s of steps) {
      // Camina hasta el borde de A, salta al borde de B (mismo píxel en pantalla,
      // otra profundidad) y sigue hasta el centro de B. Con cámara ortográfica
      // el salto no se nota.
      const half = new THREE.Vector3(s.dx * 0.5, 0, s.dz * 0.5);
      this.queue.push(
        { p: topOf(s.from).add(half) },
        { p: topOf(s.to).sub(half), jump: true },
        { p: topOf(s.to), node: s.to },
      );
    }
    return true;
  }

  update(dt: number, t: number, animate: boolean) {
    const q = this.queue;
    let move = SPEED * dt;
    while (move > 0 && q.length) {
      const w = q[0];
      if (w.jump) { this.mesh.position.copy(w.p); q.shift(); continue; }
      const to = w.p.clone().sub(this.mesh.position);
      const dist = to.length();
      if (dist > 1e-4) this.mesh.rotation.y = Math.atan2(to.x, to.z);
      if (dist <= move) {
        this.mesh.position.copy(w.p);
        move -= dist;
        q.shift();
        if (w.node) this.arrive(w.node);
      } else {
        this.mesh.position.addScaledVector(to, move / dist);
        move = 0;
      }
    }
    this.body.position.y = q.length && animate ? Math.abs(Math.sin(t * 12)) * 0.04 : 0;
  }

  private arrive(n: PathNode) {
    this.node = n;
    this.onStep?.();
    if (this.pending && this.graph) {
      const target = this.pending;
      this.pending = null;
      this.queue.length = 0;
      this.walkTo(this.graph, target);
    } else if (!this.queue.length) {
      this.onArrive?.(n);
    }
  }
}
