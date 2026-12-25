import * as THREE from 'three';
import { MAT, glowSprite } from '../world/materials';
import type { PathGraph, PathNode } from '../world/PathGraph';

interface Waypoint { p: THREE.Vector3; jump?: boolean; node?: PathNode }

const SPEED = 2.6; // casillas por segundo
/** Tamaño de la figura respecto al modelo (el modelo mide unas 0,75 casillas) */
const SCALE = 1.25;
const YAW_EULER = new THREE.Euler();

/** Piezas de la figura que se animan (mismos nombres que en el modelo de Blender) */
interface Parts {
  root: THREE.Object3D;
  cape: THREE.Object3D;
  head: THREE.Object3D;
  arm: THREE.Object3D;
  armL: THREE.Object3D;
  scarf: THREE.Object3D;
  lantern: THREE.Object3D;
  feet: THREE.Object3D[];
  footBase: THREE.Vector3[];
}

/** Materiales del modelo glTF → paleta del juego (por nombre de material) */
const PALETTE: Record<string, THREE.Material> = {
  cape: MAT.heroBody,
  trim: MAT.brass,
  skin: MAT.heroSkin,
  boots: MAT.heroBoots,
  glass: MAT.lantern,
  scarf: MAT.heroScarf,
  eye: MAT.heroEye,
  blush: MAT.heroBlush,
};

/** La farolera: capa larga, capucha con punta y un farol en la mano */
export class Hero {
  /** Modelo cargado de public/models/farolera.glb (si no, figura hecha por código) */
  static model: THREE.Object3D | null = null;

  readonly mesh = new THREE.Group();
  private body = new THREE.Group();
  private parts!: Parts;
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
  private offering = false;
  private offerK = 0;     // 0 brazo abajo, 1 farol en alto hacia el faro

  node!: PathNode;
  /** Destino pedido mientras caminaba: se recalcula al llegar a la siguiente casilla */
  pending: PathNode | null = null;
  onArrive?: (n: PathNode) => void;
  onBlocked?: () => void;
  /** Cada vez que pisa una casilla nueva */
  onStep?: (n: PathNode) => void;
  /** Cruza una unión imposible: salta entre dos puntos que se ven iguales */
  onIllusion?: (from: THREE.Vector3, to: THREE.Vector3) => void;

  /** Carga el modelo de Blender una sola vez; si falla, se queda la figura por código */
  static async loadModel(url: string): Promise<boolean> {
    try {
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      const gltf = await new GLTFLoader().loadAsync(url);
      gltf.scene.traverse(o => {
        if (o instanceof THREE.Mesh) {
          const name = (o.material as THREE.Material).name;
          (o.material as THREE.Material).dispose();
          o.material = PALETTE[name] ?? MAT.heroBody;
        }
      });
      Hero.model = gltf.scene.getObjectByName('Farolera') ?? gltf.scene;
      return true;
    } catch {
      return false;
    }
  }

  constructor() {
    // Sombra de contacto: un disco oscuro y suave bajo los pies
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.2 * SCALE, 20),
      new THREE.MeshBasicMaterial({ color: 0x5a2a2a, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.005;
    this.mesh.add(shadow, this.body);
    this.refreshFigure();
  }

  /** Pone el modelo de Blender si ya está cargado (o la figura por código) */
  refreshFigure() {
    if (this.parts) this.body.remove(this.parts.root);
    const root = Hero.model ? Hero.model.clone(true) : proceduralFigure();
    root.scale.setScalar(SCALE);
    const find = (name: string) => root.getObjectByName(name) ?? new THREE.Group();
    const feet = [find('FootL'), find('FootR')];
    this.parts = {
      root, cape: find('Cape'), head: find('Head'), arm: find('Arm'), lantern: find('Lantern'),
      armL: find('ArmL'), scarf: find('Scarf'),
      feet, footBase: feet.map(f => f.position.clone()),
    };
    // La luz del farol, dentro del cristal
    const glow = glowSprite(0xffb85c, 0.6, 0.95);
    glow.position.set(0, -0.125, 0);
    this.parts.lantern.add(glow);
    this.body.add(root);
  }

  get moving() { return this.queue.length > 0; }

  place(n: PathNode) {
    this.offering = false;
    this.node = n;
    this.mesh.position.copy(n.center);
  }

  stop() {
    this.queue.length = 0;
    this.pending = null;
  }

  /** Mira hacia un ángulo (0 = +z) sin animar el giro */
  face(yaw: number) {
    this.yaw = this.yawTarget = yaw;
    this.mesh.rotation.set(0, yaw, 0);
  }

  /**
   * Se vuelve hacia "target" y alza el farol hacia él (para pasarle la luz al
   * faro). Dura hasta que se llame a celebrate() o se mueva.
   */
  offer(target: THREE.Vector3) {
    const d = target.clone().sub(this.mesh.position);
    this.yawTarget = Math.atan2(d.x, d.z);
    this.offering = true;
  }

  /** Posición del farol en el mundo */
  lanternPosition(out = new THREE.Vector3()) {
    return this.parts.lantern.getWorldPosition(out).add(new THREE.Vector3(0, -0.12 * SCALE, 0));
  }

  /** Saltito de alegría con el farol en alto (al llegar al faro) */
  celebrate() {
    this.offering = false;
    this.cheer = 1.4;
  }

  walkTo(graph: PathGraph, target: PathNode): boolean {
    this.offering = false;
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
    // Si algo la ha girado desde fuera (viajar en una rueda y bajarse), adopta ese
    // giro. Al devolverla a la escena, Three.js puede expresar un giro de más de 90°
    // como «volteo en X y Z»: hay que leerlo entero, no solo rotation.y
    YAW_EULER.setFromQuaternion(this.mesh.quaternion, 'YXZ');
    const ext = Math.atan2(Math.sin(YAW_EULER.y - this.yaw), Math.cos(YAW_EULER.y - this.yaw));
    if (Math.abs(ext) > 1e-4) { this.yaw += ext; this.yawTarget += ext; }

    // Giro suave hacia donde camina (por el lado más corto)
    let d = this.yawTarget - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += animate ? d * Math.min(1, dt * 14) : d;
    this.mesh.rotation.set(0, this.yaw, 0);

    if (!animate) {
      this.body.position.y = 0;
      return;
    }
    const walking = this.queue.length > 0;
    this.walk += ((walking ? 1 : 0) - this.walk) * Math.min(1, dt * 8);
    this.phase += travelled * 9;
    const w = this.walk, s = Math.sin(this.phase);

    // Pasos: las botas se alternan y el cuerpo rebota un poco en cada una
    const { feet, footBase, cape, head, arm, armL, lantern, scarf } = this.parts;
    feet.forEach((f, i) => {
      const sign = i ? -1 : 1;
      f.position.z = footBase[i].z + sign * s * 0.07 * w;
      f.position.y = footBase[i].y + Math.max(0, sign * Math.cos(this.phase)) * 0.03 * w;
    });
    // La capa se mece al andar y vuela un poco hacia atrás
    cape.rotation.z = s * 0.05 * w;
    cape.rotation.x = -0.06 * w;
    // El brazo libre va al compás de los pasos; la bufanda ondea detrás
    armL.rotation.x = -s * 0.45 * w;
    scarf.rotation.x = -(0.35 * w + Math.sin(t * 9) * 0.08 * w + Math.sin(t * 1.7) * 0.05);
    scarf.rotation.z = Math.sin(t * 6.3) * 0.12 * w;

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
    head.rotation.y += (this.lookAt * idle - head.rotation.y) * Math.min(1, dt * 3);
    this.body.scale.y = 1 + Math.sin(t * 2.2) * 0.015 * idle;

    // Celebración: dos saltitos con el farol en alto
    let hop = 0, raise = 0;
    if (this.cheer > 0) {
      this.cheer = Math.max(0, this.cheer - dt);
      const k = 1 - this.cheer / 1.4;
      hop = Math.abs(Math.sin(k * Math.PI * 2)) * 0.18 * (1 - k * 0.5);
      raise = Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (this.cheer > 0.2 ? 1 : this.cheer / 0.2);
    }
    // Ofrecer la luz: el brazo sube por delante con el farol en alto y mira hacia arriba
    this.offerK += ((this.offering ? 1 : 0) - this.offerK) * Math.min(1, dt * 4);
    const o = this.offerK;
    head.rotation.x = -0.35 * o;
    cape.rotation.x += -0.08 * o;
    // El brazo levanta el farol; el farol sigue colgando hacia abajo
    arm.rotation.z = raise * 1.9;
    arm.rotation.x = -o * 1.95;
    armL.rotation.z = -raise * 1.4; // y el otro brazo también, de alegría
    lantern.rotation.z = -arm.rotation.z;
    lantern.rotation.x = this.swing * 0.5 + o * 1.95;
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

/**
 * Figura hecha por código con las mismas piezas que el modelo de Blender
 * (scripts/blender/farolera.py). Se usa mientras carga el modelo o si no carga.
 */
function proceduralFigure(): THREE.Object3D {
  const group = (name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const root = new THREE.Group();
  root.name = 'Farolera';
  const cape = group('Cape', root);
  mesh(new THREE.CylinderGeometry(0.075, 0.215, 0.5, 9), MAT.heroBody, cape, 0, 0.27, 0);
  mesh(new THREE.TorusGeometry(0.212, 0.014, 4, 9).rotateX(Math.PI / 2), MAT.brass, cape, 0, 0.03, 0);
  for (const [name, x] of [['FootL', -0.07], ['FootR', 0.07]] as const) {
    const f = mesh(new THREE.SphereGeometry(0.05, 8, 5).scale(1, 0.8, 1.35), MAT.heroBoots, root, x, 0.03, 0.03);
    f.name = name;
  }
  const head = group('Head', root, 0, 0.57, 0);
  mesh(new THREE.SphereGeometry(0.092, 10, 7), MAT.heroSkin, head, 0, -0.005, 0.035);
  mesh(new THREE.SphereGeometry(0.125, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62).rotateX(-0.5), MAT.heroBody, head, 0, 0.015, -0.02);
  mesh(new THREE.ConeGeometry(0.055, 0.17, 6).rotateX(-1.2), MAT.heroBody, head, 0, 0.06, -0.13);
  for (const x of [-0.034, 0.034]) mesh(new THREE.SphereGeometry(0.0145, 8, 5).scale(1, 1.25, 0.6), MAT.heroEye, head, x, 0.015, 0.122);
  const scarf = group('Scarf', root, 0, 0.49, -0.05);
  mesh(new THREE.TorusGeometry(0.072, 0.03, 5, 10).rotateX(Math.PI / 2), MAT.heroScarf, scarf, 0, 0.005, 0.05);
  mesh(new THREE.BoxGeometry(0.055, 0.018, 0.17).rotateX(-0.66), MAT.heroScarf, scarf, 0.045, -0.06, -0.08);
  const armL = group('ArmL', root, -0.1, 0.46, 0.02);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 6).rotateZ(-0.4), MAT.heroBody, armL, -0.028, -0.062, 0.018);
  mesh(new THREE.IcosahedronGeometry(0.031, 0), MAT.heroSkin, armL, -0.055, -0.125, 0.035);
  const arm = group('Arm', root, 0.1, 0.47, 0.02);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 6).rotateZ(0.8), MAT.heroBody, arm, 0.035, -0.055, 0.01);
  mesh(new THREE.IcosahedronGeometry(0.032, 0), MAT.heroSkin, arm, 0.07, -0.11, 0.02);
  const lantern = group('Lantern', arm, 0.07, -0.11, 0.02);
  mesh(new THREE.ConeGeometry(0.05, 0.035, 6), MAT.brass, lantern, 0, -0.07, 0);
  mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 6), MAT.lantern, lantern, 0, -0.125, 0);
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.018, 6), MAT.brass, lantern, 0, -0.174, 0);
  return root;
}
