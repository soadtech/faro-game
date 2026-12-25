// Fuentes incluidas en el juego: funcionan sin conexión y no se piden a terceros
import '@fontsource/cinzel/600.css';
import '@fontsource/cinzel/700.css';
import '@fontsource/josefin-sans/400.css';
import '@fontsource/josefin-sans/600.css';
import '@fontsource/josefin-sans/700.css';
import './style.css';
import { GameAudio } from './audio/GameAudio';
import { Game } from './core/Game';
import { Tutorial } from './ui/Tutorial';
import { Story } from './ui/Story';
import { CHAPTERS, chapterOf } from './levels/chapters';
import { LEVELS } from './levels';
import type { Editor } from './editor/Editor';
import type { LevelDef, SaveState, SoundEvent } from './types';
import { DEFAULT_SKY } from './world/materials';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');
const tipEl = $('tip');
const revealBtn = $<HTMLButtonElement>('reveal');

// ---------- Progreso ----------
const DONE_KEY = 'faro.done';
const done = new Set<number>();
try { for (const i of JSON.parse(localStorage.getItem(DONE_KEY) ?? '[]')) done.add(Number(i)); } catch { /* sin almacenamiento */ }
const isUnlocked = (i: number) => i === 0 || done.has(i - 1);
const LAST_KEY = 'faro.last';
/**
 * Nivel con el que sigue "Jugar": el último que se jugó; si ya estaba
 * completado, el siguiente. Sin historial, el primero sin completar.
 */
function nextLevel() {
  let last = NaN;
  try { last = Number(localStorage.getItem(LAST_KEY) ?? NaN); } catch { /* sin almacenamiento */ }
  if (Number.isInteger(last) && last >= 0 && last < LEVELS.length) {
    if (!done.has(last)) return last;
    if (last + 1 < LEVELS.length) return last + 1;
    const pending = LEVELS.findIndex((_, k) => !done.has(k));
    return pending === -1 ? last : pending;
  }
  const i = LEVELS.findIndex((_, k) => !done.has(k));
  return i === -1 ? LEVELS.length - 1 : i;
}
function rememberLevel(i: number) {
  try { localStorage.setItem(LAST_KEY, String(i)); } catch { /* sin almacenamiento */ }
}
function markDone(i: number) {
  done.add(i);
  try { localStorage.setItem(DONE_KEY, JSON.stringify([...done])); } catch { /* sin almacenamiento */ }
}
const playLabel = () => (done.size > 0 && done.size < LEVELS.length ? 'Continuar' : 'Jugar');

// ---------- Avisos ----------
let tipTimer = 0;
function tip(text: string, ms = 4000) {
  tipEl.textContent = text;
  clearTimeout(tipTimer);
  if (text) tipTimer = window.setTimeout(() => (tipEl.textContent = ''), ms);
}

// ---------- Vibración (móviles) ----------
const HAPTICS_KEY = 'faro.haptics';
const canVibrate = 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;
let haptics = localStorage.getItem(HAPTICS_KEY) !== 'off';
const BUZZ: Partial<Record<SoundEvent, number | number[]>> = {
  settle: 8, press: 18, blocked: [12, 40, 12], win: [20, 60, 20, 60, 40], illusion: 6,
};
function buzz(e: SoundEvent) {
  const p = BUZZ[e];
  if (canVibrate && haptics && p !== undefined) navigator.vibrate(p);
}

// ---------- Juego y audio ----------
// Cuando se publica como artifact de claude.ai, esto conserva la partida al recargar
interface Hot { ready?(cb: (d: Partial<SaveState>) => void): void; snapshot?(fn: () => SaveState): void; data?: Partial<SaveState> }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

const audio = new GameAudio();
let winTimer = 0;

// Editor de niveles (solo en desarrollo; en la build no existe)
let editor: Editor | null = null;
/** Se está probando el nivel del editor */
let testing = false;

const game = new Game(stage, {
  onWin: () => {
    if (testing) {
      tip('¡Nivel superado! Volviendo al editor…');
      winTimer = window.setTimeout(() => { if (testing) void openEditor(); }, 3800);
      return;
    }
    markDone(game.currentLevel);
    const last = game.currentLevel === game.levelCount - 1;
    $('win-kicker').textContent = last ? 'Todos los niveles completados' : `Nivel ${game.currentLevel + 1} completado`;
    $('win-title').textContent = last ? 'El Faro Mayor vuelve a brillar' : 'Has llegado al faro';
    $('win-text').textContent = last ? 'Has devuelto la luz a todas las islas. Gracias por jugar.' : 'El camino solo existía visto desde este ángulo.';
    $('w-next').hidden = last;
    // Espera a que el faro se encienda antes de mostrar el cartel
    // Tras encender el faro (la farolera le pasa la luz) y volver la cámara
    winTimer = window.setTimeout(() => {
      if (screen !== 'game') return;
      // Tras el Faro Mayor, la cinemática final y después el cartel
      if (last) void playStory(() => show('win'), 0, 'ending');
      else show('win');
    }, reduceMotion ? 1600 : 3800);
  },
  onTip: tip,
  onChange: () => {
    hot?.snapshot?.(() => game.snapshot());
    $<HTMLButtonElement>('undo').disabled = !game.canUndo;
  },
  onSound: (e, v) => { audio.play(e, v); buzz(e); },
}, { reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches });

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STORY_KEY = 'faro.story';
const story = new Story(game, { sound: e => audio.play(e) }, $('story'));
const storySeen = () => { try { return localStorage.getItem(STORY_KEY) === '1'; } catch { return true; } };

/** Pone la cinemática; al acabar (o saltarla) sigue con "then" */
async function playStory(then: () => void, from = 0, kind: 'intro' | 'ending' = 'intro') {
  show('story');
  game.setPaused(true);
  await story.play(from, kind);
  if (kind === 'intro') try { localStorage.setItem(STORY_KEY, '1'); } catch { /* sin almacenamiento */ }
  game.setPaused(false);
  if (screen === 'story') then();
}

const tutorial = new Tutorial(game, { tip, playing: () => screen === 'game' && !game.introPlaying });

// Fundido con los colores del cielo del nivel que viene
const fadeEl = document.createElement('div');
fadeEl.id = 'fade';
stage.append(fadeEl);
let fadingNow = false;
function fadeThrough(index: number, fn: () => void) {
  if (reduceMotion || fadingNow) { if (!fadingNow) fn(); return; }
  fadingNow = true;
  const sky = LEVELS[index]?.sky ?? DEFAULT_SKY;
  fadeEl.style.background = `linear-gradient(${hex(sky.top)}, ${hex(sky.mid)} 55%, ${hex(sky.low)})`;
  document.body.classList.add('fading');
  setTimeout(() => {
    fn();
    // Dos fotogramas para que el nivel nuevo ya esté pintado antes de descubrirlo
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.body.classList.remove('fading');
      fadingNow = false;
    }));
  }, 380);
}

// ---------- Pantallas ----------
type Screen = 'title' | 'intro' | 'story' | 'game' | 'levels' | 'options' | 'help' | 'paused' | 'win' | 'editor';
let screen: Screen = 'title';
/** A dónde vuelve "Volver" desde niveles, opciones o ayuda */
let returnTo: Screen = 'title';

function show(next: Screen, focus = true) {
  screen = next;
  document.body.dataset.screen = next;
  for (const el of document.querySelectorAll<HTMLElement>('.screen')) el.hidden = el.id !== next;
  if (next === 'game' || next === 'intro') (document.activeElement as HTMLElement | null)?.blur();
  else if (focus) focusables()[0]?.focus({ preventScroll: true });
}

/** Elementos navegables con flechas en la pantalla actual */
function focusables(): HTMLElement[] {
  const el = document.getElementById(screen);
  if (!el) return [];
  return [...el.querySelectorAll<HTMLElement>('button:not([disabled]),input')].filter(b => b.offsetParent !== null);
}

function openPanel(p: 'levels' | 'options' | 'help') {
  returnTo = screen === 'paused' ? 'paused' : 'title';
  if (p === 'levels') renderLevels();
  show(p);
}

// ---------- Título ----------
let started = false;
function enterMenu() {
  if (started) return;
  started = true;
  audio.unlock();
  $('press').hidden = true;
  $('main-menu').hidden = false;
  $('m-play').textContent = playLabel();
  $('m-ending').hidden = done.size < LEVELS.length;
  focusables()[0]?.focus({ preventScroll: true });
}

function toTitle() {
  clearTimeout(winTimer);
  clearTimeout(bannerTimer);
  $('chapter').classList.remove('show');
  tutorial.stop();
  testing = false;
  document.body.classList.remove('testing');
  game.setPaused(false);
  game.setAttract(true);
  if (game.currentLevel !== nextLevel() || game.snapshot().won) game.load(nextLevel());
  $('m-play').textContent = playLabel();
  $('m-ending').hidden = done.size < LEVELS.length;
  show('title');
}

// ---------- Partida ----------
function play(index: number) {
  clearTimeout(winTimer);
  if (!testing) rememberLevel(index);
  revealBtn.setAttribute('aria-pressed', 'false');
  tip('');
  // Desde el título, el nivel de fondo ya está cargado: se juega tal cual
  const fromTitle = screen === 'title' || screen === 'intro';
  const reload = index !== game.currentLevel || game.snapshot().won || !fromTitle;
  const go = () => {
    if (reload) game.load(index);
    game.setPaused(false);
    game.setAttract(false);
    show('game');
    showBanner();
  };
  if (reload && !fromTitle) fadeThrough(index, go);
  else go();
}

/** Desde el título: el faro se enciende antes de empezar a jugar */
async function playFromTitle() {
  const index = nextLevel();
  // Antes del primer nivel (o la primera vez que se juega), la historia
  if (index === 0 || !storySeen()) {
    await playStory(() => play(index));
    return;
  }
  if (index !== game.currentLevel || game.snapshot().won) game.load(index);
  game.setPaused(false);
  show('intro');
  await game.playIntro();
  if (screen !== 'intro') return;
  play(index);
}

let bannerTimer = 0;
function showBanner() {
  for (const b of document.querySelectorAll<HTMLElement>('.view-btn')) b.hidden = !game.canRotateView;
  $<HTMLButtonElement>('undo').disabled = !game.canUndo;
  const def = game.currentDef;
  const sky = def.sky ?? DEFAULT_SKY;
  document.body.classList.toggle('night', luminance(sky.top) < 0.35);
  clearTimeout(bannerTimer);
  // Primer nivel de un capítulo: antes, su título y la frase que lo abre
  const ch = chapterOf(game.currentLevel);
  if (!testing && game.currentLevel >= 0 && ch.first === game.currentLevel) {
    $('chapter-num').textContent = `Capítulo ${ch.num}`;
    $('chapter-title').textContent = ch.title;
    $('chapter-line').textContent = `«${ch.line}»`;
    const c = $('chapter');
    c.classList.remove('show');
    void c.offsetWidth;
    c.classList.add('show');
    bannerTimer = window.setTimeout(levelBanner, reduceMotion ? 2500 : 4300);
  } else levelBanner();
}

function levelBanner() {
  const def = game.currentDef;
  $('banner-num').textContent = testing ? 'Prueba del editor' : `Nivel ${game.currentLevel + 1}`;
  $('banner-title').textContent = def.title;
  const b = $('banner');
  b.classList.remove('show');
  void b.offsetWidth; // reinicia la animación
  b.classList.add('show');
  // Si el nivel trae una mecánica nueva, la mano la enseña después del rótulo
  if (!testing) tutorial.begin();
}

function pause() {
  if (screen !== 'game') return;
  if (testing) { void openEditor(); return; }
  game.setPaused(true);
  show('paused');
}

function resume() {
  game.setPaused(false);
  show('game');
}

// ---------- Editor ----------
async function openEditor() {
  if (!import.meta.env.DEV) return;
  clearTimeout(winTimer);
  tutorial.stop();
  if (!editor) {
    const { Editor } = await import('./editor/Editor');
    editor = new Editor(game, {
      play: (def: LevelDef) => {
        editor!.close();
        testing = true;
        document.body.classList.add('testing');
        tip('');
        game.loadDef(def);
        game.setPaused(false);
        show('game');
        showBanner();
      },
      exit: () => {
        editor!.close();
        history.replaceState(null, '', location.pathname + location.search);
        toTitle();
      },
      tip,
    });
  }
  testing = false;
  document.body.classList.remove('testing', 'night');
  game.setPaused(false);
  history.replaceState(null, '', '#editor');
  show('editor', false);
  editor.open();
}

// ---------- Selector de niveles ----------
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
function luminance(n: number) {
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

function renderLevels() {
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
  $('level-grid').replaceChildren(...LEVELS.flatMap((l, i) => {
    const head: HTMLElement[] = [];
    const ch = CHAPTERS.find(c => c.first === i);
    if (ch) {
      const h = document.createElement('h3');
      h.className = 'chapter-h';
      h.textContent = `${ch.num} · ${ch.title}`;
      const small = document.createElement('small');
      small.textContent = isUnlocked(i) ? ch.line : 'Supera el capítulo anterior para descubrirlo';
      h.append(small);
      head.push(h);
    }
    const sky = l.sky ?? DEFAULT_SKY;
    const open = isUnlocked(i);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `card${luminance(sky.top) < 0.35 ? ' night' : ''}`;
    b.style.background = `linear-gradient(160deg, ${hex(sky.top)}, ${hex(sky.mid)} 55%, ${hex(sky.low)})`;
    b.disabled = !open;
    const span = (cls: string, text: string) => {
      const s = document.createElement('span');
      s.className = cls;
      s.textContent = text;
      return s;
    };
    b.append(
      span('n', String(i + 1)),
      span('t', open ? l.title : '???'),
      span('s', done.has(i) ? 'Completado' : open ? 'Disponible' : 'Supera el anterior para abrirlo'),
    );
    if (done.has(i)) {
      const d = span('done', '');
      d.innerHTML = CHECK;
      b.append(d);
    }
    b.setAttribute('aria-label', `Nivel ${i + 1}: ${open ? l.title : 'bloqueado'}${done.has(i) ? ', completado' : ''}`);
    b.addEventListener('click', () => { audio.play('ui'); if (i === 0) void playStory(() => play(0)); else play(i); });
    return [...head, b];
  }));
}

// ---------- Opciones ----------
function bindVolume(id: string, get: () => number, set: (v: number) => void, preview: boolean) {
  const input = $<HTMLInputElement>(id);
  const out = $(`${id}-out`);
  input.value = String(Math.round(get() * 100));
  out.textContent = input.value;
  input.addEventListener('input', () => {
    out.textContent = input.value;
    set(Number(input.value) / 100);
  });
  if (preview) input.addEventListener('change', () => audio.play('tap'));
}
bindVolume('vol-music', () => audio.settings.music, v => audio.setMusic(v), false);
bindVolume('vol-sfx', () => audio.settings.sfx, v => audio.setSfx(v), true);

const fsBtn = $<HTMLButtonElement>('fullscreen');
fsBtn.hidden = !document.fullscreenEnabled;
document.addEventListener('fullscreenchange', () => {
  fsBtn.textContent = document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa';
});
fsBtn.addEventListener('click', () => {
  const req = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  // Si el navegador o el marco lo impiden, se quita la opción
  req.catch(() => { fsBtn.hidden = true; focusables()[0]?.focus(); });
});

// ---------- Botones ----------
const on = (id: string, fn: () => void) => $(id).addEventListener('click', () => { audio.play('ui'); fn(); });
on('press', enterMenu);
on('m-play', () => void playFromTitle());
on('m-levels', () => openPanel('levels'));
on('m-story', () => void playStory(() => show('title')));
on('m-ending', () => void playStory(() => show('title'), 0, 'ending'));
on('m-options', () => openPanel('options'));
on('m-help', () => openPanel('help'));
const hapticsBtn = $<HTMLButtonElement>('haptics');
hapticsBtn.hidden = !canVibrate;
const hapticsLabel = () => (hapticsBtn.textContent = `Vibración: ${haptics ? 'sí' : 'no'}`);
hapticsLabel();
on('haptics', () => {
  haptics = !haptics;
  try { localStorage.setItem(HAPTICS_KEY, haptics ? 'on' : 'off'); } catch { /* sin almacenamiento */ }
  hapticsLabel();
  buzz('press');
});

// Al cambiar de app o bloquear el móvil: pausa y silencio
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (!testing) pause(); audio.suspend(); } else audio.resume();
});

// App instalable y sin conexión (solo en la versión publicada)
if (import.meta.env.PROD && 'serviceWorker' in navigator && isSecureContext) {
  addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* sin soporte: se juega igual */ }); });
}

on('reset-tutorial', () => { tutorial.reset(); tip('Los tutoriales volverán a aparecer.'); });
if (import.meta.env.DEV) {
  // Solo en desarrollo: acceso al editor desde el menú y vuelta desde la prueba
  const b = document.createElement('button');
  b.type = 'button';
  b.id = 'm-editor';
  b.textContent = 'Editor de niveles';
  $('main-menu').append(b);
  on('m-editor', () => void openEditor());
  const back = document.createElement('button');
  back.type = 'button';
  back.id = 'ed-back';
  back.className = 'round';
  back.textContent = 'Volver al editor';
  $('hud').append(back);
  back.addEventListener('click', () => void openEditor());
}
on('pause', pause);
on('p-resume', resume);
on('p-restart', () => play(game.currentLevel));
on('p-levels', () => openPanel('levels'));
on('p-options', () => openPanel('options'));
on('p-title', toTitle);
on('w-next', () => play(game.currentLevel + 1));
on('w-again', () => play(game.currentLevel));
on('w-title', toTitle);
for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => { audio.play('ui'); show(returnTo); });

$('move').addEventListener('click', () => game.moveNearest());
$('undo').addEventListener('click', () => game.undo());
$('hint').addEventListener('click', () => game.hint());
$('view-left').addEventListener('click', () => game.rotateView(-1));
$('view-right').addEventListener('click', () => game.rotateView(1));
revealBtn.addEventListener('click', () => {
  const r = game.toggleReveal();
  revealBtn.setAttribute('aria-pressed', String(r));
  tip(r ? 'Desde otro ángulo se ve la verdad: lo que parecía unido está lejos. Solo encaja en la vista isométrica.' : '');
});

// Pasar el ratón por el menú lo selecciona, como en una consola
document.addEventListener('pointerover', e => {
  if (screen === 'game' || e.pointerType !== 'mouse') return;
  const b = (e.target as HTMLElement).closest<HTMLElement>('.menu button, .card');
  if (b && !b.matches(':disabled') && document.activeElement !== b) {
    b.focus({ preventScroll: true });
    audio.play('ui');
  }
});

// Un toque durante la intro la salta
stage.addEventListener('pointerdown', () => { if (screen === 'intro') game.skipIntro(); });

// ---------- Teclado ----------
// El navegador solo deja sonar audio tras un gesto: se activa con el primer toque o tecla
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => audio.unlock(), true);

addEventListener('keydown', e => {
  if (screen === 'title' && !started) { e.preventDefault(); audio.play('ui'); enterMenu(); return; }
  if (screen === 'intro') { e.preventDefault(); game.skipIntro(); return; }
  if (screen === 'story') { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); story.skip(); } return; }
  if (screen === 'editor') { if (editor?.handleKey(e)) e.preventDefault(); return; }
  if (e.key === 'Escape') {
    if (screen === 'game') pause();
    else if (screen === 'paused') resume();
    else if (screen === 'levels' || screen === 'options' || screen === 'help') show(returnTo);
    return;
  }
  if (screen === 'game') {
    const k = e.key.toLowerCase();
    if (k === 'r') game.moveNearest();
    else if (k === 'q') game.rotateView(-1);
    else if (k === 'e') game.rotateView(1);
    else if (k === 'z' || e.key === 'Backspace') game.undo();
    else if (k === 'h') game.hint();
    return;
  }
  // Flechas: mover la selección entre las opciones de la pantalla
  const onRange = (e.target as HTMLElement).matches?.('input[type=range]');
  const fwd = e.key === 'ArrowDown' || (e.key === 'ArrowRight' && !onRange);
  const bwd = e.key === 'ArrowUp' || (e.key === 'ArrowLeft' && !onRange);
  if (!fwd && !bwd) return;
  const list = focusables();
  if (!list.length) return;
  e.preventDefault();
  const i = list.indexOf(document.activeElement as HTMLElement);
  list[(i + (fwd ? 1 : -1) + list.length) % list.length].focus({ preventScroll: true });
  audio.play('ui');
});

// ---------- Arranque ----------
function boot(state: Partial<SaveState> = {}) {
  $('loading').remove();
  const level = state.level !== undefined && isUnlocked(state.level) ? state.level : nextLevel();
  game.load(level, state.level === level && !state.won ? state : {});
  game.setAttract(true);
  game.start();
  show('title', false);
  $('press').focus({ preventScroll: true });
  // Al guardar un nivel, Vite recarga la página: se vuelve directamente al editor
  // Depuración: #win=3@1.5 gana el nivel 4 y congela el encendido del faro en el segundo 1,5
  const winAt = import.meta.env.DEV && /^#win=(\d+)@(\d+(\.\d+)?)$/.exec(location.hash);
  if (winAt) { play(Number(winAt[1])); setTimeout(() => { game.debugWin(Number(winAt[2])); clearTimeout(winTimer); }, 400); }
  // Depuración: #story=40 abre la cinemática en el segundo 40
  // Depuración: #level=11 abre directamente el nivel 11
  const levelAt = import.meta.env.DEV && /^#level=(\d+)$/.exec(location.hash);
  if (levelAt) play(Number(levelAt[1]) - 1);
  const storyAt = import.meta.env.DEV && /^#story=(\d+(\.\d+)?)$/.exec(location.hash);
  if (storyAt) void playStory(() => show('title'), Number(storyAt[1]));
  // Depuración: #ending=20 abre la cinemática final en el segundo 20
  const endingAt = import.meta.env.DEV && /^#ending=(\d+(\.\d+)?)$/.exec(location.hash);
  if (endingAt) void playStory(() => show('title'), Number(endingAt[1]), 'ending');
  if (import.meta.env.DEV && location.hash === '#editor') {
    started = true;
    $('press').hidden = true;
    $('main-menu').hidden = false;
    void openEditor().then(() => {
      const flash = sessionStorage.getItem('faro.flash');
      if (flash) { tip(flash); sessionStorage.removeItem('faro.flash'); }
    });
  }
}

if (hot?.ready) hot.ready(boot);
else boot(hot?.data);
