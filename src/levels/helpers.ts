import type { BlockDef, BlockKind, DecorDef, Vec3 } from '../types';

/** Línea recta de bloques entre a y b, ambos incluidos */
export function line(kind: BlockKind, a: Vec3, b: Vec3): BlockDef[] {
  const n = Math.max(...a.map((v, i) => Math.abs(b[i] - v)));
  const out: BlockDef[] = [];
  for (let s = 0; s <= n; s++) {
    out.push({ kind, at: a.map((v, i) => v + Math.sign(b[i] - v) * s) as Vec3 });
  }
  return out;
}

/**
 * Torre decorativa (no se camina por ella): columna de bases desde y = -3 hasta
 * "top", cornisa arriba, ventanas en las caras que miran a la cámara y un remate.
 * Devuelve bloques y adornos para añadirlos al nivel con "...".
 */
export function tower(x: number, z: number, top: number, roof: 'dome' | 'spire' | 'none' = 'spire', lit = true) {
  const blocks = line('base', [x, -3, z], [x, top, z]);
  const decor: DecorDef[] = [{ type: 'band', at: [x, top, z] }];
  for (let y = top - 1; y >= -1; y -= 2) {
    decor.push({ type: 'window', at: [x, y, z], face: (y + x) % 4 === 0 ? 'z' : 'x', lit: lit && (y + z) % 3 !== 0 });
  }
  if (roof !== 'none') decor.push({ type: roof, at: [x, top + 1, z] });
  return { blocks, decor };
}

/** Junta varias torres en una lista de bloques y otra de adornos */
export function city(...towers: ReturnType<typeof tower>[]) {
  return { blocks: towers.flatMap(t => t.blocks), decor: towers.flatMap(t => t.decor) };
}

/** Columna caminable: bases desde y = -3 y una casilla de camino (o lo que se pida) arriba, en "top" */
export function column(x: number, z: number, top: number, kind: BlockKind = 'path'): BlockDef[] {
  return [...(top > -3 ? line('base', [x, -3, z], [x, top - 1, z]) : []), { kind, at: [x, top, z] }];
}
