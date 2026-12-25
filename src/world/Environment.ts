import * as THREE from 'three';
import { ENV, MAT, SKY_GLSL } from './materials';

const ISO = new THREE.Vector3(1, 1, 1).normalize();
const SCREEN_RIGHT = new THREE.Vector3(1, 0, -1).normalize();
const SCREEN_UP = new THREE.Vector3(-1, 2, -1).normalize();
const PUFF = new THREE.IcosahedronGeometry(1, 1);

/** Generador aleatorio con semilla: el decorado sale igual cada vez */
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Drifter { obj: THREE.Object3D; x: number; y: number; speed: number; phase: number }
interface Bird { g: THREE.Group; l: THREE.Object3D; r: THREE.Object3D; radius: number; height: number; speed: number; phase: number }

/** Cielo, mar de nubes, islas lejanas, motas de luz y pájaros */
export class Environment {
  readonly root = new THREE.Group();
  private scenery = new THREE.Group();
  /** Lo lejano: gira con la cámara para quedar siempre detrás del nivel */
  private far = new THREE.Group();
  private drifters: Drifter[] = [];
  private birds: Bird[] = [];
  private motes: THREE.Points | null = null;
  private center = new THREE.Vector3();

  constructor() {
    this.root.add(this.makeSky(), this.scenery);
    for (let i = 0; i < 3; i++) this.birds.push(this.makeBird(i));
  }

  /** Recoloca el decorado alrededor del nivel */
  /**
   * "cells": bloques del nivel. Las nubes se colocan donde no atraviesen ninguna
   * columna: al ir y venir, una nube metida en una columna hace que su base
   * parezca latir.
   */
  setFocus(center: THREE.Vector3, radius: number, cells: readonly { x: number; y: number; z: number }[] = []) {
    this.center.copy(center);
    this.scenery.clear();
    this.far.clear();
    this.far.position.copy(center);
    this.scenery.add(this.far);
    this.drifters = [];
    const rnd = mulberry32(7);

    // Columnas: para cada (x, z), el bloque más bajo
    const lowest = new Map<string, { x: number; z: number; y: number }>();
    for (const c of cells) {
      const k = `${c.x},${c.z}`, prev = lowest.get(k);
      if (!prev || c.y < prev.y) lowest.set(k, { x: c.x + 0.5, z: c.z + 0.5, y: c.y });
    }
    /** ¿Una nube de este tamaño, en p, tocaría alguna columna (contando su vaivén)? */
    const hits = (p: THREE.Vector3, size: number) => {
      const hx = size * 2.2 + 0.6 + 0.7, hz = size * 1.8 + 0.7, top = p.y + size * 0.8;
      for (const c of lowest.values()) {
        if (c.y < top && Math.abs(c.x - p.x) < hx && Math.abs(c.z - p.z) < hz) return true;
      }
      return false;
    };

    // Mar de nubes alrededor de la base de las columnas (sin atravesarlas)
    for (let i = 0; i < 16; i++) {
      const size = 0.7 + rnd() * 0.8, y = -0.8 - rnd() * 1.8;
      for (let tries = 0; tries < 14; tries++) {
        const a = rnd() * Math.PI * 2, r = radius * (0.4 + rnd() * 0.9) + tries * 0.35;
        const p = new THREE.Vector3(center.x + Math.cos(a) * r, y, center.z + Math.sin(a) * r);
        if (hits(p, size)) continue;
        this.cloud(rnd, p, size);
        break;
      }
    }
    // Nubes y islas lejanas, detrás del nivel (la perspectiva aérea las aclara)
    const far = (a: number, b: number, back: number) =>
      new THREE.Vector3().addScaledVector(SCREEN_RIGHT, a).addScaledVector(SCREEN_UP, b).addScaledVector(ISO, -back);
    for (let i = 0; i < 7; i++) this.cloud(rnd, far((rnd() - 0.5) * 30, (rnd() - 0.2) * 10, 14 + rnd() * 10), 1.4 + rnd() * 1.4, this.far);
    for (const [a, b, s] of [[-8, -1.5, 1.1], [8.5, 1.5, 0.9], [-3.5, 5.5, 0.7]]) this.island(far(a, b, 18), s);

    this.makeMotes(radius);
  }

  update(t: number) {
    for (const d of this.drifters) {
      d.obj.position.x = d.x + Math.sin(t * d.speed + d.phase) * 0.6;
      d.obj.position.y = d.y + Math.sin(t * d.speed * 1.7 + d.phase) * 0.08;
    }
    for (const b of this.birds) {
      const a = t * b.speed + b.phase;
      b.g.position.set(this.center.x + Math.cos(a) * b.radius, this.center.y + b.height + Math.sin(t + b.phase) * 0.2, this.center.z + Math.sin(a) * b.radius);
      b.g.rotation.y = -a;
      const flap = Math.sin(t * 9 + b.phase * 3) * 0.6;
      b.l.rotation.z = flap;
      b.r.rotation.z = -flap;
    }
  }

  private makeSky() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...ENV },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.9999, 1.0); }',
      fragmentShader: `${SKY_GLSL}
void main() {
  gl_FragColor = vec4(skyColor(gl_FragCoord.xy), 1.0);
  #include <colorspace_fragment>
}`,
      depthTest: false,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(geo, mat);
    sky.frustumCulled = false;
    sky.renderOrder = -1000;
    return sky;
  }

  /** Giro de la cámara: lo lejano la acompaña */
  setYaw(yaw: number) {
    this.far.rotation.y = yaw;
  }

  private cloud(rnd: () => number, pos: THREE.Vector3, size: number, parent: THREE.Object3D = this.scenery) {
    const g = new THREE.Group();
    const n = 5 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(PUFF, MAT.cloud);
      const s = size * (0.45 + rnd() * 0.55);
      p.scale.set(s, s * 0.75, s);
      p.position.set((rnd() - 0.5) * size * 2.4, (rnd() - 0.3) * size * 0.4, (rnd() - 0.5) * size * 1.6);
      g.add(p);
    }
    g.position.copy(pos);
    parent.add(g);
    this.drifters.push({ obj: g, x: pos.x, y: pos.y, speed: 0.08 + rnd() * 0.1, phase: rnd() * 6 });
  }

  private island(pos: THREE.Vector3, s: number) {
    const g = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number, rx = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.y = y;
      m.rotation.x = rx;
      g.add(m);
    };
    add(new THREE.ConeGeometry(1.3, 2.6, 7), MAT.rock, -1.3, Math.PI);
    add(new THREE.CylinderGeometry(1.3, 1.3, 0.2, 7), MAT.path, 0.1);
    add(new THREE.BoxGeometry(0.6, 1.6, 0.6), MAT.path, 1);
    add(new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.dome, 1.8);
    g.position.copy(pos);
    g.scale.setScalar(s);
    this.far.add(g);
  }

  private makeMotes(radius: number) {
    const N = 80, rnd = mulberry32(3);
    const pos: number[] = [], phase: number[] = [];
    for (let i = 0; i < N; i++) {
      pos.push(this.center.x + (rnd() - 0.5) * radius * 2.4, rnd() * 9, this.center.z + (rnd() - 0.5) * radius * 2.4);
      phase.push(rnd() * Math.PI * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: ENV.uTime, uPx: ENV.uPx },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uPx;
        attribute float aPhase;
        varying float vA;
        void main() {
          vec3 p = position;
          p.y = mod(p.y + uTime * 0.18, 9.0) - 1.5;
          p.x += sin(uTime * 0.5 + aPhase) * 0.3;
          vA = 0.5 + 0.5 * sin(uTime * 1.3 + aPhase * 3.0);
          gl_PointSize = (3.0 + 2.5 * vA) * uPx;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(1.0, 0.93, 0.78, smoothstep(0.5, 0.0, d) * (0.25 + 0.45 * vA));
          #include <colorspace_fragment>
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.motes = new THREE.Points(geo, mat);
    this.motes.frustumCulled = false;
    this.scenery.add(this.motes);
  }

  private makeBird(i: number): Bird {
    const g = new THREE.Group();
    const wing = (side: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.07, 0, 0, -0.07, side * 0.32, 0.02, -0.03], 3));
      geo.computeVertexNormals();
      const pivot = new THREE.Group();
      pivot.add(new THREE.Mesh(geo, MAT.bird));
      g.add(pivot);
      return pivot;
    };
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), MAT.bird);
    body.scale.z = 2.2;
    g.add(body);
    this.root.add(g);
    return { g, l: wing(-1), r: wing(1), radius: 3.2 + i * 1.3, height: 4.5 + i * 0.7, speed: 0.32 + i * 0.07, phase: i * 2.1 };
  }
}
