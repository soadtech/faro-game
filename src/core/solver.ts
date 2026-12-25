import type { Vec3 } from '../types';
import type { Level } from '../world/Level';
import type { PathNode } from '../world/PathGraph';

export interface PuzzleState {
  states: number[];
  view: number;
  hero: Vec3;
}

/** Un paso de la solución. "at" es la casilla en la que hay que estar para darlo. */
export type Action =
  | { type: 'mech'; at: Vec3; mech: number; state: number; ride: boolean }
  | { type: 'view'; at: Vec3; view: number }
  | { type: 'button'; at: Vec3 }
  | { type: 'goal'; at: Vec3 };

export interface Solution { actions: Action[]; explored: number }

const id = (s: PuzzleState) => `${s.states.join(',')}|${s.view}|${s.hero.join(',')}`;
const cell = (n: { x: number; y: number; z: number }): Vec3 => [n.x, n.y, n.z];

/**
 * Casillas a las que se llega andando desde "from". Pisar un botón activo
 * detiene al personaje, así que no se sigue más allá de uno.
 */
export function reachable(level: Level, from: PathNode) {
  const seen = new Set([from]);
  const q = [from];
  while (q.length) {
    const n = q.shift()!;
    if (n !== from && level.activeButtonAt(n)) continue;
    for (const { to } of n.links) if (!seen.has(to)) { seen.add(to); q.push(to); }
  }
  return [...seen];
}

/**
 * Busca en anchura la solución con menos acciones (mover piezas, girar la
 * cámara, pisar botones). Andar no cuenta: el personaje puede ir gratis a
 * cualquier casilla conectada. Deja el nivel como estaba.
 */
export function solve(level: Level, start: PuzzleState, limit = 200000, stats?: { explored: number; exhausted: boolean }): Solution | null {
  const original: PuzzleState = { states: level.mechs.map(m => m.state), view: level.view, hero: start.hero };
  const visits = new Map<string, { prev: string | null; action: Action | null }>([[id(start), { prev: null, action: null }]]);
  const queue = [start];
  let found: { key: string; goal: Vec3 } | null = null;

  const push = (s: PuzzleState, from: PuzzleState, action: Action) => {
    if (!level.graph.get(...s.hero)) return;
    const k = id(s);
    if (visits.has(k)) return;
    visits.set(k, { prev: id(from), action });
    queue.push(s);
  };

  while (queue.length && visits.size < limit) {
    const s = queue.shift()!;
    level.applyState(s.states, s.view);
    const here = level.graph.get(...s.hero);
    if (!here) continue;
    const spots = reachable(level, here).map(cell);
    const goal = level.goalNode;
    if (goal && spots.some(c => c.join() === cell(goal).join())) { found = { key: id(s), goal: cell(goal) }; break; }

    for (const at of spots) {
      level.applyState(s.states, s.view);
      const node = level.graph.get(...at)!;

      // Pisar un botón activo: su pieza se mueve y el personaje se queda encima
      const button = node !== here ? level.activeButtonAt(node) : undefined;
      if (button && !level.collides(button.mech, button.state)) {
        const states = s.states.slice();
        states[button.mech] = button.state;
        level.applyState(states, s.view);
        push({ states, view: s.view, hero: at }, s, { type: 'button', at });
        continue;
      }

      // Mover una pieza un paso (si está encima, viaja con ella)
      level.mechs.forEach((m, i) => {
        if (m.locked) return;
        level.applyState(s.states, s.view);
        const block = level.graph.get(...at)!.block;
        for (const ns of m.neighborStates()) {
          if (level.collides(i, ns)) continue; // no cabe: chocaría con un bloque
          const states = s.states.slice();
          states[i] = ns;
          level.applyState(states, s.view);
          const ride = block.mech === m;
          push({ states, view: s.view, hero: ride ? cell(block) : at }, s, { type: 'mech', at, mech: i, state: ns, ride });
        }
      });

      // Girar la cámara
      if (level.def.rotateView) {
        for (const dv of [1, 3]) {
          const view = (s.view + dv) % 4;
          level.applyState(s.states, view);
          push({ states: s.states, view, hero: at }, s, { type: 'view', at, view });
        }
      }
    }
  }

  level.applyState(original.states, original.view);
  if (stats) { stats.explored = visits.size; stats.exhausted = !found && visits.size >= limit; }
  if (!found) return null;
  const actions: Action[] = [{ type: 'goal', at: found.goal }];
  for (let k: string | null = found.key; k; k = visits.get(k)!.prev) {
    const a = visits.get(k)!.action;
    if (a) actions.unshift(a);
  }
  return { actions, explored: visits.size };
}

/** ¿Se llega a la meta sin tocar nada? (un nivel así está mal diseñado) */
export function walkOnly(level: Level, start: PuzzleState) {
  level.applyState(start.states, start.view);
  const here = level.graph.get(...start.hero);
  const goal = level.goalNode;
  return !!here && !!goal && reachable(level, here).includes(goal);
}

/** Texto de una acción, para el comprobador y el editor */
export function describeAction(a: Action): string {
  switch (a.type) {
    case 'mech': return `En (${a.at.join(', ')}): mover la pieza ${a.mech + 1} al estado ${a.state}${a.ride ? ', montado en ella' : ''}`;
    case 'view': return `En (${a.at.join(', ')}): girar la cámara a la vista ${a.view}`;
    case 'button': return `Pisar el botón de (${a.at.join(', ')})`;
    case 'goal': return `Ir a la meta (${a.at.join(', ')})`;
  }
}
