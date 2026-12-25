import type { BlockDef, BlockKind, DecorDef, LevelDef, SkyDef, Vec3 } from '../types';

const vec = (v: readonly number[]) => `[${v.join(', ')}]`;
const hex = (n: number) => `0x${n.toString(16).padStart(6, '0')}`;
const str = (s: string) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const k = (v: Vec3) => v.join(',');

/** Nombre válido de fichero y de variable: level6, torreNorte… */
export const validName = (name: string) => /^[a-zA-Z][a-zA-Z0-9]*$/.test(name);

/**
 * Agrupa bloques en líneas para que el fichero sea legible: primero columnas
 * verticales de base, luego tramos rectos en x y en z. Devuelve líneas de código.
 */
export function compressBlocks(blocks: readonly BlockDef[]): string[] {
  const out: string[] = [];
  const left = new Map<string, BlockDef>();
  for (const b of blocks) {
    if (b.kind === 'stair' || b.kind === 'ramp') out.push(`{ kind: '${b.kind}', at: ${vec(b.at)}, up: '${b.up ?? 'x'}' },`);
    else left.set(k(b.at), b);
  }

  const take = (kind: BlockKind, axis: 0 | 1 | 2, min: number) => {
    const sorted = [...left.values()].filter(b => b.kind === kind)
      .sort((a, b) => a.at[(axis + 1) % 3] - b.at[(axis + 1) % 3] || a.at[(axis + 2) % 3] - b.at[(axis + 2) % 3] || a.at[axis] - b.at[axis]);
    for (const b of sorted) {
      if (!left.has(k(b.at))) continue;
      // Solo empieza un tramo en su extremo inferior
      const prev = [...b.at] as Vec3; prev[axis]--;
      if (left.get(k(prev))?.kind === kind) continue;
      const end = [...b.at] as Vec3;
      for (;;) {
        const next = [...end] as Vec3; next[axis]++;
        if (left.get(k(next))?.kind !== kind) break;
        end[axis]++;
      }
      if (end[axis] - b.at[axis] + 1 < min) continue;
      for (let i = b.at[axis]; i <= end[axis]; i++) { const c = [...b.at] as Vec3; c[axis] = i; left.delete(k(c)); }
      out.push(`...line('${kind}', ${vec(b.at)}, ${vec(end)}),`);
    }
  };
  for (const kind of ['path', 'base', 'glass'] as const) {
    take(kind, 1, 2); // columnas
    take(kind, 0, 2); // tramos en x
    take(kind, 2, 2); // tramos en z
  }
  for (const b of left.values()) out.push(`{ kind: '${b.kind}', at: ${vec(b.at)} },`);
  return out;
}

const decorLine = (d: DecorDef) => {
  switch (d.type) {
    case 'arch': return `{ type: 'arch', at: ${vec(d.at)}, span: '${d.span}' },`;
    case 'window': return `{ type: 'window', at: ${vec(d.at)}, face: '${d.face}'${d.lit ? ', lit: true' : ''} },`;
    case 'lighthouse': return `{ type: 'lighthouse', at: ${vec(d.at)}${d.scale && d.scale !== 1 ? `, scale: ${d.scale}` : ''} },`;
    default: return `{ type: '${d.type}', at: ${vec(d.at)} },`;
  }
};

const skyCode = (s: SkyDef) =>
  `{ top: ${hex(s.top)}, mid: ${hex(s.mid)}, low: ${hex(s.low)}, sun: ${vec(s.sun)}${s.tint !== undefined ? `, tint: ${hex(s.tint)}` : ''} }`;

/** Código TypeScript de un fichero de nivel, listo para src/levels/<name>.ts */
export function levelToCode(def: LevelDef, name: string): string {
  const L: string[] = [];
  const list = (key: string, items: string[]) => {
    if (!items.length) return;
    L.push(`  ${key}: [`, ...items.map(i => `    ${i}`), '  ],');
  };
  L.push(`  title: ${str(def.title)},`, `  start: ${vec(def.start)},`, `  goal: ${vec(def.goal)},`);
  if (def.finale) L.push('  finale: true,');
  if (def.spark) L.push(`  spark: ${vec(def.spark)},`);
  if (def.rotateView) L.push('  rotateView: true,');
  if (def.view) L.push(`  view: ${def.view},`);
  if (def.sky) L.push(`  sky: ${skyCode(def.sky)},`);
  list('blocks', compressBlocks(def.blocks));
  list('rotors', (def.rotors ?? []).map(r =>
    `{ pivot: ${vec(r.pivot)}, tiles: [${r.tiles.map(vec).join(', ')}], orient: ${r.orient}${r.locked ? ', locked: true' : ''} },`));
  list('sliders', (def.sliders ?? []).map(s =>
    `{ tiles: [${s.tiles.map(vec).join(', ')}], axis: '${s.axis}', min: ${s.min}, max: ${s.max}, pos: ${s.pos}${s.locked ? ', locked: true' : ''} },`));
  list('lamps', (def.lamps ?? []).map(l => `{ at: ${vec(l.at)}, dir: ${l.dir}${l.locked ? ', locked: true' : ''} },`));
  list('mirrors', (def.mirrors ?? []).map(m => `{ at: ${vec(m.at)}, state: ${m.state}${m.locked ? ', locked: true' : ''} },`));
  list('buttons', (def.buttons ?? []).map(b => `{ at: ${vec(b.at)}, mech: ${b.mech}, state: ${b.state} },`));
  list('portals', (def.portals ?? []).map(p => `{ a: ${vec(p.a)}, b: ${vec(p.b)} },`));
  list('beacons', (def.beacons ?? []).map(b => `${vec(b)},`));
  list('decor', (def.decor ?? []).map(decorLine));
  const usesLine = L.some(l => l.includes('...line('));
  return [
    "import type { LevelDef } from '../types';",
    ...(usesLine ? ["import { line } from './helpers';"] : []),
    '',
    '/** Creado con el editor de niveles */',
    `export const ${name}: LevelDef = {`,
    ...L,
    '};',
    '',
  ].join('\n');
}
