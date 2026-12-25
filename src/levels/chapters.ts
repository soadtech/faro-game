/** Capítulos de la historia: cada uno empieza en el nivel "first" (índice en LEVELS) */
export interface Chapter {
  num: string;
  title: string;
  /** Frase que abre el capítulo */
  line: string;
  first: number;
}

export const CHAPTERS: Chapter[] = [
  { num: 'I', title: 'Las islas del alba', line: 'La niebla se llevó las islas. Solo queda una luz.', first: 0 },
  { num: 'II', title: 'La muralla de la mañana', line: 'Detrás de cada faro, otra isla espera.', first: 3 },
  { num: 'III', title: 'El crepúsculo de cristal', line: 'Hay caminos que solo existen mientras alguien los ilumina.', first: 8 },
  { num: 'IV', title: 'La noche del último faro', line: 'El último faro es el más alto.', first: 12 },
  { num: 'V', title: 'Las islas lejanas', line: 'Más allá de la niebla, otras islas esperaban su luz.', first: 15 },
];

/** Capítulo al que pertenece un nivel */
export function chapterOf(level: number): Chapter {
  return [...CHAPTERS].reverse().find(c => level >= c.first) ?? CHAPTERS[0];
}
