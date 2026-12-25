import * as THREE from 'three';
import { glowSprite, share } from './materials';

interface Particle {
  obj: THREE.Object3D & { material: THREE.Material & { opacity: number } };
  vel: THREE.Vector3;
  age: number;
  life: number;
  size: [number, number];
  alpha: number;
  /** Frenado del movimiento (0 = ninguno) */
  drag: number;
  twinkle?: number;
}

const RING = share(new THREE.RingGeometry(0.34, 0.42, 40).rotateX(-Math.PI / 2));

/** Pequeños efectos: polvo al encajar piezas, anillos, destellos de las ilusiones */
export class Effects {
  readonly root = new THREE.Group();
  private ps: Particle[] = [];

  /** Polvo que sale de los bordes de un bloque al encajar */
  puff(at: THREE.Vector3, count = 6, color = 0xf6e2cf) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
      const s = glowSprite(color, 0.2, 0);
      s.position.set(at.x + Math.cos(a) * 0.45, at.y + 0.05, at.z + Math.sin(a) * 0.45);
      this.add(s, new THREE.Vector3(Math.cos(a) * 0.7, 0.35 + Math.random() * 0.25, Math.sin(a) * 0.7), {
        life: 0.6 + Math.random() * 0.3, size: [0.25, 0.6], alpha: 0.6, drag: 3,
      });
    }
  }

  /** Anillo que se expande sobre una superficie */
  ring(at: THREE.Vector3, color = 0xffd08a, scale = 1) {
    const m = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
    m.position.copy(at).setY(at.y + 0.02);
    m.renderOrder = 4;
    this.add(m, new THREE.Vector3(), { life: 0.8, size: [0.5 * scale, 2 * scale], alpha: 0.85, drag: 0 });
  }

  /** Chispas doradas que suben: se cruza una ilusión o se llega al faro */
  sparkle(at: THREE.Vector3, count = 8, color = 0xffd27a, spread = 0.35) {
    for (let i = 0; i < count; i++) {
      const s = glowSprite(color, 0.18, 0);
      s.position.set(at.x + (Math.random() - 0.5) * spread * 2, at.y + Math.random() * 0.3, at.z + (Math.random() - 0.5) * spread * 2);
      this.add(s, new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.3), {
        life: 0.9 + Math.random() * 0.6, size: [0.22, 0.08], alpha: 1, drag: 1.2, twinkle: Math.random() * 6,
      });
    }
  }

  update(dt: number) {
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i];
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.obj.removeFromParent();
        p.obj.material.dispose();
        this.ps.splice(i, 1);
        continue;
      }
      p.obj.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.max(0, 1 - p.drag * dt));
      p.obj.scale.setScalar(p.size[0] + (p.size[1] - p.size[0]) * easeOut(k));
      // Aparece rápido y se apaga despacio
      let a = p.alpha * Math.min(1, k * 8) * (1 - k) ** 1.5;
      if (p.twinkle !== undefined) a *= 0.6 + 0.4 * Math.sin(p.age * 18 + p.twinkle);
      p.obj.material.opacity = a;
    }
  }

  clear() {
    for (const p of this.ps) { p.obj.removeFromParent(); p.obj.material.dispose(); }
    this.ps = [];
  }

  private add(obj: Particle['obj'], vel: THREE.Vector3, o: Omit<Particle, 'obj' | 'vel' | 'age'>) {
    this.root.add(obj);
    this.ps.push({ obj, vel, age: 0, ...o });
  }
}

const easeOut = (k: number) => 1 - (1 - k) ** 3;
