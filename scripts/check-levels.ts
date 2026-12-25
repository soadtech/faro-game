/**
 * Comprueba que cada nivel tiene solución y que no se gana sin mover piezas.
 * Busca en anchura sobre (estado de cada pieza, casilla del personaje): el
 * personaje puede ir a cualquier casilla conectada, y entre medias mover una
 * pieza un paso. Si está encima de la pieza, viaja con ella.
 *
 *   npm run check-levels
 */
import { LEVELS } from '../src/levels';
import type { Vec3 } from '../src/types';
import { Level } from '../src/world/Level';
import type { PathNode } from '../src/world/PathGraph';

interface State { states: number[]; hero: Vec3 }
interface Visit { state: State; prev: string | null; action: string }

const id = (s: State) => `${s.states.join(',')}|${s.hero.join(',')}`;
const cell = (n: { x: number; y: number; z: number }): Vec3 => [n.x, n.y, n.z];

function reachable(from: PathNode) {
  const seen = new Set([from]);
  const q = [from];
  while (q.length) for (const { to } of q.shift()!.links) if (!seen.has(to)) { seen.add(to); q.push(to); }
  return [...seen];
}

let failed = false;
LEVELS.forEach((def, li) => {
  const L = new Level(def);
  const apply = (states: number[]) => { L.mechs.forEach((m, i) => m.setState(states[i])); L.rebuild(); };

  const start: State = { states: L.mechs.map(m => m.state), hero: def.start };
  apply(start.states);
  const walkOnly = reachable(L.startNode).includes(L.goalNode!);

  const visits = new Map<string, Visit>([[id(start), { state: start, prev: null, action: 'inicio' }]]);
  const queue = [start];
  let solved: string | null = null;

  search: while (queue.length) {
    const s = queue.shift()!;
    apply(s.states);
    const here = L.graph.get(...s.hero);
    if (!here) continue;
    const spots = reachable(here);
    if (spots.includes(L.goalNode!)) { solved = id(s); break; }

    for (const spot of spots) {
      const at = cell(spot);
      for (let i = 0; i < L.mechs.length; i++) {
        apply(s.states);
        const block = L.graph.get(...at)!.block;
        for (const ns of L.mechs[i].neighborStates()) {
          const states = s.states.slice();
          states[i] = ns;
          apply(states);
          const hero = block.mech === L.mechs[i] ? cell(block) : at;
          if (!L.graph.get(...hero)) continue;
          const next = { states, hero };
          const k = id(next);
          if (visits.has(k)) { apply(s.states); continue; }
          visits.set(k, { state: next, prev: id(s), action: `ir a (${at}) y mover pieza ${i} a ${ns}` });
          queue.push(next);
          apply(s.states);
        }
      }
    }
    if (visits.size > 200000) break search;
  }

  const steps: string[] = [];
  for (let k = solved; k; k = visits.get(k)!.prev) steps.unshift(visits.get(k)!.action);
  const ok = !!solved && !walkOnly;
  if (!ok) failed = true;
  console.log(`\nNivel ${li + 1}: ${def.title}`);
  console.log(`  ${solved ? `resuelto con ${steps.length - 1} movimientos de piezas` : 'SIN SOLUCIÓN'}` +
    `${walkOnly ? ' · ERROR: se gana sin mover piezas' : ''} · ${visits.size} estados explorados`);
  for (const s of steps.slice(1)) console.log(`    - ${s}`);
});
(globalThis as unknown as { process: { exitCode: number } }).process.exitCode = failed ? 1 : 0;
