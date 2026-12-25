/**
 * Comprueba que cada nivel tiene solución y que no se gana sin hacer nada.
 * Muestra la solución más corta paso a paso.
 *
 *   npm run check-levels
 */
import { type Action, solve, walkOnly } from '../src/core/solver';
import { LEVELS } from '../src/levels';
import { Level } from '../src/world/Level';

const describe = (a: Action) => {
  switch (a.type) {
    case 'mech': return `en (${a.at}) mover pieza ${a.mech} a ${a.state}${a.ride ? ' (montado)' : ''}`;
    case 'view': return `en (${a.at}) girar la cámara a la vista ${a.view}`;
    case 'button': return `pisar el botón de (${a.at})`;
    case 'goal': return `ir a la meta (${a.at})`;
  }
};

let failed = false;
LEVELS.forEach((def, i) => {
  const level = new Level(def);
  const start = { states: level.mechs.map(m => m.state), view: level.view, hero: def.start };
  const trivial = walkOnly(level, start);
  const sol = solve(level, start);
  const ok = !!sol && !trivial;
  if (!ok) failed = true;
  console.log(`\nNivel ${i + 1}: ${def.title}`);
  console.log(`  ${sol ? `resuelto con ${sol.actions.length - 1} acciones` : 'SIN SOLUCIÓN'}` +
    `${trivial ? ' · ERROR: se gana sin hacer nada' : ''}${sol ? ` · ${sol.explored} estados explorados` : ''}`);
  for (const a of sol?.actions ?? []) console.log(`    - ${describe(a)}`);
});
(globalThis as unknown as { process: { exitCode: number } }).process.exitCode = failed ? 1 : 0;
