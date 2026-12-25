import type { LevelDef } from '../types';

/**
 * Progreso guardado por título de nivel (no por posición), para poder
 * insertar niveles y capítulos sin estropear las partidas guardadas.
 */
const DONE_KEY = 'faro.done.v2';
const SPARK_KEY = 'faro.sparks';
const LAST_KEY = 'faro.last.v2';
/** Formato antiguo: índices de la lista de niveles tal como era */
const OLD_DONE = 'faro.done';
const OLD_LAST = 'faro.last';

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };
const list = (k: string): string[] => { try { const v = JSON.parse(read(k) ?? '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };

export class Progress {
  private done: Set<string>;
  private sparks: Set<string>;
  private last: string | null;

  /** legacy: el orden antiguo de los niveles, para leer partidas del formato anterior */
  constructor(private levels: LevelDef[], legacy: LevelDef[]) {
    this.done = new Set(list(DONE_KEY));
    this.sparks = new Set(list(SPARK_KEY));
    this.last = read(LAST_KEY);
    if (read(DONE_KEY) === null && read(OLD_DONE) !== null) {
      for (const i of list(OLD_DONE)) { const l = legacy[Number(i)]; if (l) this.done.add(l.title); }
      const oldLast = legacy[Number(read(OLD_LAST))];
      if (oldLast) this.last = oldLast.title;
      this.save();
    }
  }

  private save() {
    write(DONE_KEY, JSON.stringify([...this.done]));
    write(SPARK_KEY, JSON.stringify([...this.sparks]));
    if (this.last !== null) write(LAST_KEY, this.last);
  }

  private title(i: number) { return this.levels[i]?.title ?? ''; }

  isDone(i: number) { return this.done.has(this.title(i)); }
  get doneCount() { return this.levels.filter(l => this.done.has(l.title)).length; }
  markDone(i: number) { this.done.add(this.title(i)); this.save(); }
  /** Se abre el primero y cada uno tras completar el anterior */
  isUnlocked(i: number) { return i === 0 || this.isDone(i - 1); }

  hasSpark(i: number) { return this.sparks.has(this.title(i)); }
  takeSpark(i: number) { this.sparks.add(this.title(i)); this.save(); }
  get sparkCount() { return this.levels.filter(l => l.spark && this.sparks.has(l.title)).length; }
  get sparkTotal() { return this.levels.filter(l => l.spark).length; }

  remember(i: number) { this.last = this.title(i); this.save(); }

  /**
   * Nivel con el que sigue "Jugar": el último que se jugó; si ya estaba
   * completado, el siguiente abierto. Sin historial, el primero sin completar.
   */
  next(): number {
    const n = this.levels.length;
    const last = this.levels.findIndex(l => l.title === this.last);
    const pending = this.levels.findIndex((_, k) => !this.isDone(k) && this.isUnlocked(k));
    if (last >= 0) {
      if (!this.isDone(last)) return last;
      if (last + 1 < n && this.isUnlocked(last + 1) && !this.isDone(last + 1)) return last + 1;
      return pending === -1 ? last : pending;
    }
    return pending === -1 ? n - 1 : pending;
  }
}
