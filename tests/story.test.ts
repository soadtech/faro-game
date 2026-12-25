// @vitest-environment happy-dom
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Cinema, Game } from '../src/core/Game';
import { Story } from '../src/ui/Story';
import { ENV } from '../src/world/materials';

function setup() {
  document.body.innerHTML = `<section id="story"><div class="story-fade"></div><p class="story-line"></p><div class="story-title"></div><button class="story-skip"></button></section>`;
  let cinema: Cinema | null = null;
  const saved = { fog: ENV.uFogHigh.value, top: ENV.uSkyTop.value.clone() };
  const game = {
    startCinema(c: Cinema) { cinema = c; },
    endCinema() { cinema = null; ENV.uFogHigh.value = saved.fog; ENV.uSkyTop.value.copy(saved.top); },
  } as unknown as Game;
  const sounds: string[] = [];
  const story = new Story(game, { sound: e => sounds.push(e) }, document.getElementById('story')!);
  return { story, sounds, get cinema() { return cinema; }, saved };
}

describe('cinemática de la historia', () => {
  it('la vieja farolera pasa la llama, los faros se apagan, la aprendiz enciende el primero y termina sola', async () => {
    vi.useFakeTimers();
    const s = setup();
    const done = s.story.play();
    const c = s.cinema!;
    expect(c.scene).toBeInstanceOf(THREE.Scene);
    let t = 0, fogAtNight = 0;
    const subtitles = new Set<string>();
    while (t < 80 && s.cinema) {
      c.update(1 / 30, t);
      t += 1 / 30;
      if (Math.abs(t - 47) < 0.02) fogAtNight = ENV.uFogHigh.value;
      subtitles.add(document.querySelector('.story-line')!.textContent!);
      vi.advanceTimersByTime(1000 / 30);
    }
    await done;
    expect(s.cinema).toBeNull();
    expect(fogAtNight).toBeGreaterThan(4.5);            // sin el Faro Mayor la niebla sube
    expect(s.sounds).toContain('ignite');                // la farolera llegó y encendió su faro
    expect(s.sounds.filter(x => x === 'tap')).toHaveLength(7); // siete faros apagados
    expect(s.sounds).toContain('press');                 // la llama pasa a la aprendiz
    expect(s.sounds.indexOf('press')).toBeLessThan(s.sounds.indexOf('ignite'));
    expect(subtitles.size).toBeGreaterThanOrEqual(13);
    expect(ENV.uFogHigh.value).toBe(s.saved.fog);        // el cielo y la niebla vuelven a ser los del juego
    vi.useRealTimers();
  });

  it('el final: el Gran Faro se enciende, las islas vuelven y aparece «Fin»', async () => {
    vi.useFakeTimers();
    const s = setup();
    document.querySelector('.story-title')!.innerHTML = '<span>Faro</span><small></small>';
    const done = s.story.play(0, 'ending');
    const c = s.cinema!;
    let t = 0, fogBefore = 0, fogAfter = 0, titleShown = false;
    const subtitles = new Set<string>();
    while (t < 60 && s.cinema) {
      c.update(1 / 30, t);
      t += 1 / 30;
      if (Math.abs(t - 10) < 0.02) fogBefore = ENV.uFogHigh.value;
      if (Math.abs(t - 30) < 0.02) fogAfter = ENV.uFogHigh.value;
      titleShown ||= document.querySelector('.story-title')!.classList.contains('show');
      subtitles.add(document.querySelector('.story-line')!.textContent!);
      vi.advanceTimersByTime(1000 / 30);
    }
    await done;
    expect(s.cinema).toBeNull();
    expect(s.sounds.filter(x => x === 'win')).toHaveLength(1);      // el Gran Faro se enciende una vez
    expect(s.sounds.filter(x => x === 'tap').length).toBeGreaterThanOrEqual(7); // la llama y los seis faros de las islas
    expect(fogAfter).toBeLessThan(fogBefore - 5);                    // la niebla se retira
    expect(subtitles.size).toBeGreaterThanOrEqual(7);
    expect(titleShown).toBe(true);
    expect(document.querySelector('.story-title span')!.textContent).toBe('Fin');
    expect(ENV.uFogHigh.value).toBe(s.saved.fog);
    vi.useRealTimers();
  });

    it('el botón Saltar la termina enseguida', async () => {
    vi.useFakeTimers();
    const s = setup();
    const done = s.story.play();
    s.cinema!.update(1 / 30, 0);
    (document.querySelector('.story-skip') as HTMLButtonElement).click();
    vi.advanceTimersByTime(700);
    await done;
    expect(s.cinema).toBeNull();
    vi.useRealTimers();
  });
});
