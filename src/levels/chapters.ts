import { LEVELS } from './index';

/** Capítulos de la historia: cada uno empieza en el nivel "first" (índice en LEVELS) */
export interface Chapter {
  num: string;
  title: string;
  /** Frase que abre el capítulo */
  line: string;
  first: number;
}

/** Se definen por el título de su primer nivel: así se pueden insertar niveles sin renumerar */
const DEFS: { title: string; line: string; start: string }[] = [
  { title: 'Las islas del alba', line: 'La niebla se llevó las islas. Solo queda una luz.', start: 'La pasarela del faro' },
  { title: 'La muralla de la mañana', line: 'Detrás de cada faro, otra isla espera.', start: 'Las cuatro caras' },
  { title: 'El crepúsculo de cristal', line: 'Hay caminos que solo existen mientras alguien los ilumina.', start: 'El puente de cristal' },
  { title: 'Las islas lejanas', line: 'Más allá de la niebla, otras islas esperaban su luz.', start: 'El palacio de las cúpulas' },
  { title: 'Las hogueras del camino', line: 'El faro duerme hasta que arde la última hoguera.', start: 'Las tres hogueras' },
  { title: 'Los arcos gemelos', line: 'Hay puertas que se abren en dos sitios a la vez.', start: 'Los arcos gemelos' },
  { title: 'La noche del último faro', line: 'El último faro es el más alto.', start: 'Las brasas del espejo' },
];

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export const CHAPTERS: Chapter[] = DEFS.map(d => ({ title: d.title, line: d.line, first: LEVELS.findIndex(l => l.title === d.start) }))
  .sort((a, b) => a.first - b.first)
  .map((c, i) => ({ ...c, num: ROMAN[i] }));

/** Capítulo al que pertenece un nivel */
export function chapterOf(level: number): Chapter {
  return [...CHAPTERS].reverse().find(c => level >= c.first) ?? CHAPTERS[0];
}
