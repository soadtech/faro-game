// @vitest-environment happy-dom
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Cinema, Game } from '../src/core/Game';
import { Story } from '../src/ui/Story';
import { ENV } from '../src/world/materials';

function setup() {
  document.body.innerHTML = `<section id="story"><p class="story-line"></p><div class="story-title"></div><button class="story-skip"></button></section>`;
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
  it('se apagan los faros, la farolera enciende el suyo y termina sola', async () => {
    vi.useFakeTimers();
    const s = setup();
    const done = s.story.play();
    const c = s.cinema!;
    expect(c.scene).toBeInstanceOf(THREE.Scene);
    let t = 0, fogAtNight = 0;
    const subtitles = new Set<string>();
    while (t < 40 && s.cinema) {
      c.update(1 / 30, t);
      t += 1 / 30;
      if (Math.abs(t - 20) < 0.02) fogAtNight = ENV.uFogHigh.value;
      subtitles.add(document.querySelector('.story-line')!.textContent!);
      vi.advanceTimersByTime(1000 / 30);
    }
    await done;
    expect(s.cinema).toBeNull();
    expect(fogAtNight).toBeGreaterThan(3);              // de noche la niebla está alta
    expect(s.sounds).toContain('ignite');                // la farolera llegó y encendió su faro
    expect(s.sounds.filter(x => x === 'tap')).toHaveLength(6); // seis faros apagados
    expect(subtitles.size).toBeGreaterThanOrEqual(6);
    expect(ENV.uFogHigh.value).toBe(s.saved.fog);        // el cielo y la niebla vuelven a ser los del juego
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
