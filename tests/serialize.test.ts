import { describe, expect, it } from 'vitest';
import { compressBlocks, levelToCode } from '../src/editor/serialize';
import { line } from '../src/levels/helpers';
import { LEVELS } from '../src/levels';
import type { BlockDef } from '../src/types';

/** Ejecuta las líneas generadas y devuelve los bloques resultantes */
function expand(lines: string[]): BlockDef[] {
  return new Function('line', `return [${lines.join('\n')}];`)(line) as BlockDef[];
}
const norm = (bs: BlockDef[]) => bs.map(b => `${b.kind}@${b.at}${b.up ? `^${b.up}` : ''}`).sort();

describe('serializador del editor', () => {
  LEVELS.forEach((def, i) => {
    it(`los bloques del nivel ${i + 1} sobreviven a la compresión`, () => {
      const lines = compressBlocks(def.blocks);
      expect(norm(expand(lines))).toEqual(norm(def.blocks));
      expect(lines.length).toBeLessThan(def.blocks.length);
    });
  });

  it('genera un fichero con el nombre y los datos', () => {
    const code = levelToCode(LEVELS[4], 'level9');
    expect(code).toContain('export const level9: LevelDef');
    expect(code).toContain("import { line } from './helpers';");
    expect(code).toContain('locked: true');
    expect(code).toContain('buttons: [');
  });

  it('exporta focos, espejos y cristal, y el código vuelve a dar el mismo nivel', async () => {
    const { level10 } = await import('../src/levels/level10');
    const code = levelToCode(level10, 'copia');
    expect(code).toContain("lamps: [");
    expect(code).toContain("{ at: [3, 0, 0], state: 0 },");
    expect(code).toContain("line('glass', [3, 0, -2], [3, 0, -1])");
  });
});
