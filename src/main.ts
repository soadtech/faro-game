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
import { LEGACY_ORDER, LEVELS } from './levels';
import { Progress } from './core/progress';
import type { Editor } from './editor/Editor';
import type { LevelDef, SaveState, SoundEvent } from './types';
import { DEFAULT_SKY } from './world/materials';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $('stage');
const tipEl = $('tip');
const revealBtn = $<HTMLButtonElement>('reveal');

// ---------- Progreso ----------
const progress = new Progress(LEVELS, LEGACY_ORDER);
const isUnlocked = (i: number) => progress.isUnlocked(i);
const nextLevel = () => progress.next();
const rememberLevel = (i: number) => progress.remember(i);
const markDone = (i: number) => progress.markDone(i);
const playLabel = () => (progress.doneCount > 0 && progress.doneCount < LEVELS.length ? 'Continuar' : 'Jugar');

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
  settle: 8, press: 18, blocked: [12, 40, 12], win: [20, 60, 20, 60, 40], illusion: 6, light: [6, 30, 6],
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
  isSparkTaken: i => progress.hasSpark(i),
  onSpark: () => {
    if (testing || game.currentLevel < 0) return;
    progress.takeSpark(game.currentLevel);
    tip(`Chispa de luz recogida · ${progress.sparkCount} de ${progress.sparkTotal}`);
  },
  onWin: () => {
    if (testing) {
      tip('¡Nivel superado! Volviendo al editor…');
      winTimer = window.setTimeout(() => { if (testing) void openEditor(); }, 3800);
      return;
    }
    markDone(game.currentLevel);
    const last = game.currentLevel === game.levelCount - 1;
    const finale = !!LEVELS[game.currentLevel].finale;
    $('win-kicker').textContent = last ? 'Todos los niveles completados' : `Nivel ${game.currentLevel + 1} completado`;
    $('win-title').textContent = finale ? 'El Faro Mayor vuelve a brillar' : last ? 'Las islas lejanas brillan' : 'Has llegado al faro';
    $('win-text').textContent = finale ? 'Has devuelto la luz a todas las islas. Más allá de la niebla te esperan las islas lejanas.'
      : last ? 'Has encendido hasta el último faro. Gracias por jugar.' : 'El camino solo existía visto desde este ángulo.';
    $('w-next').hidden = last;
    const lv = LEVELS[game.currentLevel];
    $('win-spark').hidden = !lv.spark;
    $('win-spark').textContent = progress.hasSpark(game.currentLevel)
      ? `✦ Chispa recogida · ${progress.sparkCount} de ${progress.sparkTotal}`
      : '✧ Aquí se esconde una chispa de luz';
    // Espera a que el faro se encienda antes de mostrar el cartel
    // Tras encender el faro (la farolera le pasa la luz) y volver la cámara
    winTimer = window.setTimeout(() => {
      if (screen !== 'game') return;
      // Tras el Faro Mayor, la cinemática final y después el cartel
      if (finale) void playStory(() => show('win'), 0, 'ending');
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
/** Pone al día el menú principal: "Jugar" o "Continuar", y "Ver el final" si está todo completado */
function refreshMenu() {
  $('m-play').textContent = playLabel();
  $('m-ending').hidden = !progress.isDone(LEVELS.findIndex(l => l.finale));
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
  refreshMenu();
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
      span('s', progress.isDone(i) ? 'Completado' : open ? 'Disponible' : 'Supera el anterior para abrirlo'),
    );
    if (l.spark && open) b.append(span(`spark${progress.hasSpark(i) ? ' got' : ''}`, progress.hasSpark(i) ? '✦' : '✧'));
    if (progress.isDone(i)) {
      const d = span('done', '');
      d.innerHTML = CHECK;
      b.append(d);
    }
    b.setAttribute('aria-label', `Nivel ${i + 1}: ${open ? l.title : 'bloqueado'}${progress.isDone(i) ? ', completado' : ''}`);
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
on('m-play', () => void playFromTitle());
on('m-levels', () => openPanel('levels'));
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
  refreshMenu();
  focusables()[0]?.focus({ preventScroll: true });
  // Al guardar un nivel, Vite recarga la página: se vuelve directamente al editor
  // Depuración: #win=3@1.5 gana el nivel 4 y congela el encendido del faro en el segundo 1,5
  const winAt = import.meta.env.DEV && /^#win=(\d+)@(\d+(\.\d+)?)$/.exec(location.hash);
  if (winAt) { play(Number(winAt[1])); setTimeout(() => { game.debugWin(Number(winAt[2])); clearTimeout(winTimer); }, 400); }
  // Depuración: #story=40 abre la cinemática en el segundo 40
  // Depuración: #level=11 abre directamente el nivel 11
  const levelAt = import.meta.env.DEV && /^#level=(\d+)$/.exec(location.hash);
  if (levelAt) play(Number(levelAt[1]) - 1);
  // Depuración: #try=level19 abre src/levels/level19.ts aunque no esté en la lista
  const tryAt = import.meta.env.DEV && /^#try=(\w+)$/.exec(location.hash);
  if (tryAt) {
    const files = import.meta.glob<Record<string, LevelDef>>('./levels/level*.ts');
    void files[`./levels/${tryAt[1]}.ts`]?.().then(m => {
      const def = Object.values(m)[0];
      show('game');
      game.loadDef(def);
    });
  }
  const storyAt = import.meta.env.DEV && /^#story=(\d+(\.\d+)?)$/.exec(location.hash);
  if (storyAt) void playStory(() => show('title'), Number(storyAt[1]));
  // Depuración: #ending=20 abre la cinemática final en el segundo 20
  const endingAt = import.meta.env.DEV && /^#ending=(\d+(\.\d+)?)$/.exec(location.hash);
  if (endingAt) void playStory(() => show('title'), Number(endingAt[1]), 'ending');
  if (import.meta.env.DEV && location.hash === '#editor') {
    void openEditor().then(() => {
      const flash = sessionStorage.getItem('faro.flash');
      if (flash) { tip(flash); sessionStorage.removeItem('faro.flash'); }
    });
  }
}

if (hot?.ready) hot.ready(boot);
else boot(hot?.data);
