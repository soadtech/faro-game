import type { Vec3 } from '../types';
import type { Level } from '../world/Level';
import type { PathNode } from '../world/PathGraph';

export interface PuzzleState {
  states: number[];
  view: number;
  hero: Vec3;
  /** Braseros encendidos (un bit por brasero) */
  mask?: number;
}

/** Un paso de la solución. "at" es la casilla en la que hay que estar para darlo. */
export type Action =
  | { type: 'mech'; at: Vec3; mech: number; state: number; ride: boolean }
  | { type: 'view'; at: Vec3; view: number }
  | { type: 'button'; at: Vec3 }
  | { type: 'beacon'; at: Vec3 }
  | { type: 'goal'; at: Vec3 };

export interface Solution { actions: Action[]; explored: number }

const id = (s: PuzzleState) => `${s.states.join(',')}|${s.view}|${s.hero.join(',')}|${s.mask ?? 0}`;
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
 * Lo que el solucionador necesita de una configuración (estados de las piezas y
 * vista). Reconstruir el grafo es lo caro, así que se hace una vez por
 * configuración y no una vez por estado de búsqueda.
 */
interface Info {
  /** Casilla → casillas a las que se pasa andando */
  adj: Map<string, string[]>;
  /** Casilla → pieza móvil a la que pertenece y qué bloque suyo es */
  owner: Map<string, { mech: number; block: number }>;
  /** Por pieza, la casilla de cada uno de sus bloques */
  blockAt: Vec3[][];
  /** Movimientos posibles de un paso (sin chocar) */
  moves: { mech: number; state: number }[];
  /** Botones (por índice) cuya pieza cabe en su destino */
  buttonFits: boolean[];
}

const ck = (c: Vec3) => c.join(',');
const parse = (k: string) => k.split(',').map(Number) as Vec3;

/**
 * Busca en anchura la solución con menos acciones (mover piezas, girar la
 * cámara, pisar botones, encender braseros). Andar no cuenta: el personaje
 * puede ir gratis a cualquier casilla conectada. Deja el nivel como estaba.
 *
 * target: otra casilla a la que llegar en vez de la meta (para comprobar que la
 * chispa se puede recoger); entonces no hacen falta los braseros.
 */
export function solve(level: Level, start: PuzzleState, limit = 200000, stats?: { explored: number; exhausted: boolean }, target?: Vec3): Solution | null {
  const original = { states: level.mechs.map(m => m.state), view: level.view };
  const buttons = level.def.buttons ?? [];
  const beacons = (level.def.beacons ?? []).map(ck);
  const full = (1 << beacons.length) - 1;
  const goalKey = ck(level.def.goal);
  const targetKey = target ? ck(target) : null;

  const cache = new Map<string, Info>();
  const info = (states: number[], view: number): Info => {
    const k = `${states.join(',')}|${view}`;
    let I = cache.get(k);
    if (I) return I;
    level.applyState(states, view);
    const adj = new Map<string, string[]>(), owner = new Map<string, { mech: number; block: number }>();
    for (const n of level.graph.all()) {
      const c = ck(cell(n));
      adj.set(c, n.links.map(l => ck(cell(l.to))));
      const m = n.block.mech;
      if (m) { const mi = level.mechs.indexOf(m); owner.set(c, { mech: mi, block: m.blocks.indexOf(n.block) }); }
    }
    const moves: Info['moves'] = [];
    level.mechs.forEach((m, i) => {
      if (m.locked) return;
      for (const ns of m.neighborStates()) if (!level.collides(i, ns)) moves.push({ mech: i, state: ns });
    });
    I = {
      adj, owner, moves,
      blockAt: level.mechs.map(m => m.blocks.map(b => cell(b))),
      buttonFits: buttons.map(b => !level.collides(b.mech, b.state)),
    };
    cache.set(k, I);
    return I;
  };
  /** Botón activo en esa casilla (su pieza aún no está en su sitio) */
  const buttonAt = (c: string, states: number[]) =>
    buttons.findIndex(b => ck(b.at) === c && states[b.mech] !== b.state);

  const visits = new Map<string, { prev: string | null; action: Action | null }>([[id(start), { prev: null, action: null }]]);
  const queue: PuzzleState[] = [start];
  let head = 0;
  let found: { key: string; goal: Vec3 } | null = null;

  const push = (s: PuzzleState, from: PuzzleState, action: Action) => {
    if (!info(s.states, s.view).adj.has(ck(s.hero))) return;
    const k = id(s);
    if (visits.has(k)) return;
    visits.set(k, { prev: id(from), action });
    queue.push(s);
  };

  while (head < queue.length && visits.size < limit) {
    const s = queue[head++];
    const I = info(s.states, s.view);
    const hero = ck(s.hero);
    if (!I.adj.has(hero)) continue;
    // Casillas a las que se llega andando: un botón activo detiene al personaje
    const seen = new Set([hero]);
    const q = [hero];
    for (let i = 0; i < q.length; i++) {
      const c = q[i];
      if (c !== hero && buttonAt(c, s.states) >= 0) continue;
      for (const t of I.adj.get(c)!) if (!seen.has(t)) { seen.add(t); q.push(t); }
    }
    const mask = s.mask ?? 0;
    const goal = targetKey ?? (mask === full ? goalKey : null);
    if (goal && seen.has(goal)) { found = { key: id(s), goal: parse(goal) }; break; }

    // Encender un brasero (basta con llegar a su casilla)
    if (!target) beacons.forEach((b, k) => {
      if (mask & (1 << k) || !seen.has(b)) return;
      push({ states: s.states, view: s.view, hero: parse(b), mask: mask | (1 << k) }, s, { type: 'beacon', at: parse(b) });
    });

    for (const c of q) {
      const at = parse(c);
      // Pisar un botón activo: su pieza se mueve y el personaje se queda encima
      const bi = c !== hero ? buttonAt(c, s.states) : -1;
      if (bi >= 0 && I.buttonFits[bi]) {
        const states = s.states.slice();
        states[buttons[bi].mech] = buttons[bi].state;
        push({ states, view: s.view, hero: at, mask: s.mask }, s, { type: 'button', at });
        continue;
      }
      // Mover una pieza un paso (si está encima, viaja con ella)
      const own = I.owner.get(c);
      for (const { mech, state } of I.moves) {
        const states = s.states.slice();
        states[mech] = state;
        const ride = own?.mech === mech;
        const to = ride ? info(states, s.view).blockAt[mech][own!.block] : at;
        push({ states, view: s.view, hero: to, mask: s.mask }, s, { type: 'mech', at, mech, state, ride });
      }
      // Girar la cámara
      if (level.def.rotateView) {
        for (const dv of [1, 3]) {
          const view = (s.view + dv) % 4;
          push({ states: s.states, view, hero: at, mask: s.mask }, s, { type: 'view', at, view });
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
  if (!here || !goal) return false;
  const spots = reachable(level, here);
  return spots.includes(goal) && (level.def.beacons ?? []).every(b => spots.includes(level.graph.get(...b)!));
}

/** Texto de una acción, para el comprobador y el editor */
export function describeAction(a: Action): string {
  switch (a.type) {
    case 'mech': return `En (${a.at.join(', ')}): mover la pieza ${a.mech + 1} al estado ${a.state}${a.ride ? ', montado en ella' : ''}`;
    case 'view': return `En (${a.at.join(', ')}): girar la cámara a la vista ${a.view}`;
    case 'button': return `Pisar el botón de (${a.at.join(', ')})`;
    case 'beacon': return `Encender el brasero de (${a.at.join(', ')})`;
    case 'goal': return `Ir a la meta (${a.at.join(', ')})`;
  }
}
