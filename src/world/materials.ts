import * as THREE from 'three';
import type { SkyDef } from '../types';

/**
 * Uniforms compartidos por todos los materiales: cielo, niebla y cámara.
 * Se comparten por referencia, así que cambiarlos aquí afecta a toda la escena.
 */
export const ENV = {
  uRes: { value: new THREE.Vector2(1, 1) },
  uPx: { value: 1 },
  uTime: { value: 0 },
  uSkyTop: { value: new THREE.Color(0xfde6cc) },
  uSkyMid: { value: new THREE.Color(0xf9bb9c) },
  uSkyLow: { value: new THREE.Color(0xee907f) },
  uSun: { value: new THREE.Vector2(0.8, 0.76) },
  /** Por debajo de uFogHigh las piezas se funden con el cielo; en uFogLow ya no se ven */
  uFogHigh: { value: -0.3 },
  uFogLow: { value: -3.8 },
  uFocus: { value: new THREE.Vector3() },
  uView: { value: new THREE.Vector3(1, 1, 1).normalize() },
  uTint: { value: new THREE.Color(1, 1, 1) },
};

export const DEFAULT_SKY: SkyDef = { top: 0xfde6cc, mid: 0xf9bb9c, low: 0xee907f, sun: [0.8, 0.76] };

/**
 * Para lo que se dibuja pegado al suelo (sombra de la farolera, anillos): se pinta
 * siempre por encima de la cara en la que se apoya. Sin esto, con la poca precisión
 * de profundidad de algunos móviles, el suelo lo tapa a ratos y parpadea al mover
 * la cámara.
 */
export function decal<T extends THREE.Material>(m: T): T {
  m.depthWrite = false;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -8;
  return m;
}

/** Cambia el cielo de toda la escena (la niebla lo sigue sola) */
export function applySky(s: SkyDef = DEFAULT_SKY) {
  ENV.uSkyTop.value.set(s.top);
  ENV.uSkyMid.value.set(s.mid);
  ENV.uSkyLow.value.set(s.low);
  ENV.uSun.value.set(...s.sun);
  ENV.uTint.value.set(s.tint ?? 0xffffff);
}

/** Color del cielo en un píxel de pantalla. Lo usan el fondo y la niebla, por eso encajan. */
export const SKY_GLSL = /* glsl */ `
uniform vec2 uRes;
uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uSkyLow;
uniform vec2 uSun;
vec3 skyColor(vec2 frag) {
  vec2 uv = frag / uRes;
  vec3 c = mix(uSkyLow, uSkyMid, smoothstep(0.0, 0.5, uv.y));
  c = mix(c, uSkyTop, smoothstep(0.5, 1.0, uv.y));
  vec2 d = (uv - uSun) * vec2(uRes.x / uRes.y, 1.0);
  float r = length(d);
  c += vec3(1.0, 0.8, 0.5) * exp(-r * 5.0) * 0.3;
  c = mix(c, vec3(1.0, 0.96, 0.86), smoothstep(0.062, 0.056, r));
  return c;
}
`;

const FACET_VERT = /* glsl */ `
varying vec3 vN;
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const FACET_FRAG = /* glsl */ `
${SKY_GLSL}
uniform vec3 uTop;
uniform vec3 uX;
uniform vec3 uZ;
uniform vec3 uEmissive;
uniform vec3 uTint;
uniform float uFogHigh;
uniform float uFogLow;
uniform vec3 uFocus;
uniform vec3 uView;
varying vec3 vN;
varying vec3 vW;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  // Un color por orientación de cara: arriba claro, laterales en dos tonos
  float wt = max(n.y, 0.0), wx = abs(n.x), wz = abs(n.z), wb = max(-n.y, 0.0);
  vec3 c = (uTop * wt + uX * wx + uZ * wz + uZ * 0.75 * wb) / (wt + wx + wz + wb + 1e-4);
  // Lo bajo, algo más oscuro: da volumen a las columnas
  c *= mix(0.88, 1.04, smoothstep(-3.0, 5.0, vW.y)) * uTint;
  c += uEmissive;
  // Niebla de altura (se disuelve hacia abajo) y perspectiva aérea (lo lejano se aclara)
  float h = smoothstep(uFogHigh, uFogLow, vW.y);
  float a = smoothstep(-5.0, -24.0, dot(vW - uFocus, uView)) * 0.82;
  c = mix(c, skyColor(gl_FragCoord.xy), max(h, a));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}
`;

const SHADE_X = new THREE.Color(0.82, 0.62, 0.6);
const SHADE_Z = new THREE.Color(0.55, 0.36, 0.4);

export interface FacetOptions {
  /** Color de las caras que miran a ±x (por defecto, el superior sombreado en cálido) */
  x?: number;
  /** Color de las caras que miran a ±z */
  z?: number;
  emissive?: number;
  side?: THREE.Side;
}

/** Material de colores planos por cara, con niebla que se funde con el cielo */
export function facet(top: number, opts: FacetOptions = {}) {
  const t = new THREE.Color(top);
  return new THREE.ShaderMaterial({
    uniforms: {
      ...ENV,
      uTop: { value: t },
      uX: { value: opts.x !== undefined ? new THREE.Color(opts.x) : t.clone().multiply(SHADE_X) },
      uZ: { value: opts.z !== undefined ? new THREE.Color(opts.z) : t.clone().multiply(SHADE_Z) },
      uEmissive: { value: new THREE.Color(opts.emissive ?? 0) },
    },
    vertexShader: FACET_VERT,
    fragmentShader: FACET_FRAG,
    side: opts.side ?? THREE.FrontSide,
  });
}

/** Paleta del juego */
export const MAT = {
  path: facet(0xfff3e4, { x: 0xf6cdb2, z: 0xdc9c8c }),
  base: facet(0xf3c9a6, { x: 0xe2a184, z: 0xbd766d }),
  trim: facet(0xfff8ee, { x: 0xf9dcc6, z: 0xe5ad9c }),
  rotor: facet(0x5cc0b3, { x: 0x35948f, z: 0x226a70 }),
  wheel: facet(0x2c7f84, { x: 0x1f6369, z: 0x174c55 }),
  /** Piezas que solo mueven los botones (mismo tono que los botones) */
  linked: facet(0xf8b48c, { x: 0xe48c6c, z: 0xb86658 }),
  dome: facet(0x6fcbbd, { x: 0x45a39c, z: 0x2d7b7d }),
  knob: facet(0xffc768, { emissive: 0x3a1c00 }),
  window: facet(0x2a4a55, { x: 0x23404b, z: 0x1c3540 }),
  windowLit: facet(0xffd28a, { x: 0xffc579, z: 0xffb76a, emissive: 0x402000 }),
  goal: facet(0xffe29a, { emissive: 0x804000 }),
  /** Capa de la farolera: azul petróleo */
  heroBody: facet(0x2f6273, { x: 0x244f5e, z: 0x1b3d4a }),
  heroBoots: facet(0x3b2a2a),
  heroScarf: facet(0xe0765a, { x: 0xc65f4a, z: 0xa04a3c }),
  heroEye: facet(0x2a1d1d),
  heroBlush: facet(0xf2a49a),
  brass: facet(0xe8b45c, { x: 0xc9913f, z: 0x9c6a2e }),
  heroSkin: facet(0xf8e9da),
  lantern: facet(0xffd28a, { emissive: 0xc06000 }),
  /** Cristal iluminado: sólido y luminoso */
  glassLit: facet(0xe9fbff, { x: 0xb8eef5, z: 0x86d3e0, emissive: 0x204850 }),
  mirror: facet(0xd8eef2, { x: 0x9fc9d2, z: 0x7aa8b4, emissive: 0x101820, side: THREE.DoubleSide }),
  cloud: facet(0xfff8f1, { x: 0xffe2d4, z: 0xf4c3b6 }),
  rock: facet(0xe7a98c, { x: 0xc9806e, z: 0x9c5c5a }),
  bird: facet(0x7a4d52, { side: THREE.DoubleSide }),
  flag: facet(0xe0765a, { side: THREE.DoubleSide }),
  spark: facet(0xffffff, { x: 0xe6f2ff, z: 0xcfe2f5, emissive: 0x405060 }),
};

/** Geometría compartida por todos los bloques */
export const BOX = new THREE.BoxGeometry(1, 1, 1);

/** Geometrías, materiales y texturas compartidos entre niveles: no se liberan al cambiar de nivel */
export const SHARED = new WeakSet<object>([BOX, ...Object.values(MAT)]);
export const share = <T extends object>(o: T) => { SHARED.add(o); return o; };

let glowTex: THREE.Texture | null = null;

/** Halo de luz suave (sprite aditivo) para farolillos y el faro */
export function glowSprite(color: number, scale: number, opacity = 1) {
  if (!glowTex && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'); // puede no existir (tests sin canvas): entonces, halo sin textura
    if (g) {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.25, 'rgba(255,255,255,.5)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      glowTex = share(new THREE.CanvasTexture(c));
      glowTex.colorSpace = THREE.SRGBColorSpace;
    }
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  s.scale.setScalar(scale);
  return s;
}
