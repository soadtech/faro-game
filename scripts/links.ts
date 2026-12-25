/** Depuración: lista las conexiones de un nivel. Uso: npm run links -- <nivel> [vista] [estados...] */
import { LEVELS } from '../src/levels';
import { Level } from '../src/world/Level';
const argv = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2).map(Number);
const [li, view = 0, ...states] = argv;
const lv = new Level(LEVELS[li - 1]);
lv.applyState(lv.mechs.map((m, i) => states[i] ?? m.state), view);
for (const n of lv.graph.all()) console.log(`${n.x},${n.y},${n.z} -> ${n.links.map(l => `${l.to.x},${l.to.y},${l.to.z}`).join('  ')}`);
