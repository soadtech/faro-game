export type Vec3 = [number, number, number];

/**
 * path: se camina por encima · base: decorado · stair/ramp: suben una altura hacia "up"
 * glass: pasarela de cristal, solo es sólida mientras la atraviesa un haz de luz
 */
export type BlockKind = 'path' | 'base' | 'stair' | 'ramp' | 'glass';
export type Facing = 'x' | '-x' | 'z' | '-z';

export interface BlockDef {
  kind: BlockKind;
  /** El cubo [x, y, z] ocupa de x a x+1, de y a y+1 y de z a z+1 */
  at: Vec3;
  /** Escaleras y rampas: hacia dónde suben. El bloque [x,y,z] va de la altura y a y+1. */
  up?: Facing;
}

/** Botón en el suelo: al pisarlo, la pieza "mech" (índice: rotores, deslizadores, focos y espejos) va al estado "state" */
export interface ButtonDef {
  at: Vec3;
  mech: number;
  state: number;
}

export interface RotorDef {
  /** Bloque sobre el que gira la plataforma */
  pivot: Vec3;
  /** Casillas [x, z] relativas al pivote, en la orientación 0 */
  tiles: [number, number][];
  /** Orientación inicial en cuartos de vuelta (0–3) */
  orient: number;
  /** Solo la mueven los botones (no se puede arrastrar) */
  locked?: boolean;
}

export interface SliderDef {
  /** Celdas de la plataforma en el estado 0 */
  tiles: Vec3[];
  /** Eje del raíl; 'y' es un ascensor */
  axis: 'x' | 'y' | 'z';
  /** Recorrido en casillas respecto al estado 0 */
  min: number;
  max: number;
  /** Posición inicial */
  pos: number;
  /** Solo la mueven los botones (no se puede arrastrar) */
  locked?: boolean;
}

/** Foco: lanza un haz horizontal desde su casilla. dir: 0 → +x, 1 → -z, 2 → -x, 3 → +z */
export interface LampDef {
  at: Vec3;
  dir: number;
  /** Solo lo giran los botones */
  locked?: boolean;
}

/** Espejo: desvía el haz 90°. state 0: diagonal (1, 1); 1: diagonal (1, -1) */
export interface MirrorDef {
  at: Vec3;
  state: number;
  locked?: boolean;
}

/** Colores del cielo (y tinte de la escena) de un nivel */
export interface SkyDef {
  top: number;
  mid: number;
  low: number;
  /** Posición del sol o la luna en pantalla, de 0 a 1 */
  sun: [number, number];
  /** Multiplica el color de toda la arquitectura (p. ej. azulado de noche) */
  tint?: number;
}

/** Piezas decorativas: no forman parte del grafo de caminos */
export type DecorDef =
  | { type: 'arch'; at: Vec3; span: 'x' | 'z' }          // bloque con arco, abierto por debajo
  | { type: 'window'; at: Vec3; face: 'x' | 'z'; lit?: boolean } // en la cara +x o +z del bloque
  | { type: 'band'; at: Vec3 }                            // cornisa en lo alto del bloque
  | { type: 'dome'; at: Vec3 }                            // cúpula apoyada en la casilla
  | { type: 'spire'; at: Vec3 }                           // aguja: tejado alto y puntiagudo con banderín
  | { type: 'lighthouse'; at: Vec3; scale?: number };     // faro apoyado en la casilla (scale: el Gran Faro)

export interface PortalDef { a: Vec3; b: Vec3 }

export interface LevelDef {
  title: string;
  /** El nivel del Faro Mayor: al completarlo se ve la cinemática final */
  finale?: boolean;
  /** Chispa de luz escondida: la casilla (caminable) sobre la que flota. Es opcional recogerla */
  spark?: Vec3;
  /** Arcos gemelos: entrar en la casilla a lleva a la b y al revés (si ambas existen) */
  portals?: PortalDef[];
  /** Braseros: casillas que hay que pisar todas (en cualquier orden) antes de que se abra el faro */
  beacons?: Vec3[];
  start: Vec3;
  goal: Vec3;
  blocks: BlockDef[];
  rotors?: RotorDef[];
  sliders?: SliderDef[];
  lamps?: LampDef[];
  mirrors?: MirrorDef[];
  buttons?: ButtonDef[];
  decor?: DecorDef[];
  sky?: SkyDef;
  /** Permite girar la cámara 90° (cambia qué caminos se ven unidos) */
  rotateView?: boolean;
  /** Vista inicial (0–3) */
  view?: number;
}

/** Momentos del juego que suenan */
export type SoundEvent = 'step' | 'tap' | 'blocked' | 'turnStart' | 'turn' | 'settle' | 'win' | 'ui' | 'ignite' | 'view' | 'press' | 'illusion' | 'light' | 'dark' | 'spark';

/** Lo que se guarda para restaurar una partida */
export interface SaveState {
  level: number;
  /** Estado de cada pieza móvil: primero rotores, luego deslizadores */
  states: number[];
  view: number;
  hero: Vec3;
  won: boolean;
  /** Braseros encendidos (un bit por brasero) */
  beacons?: number;
}
