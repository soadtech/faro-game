import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Hero } from '../src/actors/Hero';
import { LEVELS } from '../src/levels';
import { Effects } from '../src/world/Effects';
import { Level } from '../src/world/Level';

describe('pulido', () => {
  it('el personaje cruza la ilusión del nivel 1, avisa del salto y celebra sin errores', () => {
    const lv = new Level(LEVELS[0]);
    lv.applyState([1], 0); // la plataforma girada toca la torre lejana
    const hero = new Hero();
    hero.place(lv.graph.get(6, 0, 2)!); // extremo de la plataforma girada
    let jumps = 0, arrived = false;
    hero.onIllusion = (a, b) => { jumps++; expect(a.distanceTo(b)).toBeGreaterThan(1); };
    hero.onArrive = () => (arrived = true);
    expect(hero.walkTo(lv.graph, lv.goalNode!)).toBe(true);
    for (let i = 0; i < 600 && !arrived; i++) hero.update(1 / 60, i / 60, true);
    expect(arrived).toBe(true);
    expect(jumps).toBe(1);
    hero.celebrate();
    for (let i = 0; i < 120; i++) hero.update(1 / 60, 10 + i / 60, true);
    expect(hero.mesh.position.distanceTo(lv.goalNode!.center)).toBeLessThan(1e-6);
  });

  it('los efectos aparecen y se limpian solos', () => {
    const fx = new Effects();
    fx.puff(new THREE.Vector3(), 6);
    fx.ring(new THREE.Vector3());
    fx.sparkle(new THREE.Vector3(), 10);
    expect(fx.root.children.length).toBe(17);
    for (let i = 0; i < 180; i++) fx.update(1 / 60);
    expect(fx.root.children.length).toBe(0);
  });
});

describe('modelo de la farolera', () => {
  it('el glb de Blender trae las piezas animadas y materiales de la paleta', async () => {
    const { readFileSync } = await import('node:fs');
    const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
    const buf = readFileSync('public/models/farolera.glb');
    const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
    for (const name of ['Farolera', 'Cape', 'Head', 'Arm', 'ArmL', 'Scarf', 'Lantern', 'FootL', 'FootR']) {
      expect(gltf.scene.getObjectByName(name), name).toBeTruthy();
    }
    const mats = new Set<string>();
    gltf.scene.traverse(o => { if (o instanceof THREE.Mesh) mats.add(o.material.name); });
    expect([...mats].sort()).toEqual(['blush', 'boots', 'cape', 'eye', 'glass', 'scarf', 'skin', 'trim']);
    // El farol cuelga del brazo, y mira hacia +Z (el «adelante» del juego)
    const lantern = gltf.scene.getObjectByName('Lantern')!;
    expect(lantern.parent?.name).toBe('Arm');
    const face = gltf.scene.getObjectByName('Face')!.getWorldPosition(new THREE.Vector3());
    expect(face.z).toBeGreaterThan(0);
  });
});
