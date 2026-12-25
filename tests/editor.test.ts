// @vitest-environment happy-dom
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { Editor } from '../src/editor/Editor';
import type { Game } from '../src/core/Game';
import type { LevelDef, Vec3 } from '../src/types';
import { Level } from '../src/world/Level';

/** Juego falso: monta el nivel en una escena sin WebGL */
function fakeGame() {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 200);
  let level: Level | null = null;
  let zoom = 1;
  const g = {
    renderer: { domElement: document.createElement('canvas') },
    camera, world: scene,
    get currentLevelObject() { return level!; },
    loadDef(def: LevelDef, state: { view?: number } = {}) {
      level?.dispose();
      level = new Level(def);
      level.applyState(level.mechs.map(m => m.state), state.view ?? level.view);
      scene.add(level.root);
    },
    setView(v: number) { level!.applyState(level!.mechs.map(m => m.state), v); },
    setEditing() {}, refocus() {},
    setZoom(z: number) { zoom = z; }, get zoom() { return zoom; },
  };
  return g as unknown as Game;
}

type Priv = {
  draft: LevelDef; sel: unknown;
  apply(t: { ok: boolean; cell: Vec3; shape: string; mech?: number }, tool: string): void;
  analyze(): void;
};

describe('editor de niveles', () => {
  let ed: Editor, p: Priv;
  const tips: string[] = [];
  beforeEach(() => {
    localStorage.clear();
    document.body.innerHTML = '<main id="stage"></main>';
    ed = new Editor(fakeGame(), { play() {}, exit() {}, tip: t => tips.push(t) });
    ed.open();
    p = ed as unknown as Priv;
  });

  it('monta la interfaz con todas las herramientas', () => {
    expect(document.querySelectorAll('[data-tool]').length).toBe(20);
    expect((document.getElementById('ed-title') as HTMLInputElement).value).toBe('Nivel nuevo');
  });

  it('pone un camino con columna y deshace', () => {
    const n = p.draft.blocks.length;
    p.apply({ ok: true, cell: [0, 0, 2], shape: 'cube' }, 'path');
    expect(p.draft.blocks.length).toBe(n + 5); // camino + 4 de columna
    ed.undo();
    expect(p.draft.blocks.length).toBe(n);
    ed.redo();
    expect(p.draft.blocks.length).toBe(n + 5);
  });

  it('borrar un camino se lleva su columna, sus adornos y su botón', () => {
    p.apply({ ok: true, cell: [0, 0, 2], shape: 'cube' }, 'path');
    p.apply({ ok: true, cell: [0, 0, 2], shape: 'top' }, 'band');
    p.apply({ ok: true, cell: [0, 0, 2], shape: 'cube' }, 'erase');
    expect(p.draft.blocks.some(b => b.at[0] === 0 && b.at[2] === 2)).toBe(false);
    expect(p.draft.decor!.some(d => d.at[2] === 2)).toBe(false);
  });

  it('crea una rueda, un botón que la mueve, y al borrar la rueda se va el botón', () => {
    p.apply({ ok: true, cell: [5, 0, 0], shape: 'cube' }, 'rotor');
    expect(p.draft.rotors).toHaveLength(1);
    expect(p.sel).toEqual({ kind: 'mech', index: 0 });
    p.apply({ ok: true, cell: [1, 0, 0], shape: 'top' }, 'button');
    expect(p.draft.buttons).toEqual([{ at: [1, 0, 0], mech: 0, state: 1 }]);
    p.apply({ ok: true, cell: [5, 0, 0], shape: 'cube', mech: 0 }, 'erase');
    expect(p.draft.rotors).toHaveLength(0);
    expect(p.draft.buttons).toHaveLength(0);
  });

  it('focos, espejos y cristal: los botones siguen apuntando a su pieza al añadir otras', () => {
    p.apply({ ok: true, cell: [0, 0, -2], shape: 'cube' }, 'lamp');
    p.apply({ ok: true, cell: [2, 0, -2], shape: 'cube' }, 'mirror');
    expect(p.draft.lamps).toEqual([{ at: [0, 0, -2], dir: 0 }]);
    expect(p.sel).toEqual({ kind: 'mech', index: 1 }); // foco 0, espejo 1
    p.apply({ ok: true, cell: [1, 0, 0], shape: 'top' }, 'button');
    expect(p.draft.buttons).toEqual([{ at: [1, 0, 0], mech: 1, state: 1 }]);
    // Una rueda nueva va delante en la numeración: el botón pasa a la pieza 2
    p.apply({ ok: true, cell: [6, 0, 0], shape: 'cube' }, 'rotor');
    expect(p.draft.buttons![0].mech).toBe(2);
    p.apply({ ok: true, cell: [2, 0, 2], shape: 'cube' }, 'glass');
    expect(p.draft.blocks.filter(b => b.kind === 'glass')).toHaveLength(1);
    // Al borrar el foco, el botón del espejo sigue en su sitio
    p.apply({ ok: true, cell: [0, 0, -2], shape: 'cube', mech: 1 }, 'erase');
    expect(p.draft.lamps).toHaveLength(0);
    expect(p.draft.buttons).toEqual([{ at: [1, 0, 0], mech: 1, state: 1 }]);
  });

  it('analiza: el nivel inicial se gana sin hacer nada', () => {
    p.analyze();
    expect(document.getElementById('ed-status')!.textContent).toMatch(/sin hacer nada/);
  });

  it('abre un nivel existente y lo analiza como resoluble', () => {
    const open = document.getElementById('ed-open') as HTMLSelectElement;
    open.value = '0';
    open.dispatchEvent(new Event('change', { bubbles: true }));
    expect(p.draft.title).toBe('La pasarela del faro');
    p.analyze();
    expect(document.getElementById('ed-status')!.textContent).toMatch(/Se resuelve en 1 acción/);
  });

  it('guarda el borrador en localStorage', () => {
    p.apply({ ok: true, cell: [0, 0, 2], shape: 'cube' }, 'path');
    expect(JSON.parse(localStorage.getItem('faro.editor')!).draft.blocks.length).toBe(p.draft.blocks.length);
  });
});
