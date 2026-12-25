import type { Block } from './Block';
import { type Cell, DIRS, depth, key, screenKey } from './grid';

export interface Link { to: PathNode; dx: number; dz: number }
export interface PathNode extends Cell { block: Block; links: Link[] }
export interface Step { from: PathNode; to: PathNode; dx: number; dz: number }

/**
 * Grafo de casillas caminables. Dos casillas se conectan si SE VEN contiguas
 * desde la cámara isométrica, aunque en 3D estén a distinta altura y distancia.
 * Ese es todo el truco de la geometría imposible.
 */
export class PathGraph {
  private nodes = new Map<string, PathNode>();

  rebuild(blocks: readonly Block[]) {
    const occupied = new Set(blocks.map(b => key(b.x, b.y, b.z)));
    const visible = new Map<string, PathNode>(); // posición en pantalla -> casilla que se ve
    this.nodes.clear();

    for (const block of blocks) {
      if (!block.walk || occupied.has(key(block.x, block.y + 1, block.z))) continue;
      const n: PathNode = { x: block.x, y: block.y, z: block.z, block, links: [] };
      this.nodes.set(key(n.x, n.y, n.z), n);
      const s = screenKey(n);
      const prev = visible.get(s);
      if (!prev || depth(n) > depth(prev)) visible.set(s, n);
    }

    for (const n of this.nodes.values()) {
      for (const [dx, dz] of DIRS) {
        const to = visible.get(screenKey(n, dx, dz));
        if (to) n.links.push({ to, dx, dz });
      }
    }
  }

  get(x: number, y: number, z: number): PathNode | undefined {
    return this.nodes.get(key(x, y, z));
  }

  /** Búsqueda en anchura: el camino con menos pasos */
  findPath(a: PathNode, b: PathNode): Step[] | null {
    const prev = new Map<PathNode, Step | null>([[a, null]]);
    const queue = [a];
    while (queue.length) {
      const n = queue.shift()!;
      if (n === b) break;
      for (const { to, dx, dz } of n.links) {
        if (!prev.has(to)) { prev.set(to, { from: n, to, dx, dz }); queue.push(to); }
      }
    }
    if (!prev.has(b)) return null;
    const steps: Step[] = [];
    for (let s = prev.get(b); s; s = prev.get(s.from)) steps.unshift(s);
    return steps;
  }
}
