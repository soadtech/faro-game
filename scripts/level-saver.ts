/// <reference types="node" />
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Solo en `npm run dev`: el editor de niveles envía el código de un nivel y
 * este plugin lo escribe en src/levels/<name>.ts y lo añade a LEVELS.
 */
export function levelSaver(): Plugin {
  return {
    name: 'faro-level-saver',
    apply: 'serve',
    configureServer(server) {
      const dir = resolve(server.config.root, 'src/levels');
      server.middlewares.use('/__faro/levels', (req, res) => {
        const send = (status: number, body: object) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        };
        const name = new URL(req.url ?? '/', 'http://x').searchParams.get('name') ?? '';
        if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(name) || ['index', 'helpers'].includes(name)) return send(400, { error: 'Nombre no válido' });
        const file = resolve(dir, `${name}.ts`);

        if (req.method === 'GET') return send(200, { exists: existsSync(file) });
        if (req.method !== 'POST') return send(405, { error: 'Método no permitido' });

        let body = '';
        req.on('data', c => (body += c));
        req.on('end', () => {
          try {
            const { code } = JSON.parse(body) as { code: string };
            if (typeof code !== 'string' || !code.includes(`export const ${name}: LevelDef`)) return send(400, { error: 'Código no válido' });
            const existed = existsSync(file);
            writeFileSync(file, code);
            const added = addToIndex(resolve(dir, 'index.ts'), name);
            send(200, { ok: true, existed, added });
          } catch (e) {
            send(500, { error: String(e) });
          }
        });
      });
    },
  };
}

/** Importa el nivel en index.ts y lo pone al final de LEVELS, si no estaba */
function addToIndex(indexFile: string, name: string) {
  let src = readFileSync(indexFile, 'utf8');
  if (src.includes(`from './${name}'`)) return false;
  const imports = [...src.matchAll(/^import .*;$/gm)];
  const last = imports[imports.length - 1];
  const at = last.index! + last[0].length;
  src = `${src.slice(0, at)}\nimport { ${name} } from './${name}';${src.slice(at)}`;
  src = src.replace(/(export const LEVELS: LevelDef\[\] = \[[^\]]*?)(\s*)\];/, (_, list: string, ws: string) => `${list}, ${name}${ws}];`);
  writeFileSync(indexFile, src);
  return true;
}
