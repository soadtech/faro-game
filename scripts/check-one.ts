/**
 * Comprueba un nivel suelto (aunque no esté en la lista): solución más corta,
 * chispa, y todas las uniones por ilusión o portal en cualquier combinación de
 * piezas y vistas, para encontrar atajos no previstos.
 *
 *   npx vite-node scripts/check-one.ts src/levels/level19.ts
 */
import { describeAction as describe, solve, walkOnly } from '../src/core/solver';
import type { LevelDef } from '../src/types';
import { Level } from '../src/world/Level';

const proc = (globalThis as unknown as { process: { argv: string[]; exitCode: number } }).process;
const file = proc.argv[2];
const mod = await import(/* @vite-ignore */ new URL(file, `file://${(globalThis as any).process.cwd()}/`).href);
const def = Object.values(mod)[0] as LevelDef;
const level = new Level(def);
const start = { states: level.mechs.map(m => m.state), view: level.view, hero: def.start };
const trivial = walkOnly(level, start);
const sol = solve(level, start, 400000);
console.log(`${def.title}: ${sol ? `${sol.actions.length - 1} acciones · ${sol.explored} estados` : 'SIN SOLUCIÓN'}${trivial ? ' · ERROR: se gana andando' : ''}`);
for (const a of sol?.actions ?? []) console.log(`  - ${describe(a)}`);
if (def.spark) {
  const s = solve(level, start, 400000, undefined, def.spark);
  console.log(`chispa (${def.spark.join(', ')}): ${s ? `${s.actions.length - 1} acciones` : 'INALCANZABLE'}`);
}
if (!sol || trivial) proc.exitCode = 1;

// Uniones que no son entre casillas vecinas (ilusiones y portales)
if (!proc.argv.includes('--no-links')) {
  const ranges = level.mechs.map(m => {
    const init = m.state, out = new Set([init]);
    let f = [init];
    for (let k = 0; k < 8 && f.length; k++) {
      const nf: number[] = [];
      for (const s of f) { m.setState(s); for (const n of m.neighborStates()) if (!out.has(n)) { out.add(n); nf.push(n); } }
      f = nf;
    }
    m.setState(init);
    return [...out];
  });
  const combos = (k: number): number[][] => (k === ranges.length ? [[]] : ranges[k].flatMap(s => combos(k + 1).map(c => [s, ...c])));
  const views = def.rotateView ? [0, 1, 2, 3] : [level.view];
  const seen = new Map<string, number>();
  const all = combos(0);
  if (all.length * views.length > 20000) console.log('(demasiadas combinaciones: se listan solo las de las piezas en su estado inicial)');
  for (const c of all.length * views.length > 20000 ? [start.states] : all) for (const v of views) {
    level.applyState(c, v);
    for (const n of level.graph.all()) for (const l of n.links) {
      const d = Math.abs(l.to.x - n.x) + Math.abs(l.to.z - n.z) + Math.abs(l.to.y - n.y);
      if (d <= 2 || `${n.x},${n.y},${n.z}` > `${l.to.x},${l.to.y},${l.to.z}`) continue;
      const k = `vista ${v}: ${n.x},${n.y},${n.z} <-> ${l.to.x},${l.to.y},${l.to.z}`;
      seen.set(k, (seen.get(k) ?? 0) + 1);
    }
  }
  console.log('uniones lejanas (ilusión o portal):');
  for (const [k, n] of seen) console.log(`  ${k}  (${n} combinaciones)`);
}
