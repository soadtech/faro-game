import type { LevelDef } from '../types';
import { level1 } from './level1';
import { level2 } from './level2';
import { level3 } from './level3';
import { level4 } from './level4';
import { level5 } from './level5';
import { level6 } from './level6';
import { level7 } from './level7';
import { level8 } from './level8';
import { level9 } from './level9';
import { level10 } from './level10';
import { level11 } from './level11';
import { level12 } from './level12';
import { level13 } from './level13';
import { level14 } from './level14';
import { level15 } from './level15';
import { level16 } from './level16';
import { level17 } from './level17';
import { level18 } from './level18';
import { level19 } from './level19';
import { level20 } from './level20';
import { level21 } from './level21';
import { level22 } from './level22';
import { level23 } from './level23';
import { level24 } from './level24';
import { level25 } from './level25';
import { level26 } from './level26';
import { level27 } from './level27';
import { level28 } from './level28';
import { level29 } from './level29';
import { level30 } from './level30';
import { level31 } from './level31';
import { level32 } from './level32';
import { level33 } from './level33';
import { level34 } from './level34';
import { level35 } from './level35';
import { level36 } from './level36';

/** Orden de los niveles. Para añadir uno: crea levelN.ts, súmalo aquí y pasa `npm run check-levels`. */
export const LEVELS: LevelDef[] = [
  level1, level2, level3,                                   // I · Las islas del alba
  level4, level5, level6, level7, level8,                   // II · La muralla de la mañana
  level9, level10, level11, level12,                        // III · El crepúsculo de cristal
  level16, level17, level18, level21, level22, level23,     // IV · Las islas lejanas
  level20, level29, level30, level31,                       // V · Las hogueras del camino
  level19, level24, level25, level26, level27, level28,     // VI · Los arcos gemelos
  level32, level33, level13, level14, level34, level35, level36, // VII · La noche del último faro
  level15,                                                  // el Faro Mayor: el final
];

/** Orden antiguo (antes de insertar capítulos): solo para leer partidas guardadas del formato anterior */
export const LEGACY_ORDER: LevelDef[] = [
  level1, level2, level3, level4, level5, level6, level7, level8, level9,
  level10, level11, level12, level13, level14, level15, level16, level17, level18,
];
