import * as THREE from 'three';
import type { Block } from './Block';
import { type Cell, DIRS, VIEWS, depthOf, key, opposite, screenKey } from './grid';

export interface Link {
  to: PathNode;
  /** Borde de salida de esta casilla y borde de entrada de la otra: coinciden en pantalla */
  exit: THREE.Vector3;
  enter: THREE.Vector3;
}

export interface PathNode extends Cell {
  block: Block;
  /** Donde se apoya el personaje */
  center: THREE.Vector3;
  /** Bordes por los que se puede entrar o salir, por índice de DIRS */
  ports: Map<number, THREE.Vector3>;
  links: Link[];
}

export interface Step { from: PathNode; to: PathNode; exit: THREE.Vector3; enter: THREE.Vector3 }

/**
 * Grafo de casillas caminables. Cada casilla tiene "puertos" en sus bordes; dos
 * casillas se conectan si un puerto de una y el opuesto de la otra SE VEN en el
 * mismo punto desde la cámara, aunque en 3D estén lejos. Ese es todo el truco de
 * la geometría imposible, y sirve igual para casillas planas que para escaleras.
 */
export class PathGraph {
  private nodes = new Map<string, PathNode>();
  view = 0;

  rebuild(blocks: readonly Block[], view: number, portals: readonly { a: Cell; b: Cell }[] = []) {
    this.view = view;
    const occupied = new Set(blocks.map(b => key(b.x, b.y, b.z)));
    this.nodes.clear();

    for (const block of blocks) {
      if (!block.walk || occupied.has(key(block.x, block.y + 1, block.z))) continue;
      const n = makeNode(block);
      this.nodes.set(key(n.x, n.y, n.z), n);
    }

    // Para cada punto de pantalla y dirección, la casilla visible (la más cercana).
    // También cada borde por su posición real en 3D.
    const visible = new Map<string, { n: PathNode; depth: number }>();
    const real = new Map<string, PathNode>();
    for (const n of this.nodes.values()) {
      const depth = depthOf(n.center, view);
      for (const [d, p] of n.ports) {
        const k = `${screenKey(p, view)}|${d}`;
        const prev = visible.get(k);
        if (!prev || depth > prev.depth) visible.set(k, { n, depth });
        real.set(`${p.x},${p.y},${p.z}|${d}`, n);
      }
    }

    const [sx, sz] = VIEWS[view];
    /** El borde d de una casilla mira hacia la cámara */
    const facesCamera = (d: number) => DIRS[d][0] * sx + DIRS[d][1] * sz > 0;

    for (const n of this.nodes.values()) {
      for (const [d, exit] of n.ports) {
        // Lo que está unido de verdad siempre conecta
        let hit = real.get(`${exit.x},${exit.y},${exit.z}|${opposite(d)}`);
        if (!hit) {
          // Si no, vale lo que se ve unido, pero solo si la ilusión se lee bien: la casilla
          // lejana tiene que salir por un borde que mire a la cámara. Si sale por detrás, la
          // pared de la casilla cercana tapa la unión y en pantalla no parece conectada.
          // Tampoco si el borde de la otra ya está unido de verdad a algo (p. ej. el pie de
          // una escalera): la ilusión parecería chocar contra lo que hay ahí.
          const v = visible.get(`${screenKey(exit, view)}|${opposite(d)}`)?.n;
          const p = v?.ports.get(opposite(d));
          const taken = !!p && !!real.get(`${p.x},${p.y},${p.z}|${d}`);
          if (v && v !== n && !taken) {
            const farIsN = depthOf(n.center, view) < depthOf(v.center, view);
            if (facesCamera(farIsN ? d : opposite(d))) hit = v;
          }
        }
        if (hit && hit !== n) n.links.push({ to: hit, exit, enter: hit.ports.get(opposite(d))! });
      }
    }

    // Arcos gemelos: se entra por el centro de uno y se sale por el centro del otro
    for (const { a, b } of portals) {
      const na = this.get(a.x, a.y, a.z), nb = this.get(b.x, b.y, b.z);
      if (!na || !nb || na === nb) continue;
      na.links.push({ to: nb, exit: na.center.clone(), enter: nb.center.clone() });
      nb.links.push({ to: na, exit: nb.center.clone(), enter: na.center.clone() });
    }
  }

  get(x: number, y: number, z: number): PathNode | undefined {
    return this.nodes.get(key(x, y, z));
  }

  all() {
    return this.nodes.values();
  }

  /** La casilla cuyo centro está más cerca de un punto */
  nearest(p: THREE.Vector3, maxDist = 0.6): PathNode | undefined {
    let best: PathNode | undefined, bd = maxDist;
    for (const n of this.nodes.values()) {
      const d = n.center.distanceTo(p);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  /** Búsqueda en anchura: el camino con menos pasos */
  findPath(a: PathNode, b: PathNode): Step[] | null {
    const prev = new Map<PathNode, Step | null>([[a, null]]);
    const queue = [a];
    while (queue.length) {
      const n = queue.shift()!;
      if (n === b) break;
      for (const { to, exit, enter } of n.links) {
        if (!prev.has(to)) { prev.set(to, { from: n, to, exit, enter }); queue.push(to); }
      }
    }
    if (!prev.has(b)) return null;
    const steps: Step[] = [];
    for (let s = prev.get(b); s; s = prev.get(s.from)) steps.unshift(s);
    return steps;
  }
}

function makeNode(block: Block): PathNode {
  const { x, y, z } = block;
  const ports = new Map<number, THREE.Vector3>();
  let center: THREE.Vector3;
  if (block.shape === 'slope' && block.up) {
    // Escalera/rampa: solo se entra por abajo y se sale por arriba (o al revés)
    const [ux, uz] = block.up;
    center = new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5);
    const hi = DIRS.findIndex(([dx, dz]) => dx === ux && dz === uz);
    ports.set(hi, center.clone().add(new THREE.Vector3(ux / 2, 0.5, uz / 2)));
    ports.set(opposite(hi), center.clone().add(new THREE.Vector3(-ux / 2, -0.5, -uz / 2)));
  } else {
    center = new THREE.Vector3(x + 0.5, y + 1, z + 0.5);
    DIRS.forEach(([dx, dz], d) => ports.set(d, center.clone().add(new THREE.Vector3(dx / 2, 0, dz / 2))));
  }
  return { x, y, z, block, center, ports, links: [] };
}
