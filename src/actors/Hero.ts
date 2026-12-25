import * as THREE from 'three';
import { MAT, glowSprite } from '../world/materials';
import type { PathGraph, PathNode } from '../world/PathGraph';

interface Waypoint { p: THREE.Vector3; jump?: boolean; node?: PathNode }

const SPEED = 2.6; // casillas por segundo

/** Farolero con sombrero de ala ancha que camina por el grafo */
export class Hero {
  readonly mesh = new THREE.Group();
  private body = new THREE.Group();
  private robe: THREE.Mesh;
  private headGroup = new THREE.Group();
  private lantern = new THREE.Group();
  private feet: THREE.Mesh[] = [];
  private queue: Waypoint[] = [];
  private graph: PathGraph | null = null;
  // Animación
  private phase = 0;        // avanza con la distancia recorrida
  private walk = 0;         // 0 quieto, 1 andando (suavizado)
  private yaw = 0;
  private yawTarget = 0;
  private swing = 0;        // balanceo del farol (con inercia)
  private swingVel = 0;
  private cheer = 0;        // segundos que quedan de celebración
  private lookAt = 0;       // hacia dónde mira la cabeza cuando está quieto
  private nextLook = 3;

  node!: PathNode;
  /** Destino pedido mientras caminaba: se recalcula al llegar a la siguiente casilla */
  pending: PathNode | null = null;
  onArrive?: (n: PathNode) => void;
  onBlocked?: () => void;
  /** Cada vez que pisa una casilla nueva */
  onStep?: (n: PathNode) => void;
  /** Cruza una unión imposible: salta entre dos puntos que se ven iguales */
  onIllusion?: (from: THREE.Vector3, to: THREE.Vector3) => void;

  constructor() {
    const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      parent.add(m);
      return m;
    };
    this.robe = mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.44, 16), MAT.heroBody, this.body, 0, 0.22, 0);
    for (const x of [-0.07, 0.07]) this.feet.push(mesh(new THREE.SphereGeometry(0.05, 10, 8), MAT.heroBody, this.body, x, 0.03, 0.02));

    // Cabeza y sombrero giran juntos
    this.headGroup.position.set(0, 0.56, 0);
    mesh(new THREE.SphereGeometry(0.12, 16, 12), MAT.heroSkin, this.headGroup, 0, 0, 0);
    mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24), MAT.rotor, this.headGroup, 0, 0.08, 0);
    mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.12, 16), MAT.rotor, this.headGroup, 0, 0.15, 0);
    this.body.add(this.headGroup);

    // Farol colgado de un palo: se balancea desde arriba
    this.lantern.position.set(0.2, 0.43, 0.04);
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), MAT.heroBody, this.lantern, 0, -0.07, 0);
    mesh(new THREE.SphereGeometry(0.07, 12, 10), MAT.lantern, this.lantern, 0, -0.17, 0);
    const glow = glowSprite(0xffb85c, 0.55, 0.9);
    glow.position.set(0, -0.17, 0);
    this.lantern.add(glow);
    this.body.add(this.lantern);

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
    this.mesh.position.copy(n.center);
  }

  stop() {
    this.queue.length = 0;
    this.pending = null;
  }

  /** Saltito de alegría con el farol en alto (al llegar al faro) */
  celebrate() {
    this.cheer = 1.4;
  }

  walkTo(graph: PathGraph, target: PathNode): boolean {
    this.graph = graph;
    const steps = graph.findPath(this.node, target);
    if (!steps) { this.onBlocked?.(); return false; }
    this.queue.length = 0;
    for (const s of steps) {
      // Camina hasta el borde de A, salta al borde de B (mismo píxel en pantalla,
      // otra profundidad) y sigue hasta el centro de B. Con cámara ortográfica
      // el salto no se nota. En escaleras el centro está a media altura: sube solo.
      this.queue.push(
        { p: s.exit.clone() },
        { p: s.enter.clone(), jump: true },
        { p: s.to.center.clone(), node: s.to },
      );
    }
    return true;
  }

  update(dt: number, t: number, animate: boolean) {
    const q = this.queue;
    let move = SPEED * dt;
    let travelled = 0;
    while (move > 0 && q.length) {
      const w = q[0];
      if (w.jump) {
        if (w.p.distanceToSquared(this.mesh.position) > 1e-6) this.onIllusion?.(this.mesh.position.clone(), w.p.clone());
        this.mesh.position.copy(w.p);
        q.shift();
        continue;
      }
      const to = w.p.clone().sub(this.mesh.position);
      const dist = to.length();
      if (Math.hypot(to.x, to.z) > 1e-4) this.yawTarget = Math.atan2(to.x, to.z);
      if (dist <= move) {
        this.mesh.position.copy(w.p);
        move -= dist;
        travelled += dist;
        q.shift();
        if (w.node) this.arrive(w.node);
      } else {
        this.mesh.position.addScaledVector(to, move / dist);
        travelled += move;
        move = 0;
      }
    }
    this.animateBody(dt, t, animate, travelled);
  }

  private animateBody(dt: number, t: number, animate: boolean, travelled: number) {
    // Giro suave hacia donde camina (por el lado más corto)
    let d = this.yawTarget - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += animate ? d * Math.min(1, dt * 14) : d;
    this.mesh.rotation.y = this.yaw;

    if (!animate) {
      this.body.position.y = 0;
      return;
    }
    const walking = this.queue.length > 0;
    this.walk += ((walking ? 1 : 0) - this.walk) * Math.min(1, dt * 8);
    this.phase += travelled * 9;
    const w = this.walk, s = Math.sin(this.phase);

    // Pasos: los pies se alternan y el cuerpo rebota un poco en cada uno
    this.feet[0].position.z = 0.02 + s * 0.07 * w;
    this.feet[1].position.z = 0.02 - s * 0.07 * w;
    this.feet[0].position.y = 0.03 + Math.max(0, Math.cos(this.phase)) * 0.03 * w;
    this.feet[1].position.y = 0.03 + Math.max(0, -Math.cos(this.phase)) * 0.03 * w;
    this.robe.rotation.z = s * 0.06 * w;

    // Farol: péndulo con inercia; al pararse sigue oscilando un poco
    const force = -this.swing * 60 - this.swingVel * 5 + s * 9 * w;
    this.swingVel += force * dt;
    this.swing += this.swingVel * dt;

    // Quieto: respira y de vez en cuando mira alrededor
    const idle = 1 - w;
    this.nextLook -= dt;
    if (this.nextLook <= 0) {
      this.lookAt = idle > 0.5 ? (Math.random() - 0.5) * 1.6 : 0;
      this.nextLook = 2.5 + Math.random() * 3;
    }
    const head = this.headGroup.rotation;
    head.y += (this.lookAt * idle - head.y) * Math.min(1, dt * 3);
    this.body.scale.y = 1 + Math.sin(t * 2.2) * 0.015 * idle;

    // Celebración: dos saltitos con el farol en alto
    let hop = 0, raise = 0;
    if (this.cheer > 0) {
      this.cheer = Math.max(0, this.cheer - dt);
      const k = 1 - this.cheer / 1.4;
      hop = Math.abs(Math.sin(k * Math.PI * 2)) * 0.18 * (1 - k * 0.5);
      raise = Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (this.cheer > 0.2 ? 1 : this.cheer / 0.2);
    }
    this.lantern.rotation.x = this.swing * 0.5;
    this.lantern.rotation.z = -raise * 2.2;
    this.lantern.position.y = 0.43 + raise * 0.18;
    this.body.position.y = Math.abs(s) * 0.04 * w + hop;
  }

  private arrive(n: PathNode) {
    this.node = n;
    this.onStep?.(n);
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
