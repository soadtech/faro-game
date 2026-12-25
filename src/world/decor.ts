import * as THREE from 'three';
import type { DecorDef, Vec3 } from '../types';
import { MAT, facet, glowSprite, share } from './materials';

/** Pieza decorativa: no se camina ni se toca, solo se ve */
export interface Decor {
  object: THREE.Object3D;
  /** Puntos extra que la cámara debe encuadrar */
  points: THREE.Vector3[];
  update?(dt: number, t: number, s: { lit: boolean; animate: boolean }): void;
}

/** Bloque con un arco semicircular abierto por debajo */
const ARCH_GEO = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0, 1);
  s.lineTo(1, 1);
  s.lineTo(1, 0);
  s.lineTo(0.9, 0);
  s.absarc(0.5, 0, 0.4, 0, Math.PI, false);
  s.lineTo(0, 0);
  return share(new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 18 }));
})();

/** Ventana con remate de medio punto */
const WINDOW_GEO = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.13, 0);
  s.lineTo(0.13, 0);
  s.lineTo(0.13, 0.28);
  s.absarc(0, 0.28, 0.13, 0, Math.PI, false);
  s.lineTo(-0.13, 0);
  return share(new THREE.ShapeGeometry(s, 12));
})();

const BAND_GEO = share(new THREE.BoxGeometry(1.1, 0.1, 1.1));

export function buildDecor(def: DecorDef): Decor {
  switch (def.type) {
    case 'arch': return arch(def.at, def.span);
    case 'window': return windowPane(def.at, def.face, !!def.lit);
    case 'band': return band(def.at);
    case 'dome': return dome(def.at);
    case 'spire': return spire(def.at);
    case 'lighthouse': return lighthouse(def.at, def.scale ?? 1);
  }
}

function arch([x, y, z]: Vec3, span: 'x' | 'z'): Decor {
  const m = new THREE.Mesh(ARCH_GEO, MAT.base);
  if (span === 'x') m.position.set(x, y, z);
  else { m.position.set(x + 1, y, z); m.rotation.y = -Math.PI / 2; }
  return { object: m, points: [] };
}

function windowPane([x, y, z]: Vec3, face: 'x' | 'z', lit: boolean): Decor {
  const m = new THREE.Mesh(WINDOW_GEO, lit ? MAT.windowLit : MAT.window);
  if (face === 'x') { m.position.set(x + 1.005, y + 0.28, z + 0.5); m.rotation.y = Math.PI / 2; }
  else m.position.set(x + 0.5, y + 0.28, z + 1.005);
  return { object: m, points: [] };
}

function band([x, y, z]: Vec3): Decor {
  const m = new THREE.Mesh(BAND_GEO, MAT.trim);
  // Un pelo por debajo de la cara de arriba del bloque: si coinciden, las dos caras
  // se pelean por pintarse delante y parpadean (sobre todo en el móvil)
  m.position.set(x + 0.5, y + 0.94, z + 0.5);
  return { object: m, points: [] };
}

function dome([x, y, z]: Vec3): Decor {
  const g = new THREE.Group();
  g.position.set(x + 0.5, y, z + 0.5);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, py: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = py;
    g.add(m);
  };
  add(new THREE.CylinderGeometry(0.42, 0.44, 0.18, 16), MAT.trim, 0.09);
  add(new THREE.SphereGeometry(0.42, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.dome, 0.18);
  add(new THREE.ConeGeometry(0.05, 0.4, 8), MAT.trim, 0.8);
  add(new THREE.SphereGeometry(0.06, 10, 8), MAT.knob, 1.03);
  return { object: g, points: [new THREE.Vector3(x + 0.5, y + 1.1, z + 0.5)] };
}

/** Aguja: cuerpo octogonal con cornisa, tejado alto y puntiagudo y un banderín */
function spire([x, y, z]: Vec3): Decor {
  const g = new THREE.Group();
  g.position.set(x + 0.5, y, z + 0.5);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, py: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = py;
    g.add(m);
    return m;
  };
  add(new THREE.CylinderGeometry(0.34, 0.38, 0.62, 8), MAT.trim, 0.31);
  add(new THREE.CylinderGeometry(0.42, 0.42, 0.07, 8), MAT.trim, 0.66);
  add(new THREE.ConeGeometry(0.4, 1.15, 8), MAT.dome, 1.27);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6), MAT.wheel, 2.0);
  const flag = add(new THREE.PlaneGeometry(0.2, 0.11).translate(0.1, 0, 0), MAT.flag, 2.1);
  flag.rotation.y = -Math.PI / 4;
  const win = new THREE.Mesh(WINDOW_GEO, MAT.windowLit);
  win.scale.setScalar(0.8);
  win.position.set(0, 0.18, 0.36);
  g.add(win);
  return { object: g, points: [new THREE.Vector3(x + 0.5, y + 2.2, z + 0.5)] };
}

/** El faro: se enciende y barre el cielo con su luz al completar el nivel */
function lighthouse([x, y, z]: Vec3, scale = 1): Decor {
  const g = new THREE.Group();
  g.position.set(x + 0.5, y, z + 0.5);
  g.scale.setScalar(scale);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, py: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = py;
    g.add(m);
    return m;
  };

  add(new THREE.CylinderGeometry(0.5, 0.56, 0.2, 12), MAT.trim, 0.1);
  for (let i = 0; i < 4; i++) {
    const rb = 0.44 - i * 0.025, rt = 0.44 - (i + 1) * 0.025;
    add(new THREE.CylinderGeometry(rt, rb, 0.5, 12), i % 2 ? MAT.rotor : MAT.trim, 0.45 + i * 0.5);
  }
  add(new THREE.CylinderGeometry(0.52, 0.46, 0.08, 16), MAT.trim, 2.24);
  add(new THREE.TorusGeometry(0.47, 0.022, 6, 28), MAT.wheel, 2.42).rotation.x = Math.PI / 2;
  const glass = facet(0xfff0c8, { emissive: 0x402a00 });
  add(new THREE.CylinderGeometry(0.26, 0.26, 0.38, 8), glass, 2.47);
  add(new THREE.ConeGeometry(0.38, 0.36, 8), MAT.dome, 2.84);
  add(new THREE.SphereGeometry(0.06, 10, 8), MAT.knob, 3.06);

  const door = new THREE.Mesh(WINDOW_GEO, MAT.window);
  door.scale.setScalar(1.5);
  door.rotation.y = Math.PI / 2;
  door.position.set(0.445, 0.2, 0);
  g.add(door);

  const glow = glowSprite(0xffc46b, 1.3, 0.7);
  glow.position.y = 2.47;
  g.add(glow);

  // Haces de luz: conos abiertos que se desvanecen hacia fuera
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0xffd89a) }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        gl_FragColor = vec4(uColor, uAlpha * pow(vUv.y, 1.6));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamGeo = new THREE.CylinderGeometry(0.05, 0.7, 5, 20, 1, true).translate(0, -2.5, 0).rotateZ(Math.PI / 2);
  const beams = new THREE.Group();
  beams.position.y = 2.47;
  for (const a of [0, Math.PI]) {
    const b = new THREE.Mesh(beamGeo, beamMat);
    b.rotation.y = a;
    beams.add(b);
  }
  beams.visible = false;
  g.add(beams);

  let light = 0;
  return {
    object: g,
    points: [-0.6, 0.6].map(d => new THREE.Vector3(x + 0.5 + d * scale, y + 3.2 * scale, z + 0.5 - d * scale)),
    update(dt, t, { lit, animate }) {
      light += ((lit ? 1 : 0) - light) * Math.min(1, dt * 2);
      beamMat.uniforms.uAlpha.value = 0.5 * light;
      beams.visible = light > 0.01;
      if (animate) beams.rotation.y += dt * 0.9;
      glow.scale.setScalar(1.3 + light * 2.2 + (animate ? Math.sin(t * 3) * 0.08 : 0));
      glass.uniforms.uEmissive.value.setRGB(0.25 + 0.6 * light, 0.16 + 0.4 * light, 0.02 + 0.1 * light);
    },
  };
}
