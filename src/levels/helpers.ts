import type { BlockDef, BlockKind, Vec3 } from '../types';

/** Línea recta de bloques entre a y b, ambos incluidos */
export function line(kind: BlockKind, a: Vec3, b: Vec3): BlockDef[] {
  const n = Math.max(...a.map((v, i) => Math.abs(b[i] - v)));
  const out: BlockDef[] = [];
  for (let s = 0; s <= n; s++) {
    out.push({ kind, at: a.map((v, i) => v + Math.sign(b[i] - v) * s) as Vec3 });
  }
  return out;
}
