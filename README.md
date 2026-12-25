# Faro

Prototipo de un juego de puzles isométrico con geometría imposible, hecho con Three.js, Vite y TypeScript.

## Uso

```bash
npm install
npm run dev        # servidor con recarga al guardar
npm run build      # comprueba tipos y genera dist/
npm run preview    # sirve dist/ para probar la build
npm run check-levels  # resuelve cada nivel y avisa si no tiene solución o se gana sin hacer nada
npm test           # tests del grafo, el solucionador y los niveles (Vitest)
npm run links -- 4 1  # depuración: conexiones del nivel 4 en la vista 1
```

Controles: tocar para andar, arrastrar las piezas con asa. Teclado: `R` mover pieza,
`Q`/`E` girar la vista (en los niveles que lo permiten), `Z` deshacer, `H` pista, `Esc` pausa.

## Estructura

```
src/
  main.ts              arranque y botones de la interfaz
  core/Game.ts         bucle, escena, rotaciones, victoria
  core/Input.ts        toques y arrastres circulares sobre objetos 3D
  core/solver.ts       solucionador (pistas, check-levels, editor y tests)
  editor/              editor de niveles (solo en desarrollo) y serializador a .ts
  camera/IsoCamera.ts  cámara ortográfica isométrica y vista "revelar el truco"
  world/PathGraph.ts   grafo de caminos: conecta lo que SE VE contiguo
  world/Level.ts       construye un nivel a partir de sus datos
  world/Mechanism.ts   base de las piezas móviles (estados, arrastre, encaje)
  world/Rotor.ts       plataformas giratorias
  world/Slider.ts      plataformas deslizantes y ascensores
  world/Light.ts       focos, espejos y el recorrido del haz (enciende el cristal)
  world/Effects.ts     polvo, destellos, anillos y chispas
  world/shapes.ts      escaleras y rampas
  world/decor.ts       arcos, cúpulas, ventanas, cornisas y el faro
  world/Environment.ts cielo, nubes, islas lejanas, motas de luz y pájaros
  audio/GameAudio.ts   música generativa y efectos con Web Audio
  world/grid.ts        utilidades de cuadrícula
  world/materials.ts   paleta y geometría compartida
  actors/Hero.ts       la farolera: modelo, animación y movimiento
  ui/Tutorial.ts       mano animada que enseña cada mecánica
  levels/              datos de cada nivel; chapters.ts agrupa los capítulos
public/models/         modelos .glb exportados de Blender
scripts/blender/       scripts que generan esos modelos
docs/diseno.md         historia, protagonista, capítulos y mecánicas
```

## Modelos de Blender

Los modelos se generan por código, así que se pueden retocar y volver a exportar:

```
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
  -P scripts/blender/farolera.py -- public/models/farolera.glb
```

El juego cambia los materiales del modelo por los de su paleta según su nombre
(`cape`, `trim`, `skin`, `boots`, `glass`) y anima las piezas por su nombre
(`Cape`, `Head`, `Arm`, `Lantern`, `FootL`, `FootR`). Si el modelo no carga, usa
una figura hecha por código con las mismas piezas.

## Publicar

El juego es una web estática (todo queda en `dist/`), instalable como app y jugable sin conexión.

- **itch.io**: `npm run package` genera `faro-web.zip`. En itch.io crea un proyecto
  de tipo HTML, sube el zip y marca «This file will be played in the browser».
- **GitHub Pages**: activa Pages en Settings → Pages → Source: *GitHub Actions*,
  y cada push a `main` lo publica (antes pasa los tests y comprueba los niveles;
  ver `.github/workflows/pages.yml`). Convive con Dokploy: la build usa rutas
  relativas y sirve igual en la raíz de un dominio que en `/faro-game/`.
- **Docker / Dokploy**: el `Dockerfile` construye el juego con Node y lo sirve con
  nginx en el puerto 80 (`nginx.conf`: caché larga para `assets/`, sin caché para
  `index.html` y `sw.js`). En Dokploy: aplicación desde el repositorio, tipo de
  build *Dockerfile*, puerto 80. Para probarlo en local:
  `docker build -t faro . && docker run --rm -p 8080:80 faro`.
- **Cualquier hosting**: `npm run build` y sube el contenido de `dist/`.

Los iconos se generan con `npm run icons` (script en Python sin dependencias).

## Editor de niveles

Con `npm run dev`, en el menú principal aparece **Editor de niveles** (en la build no existe).

- Herramientas a la izquierda (atajos 1–0, X, F, C, B, V, A): bloques, escaleras, ruedas,
  deslizadores, botones, inicio, meta y adornos. Clic en una cara pone el bloque al lado;
  clic en la rejilla lo pone a la altura de la rejilla (`[` y `]`). Mayús+clic o clic derecho borra.
- `R` gira la orientación (escaleras, ruedas, arcos), `Q`/`E` giran la vista, rueda = zoom,
  `Ctrl+Z` / `Ctrl+Mayús+Z` deshacer y rehacer, `P` probar, `Ctrl+S` guardar.
- Las conexiones de la vista actual se dibujan en directo: blancas las reales, doradas las ilusiones.
- El panel **Análisis** resuelve el nivel en cada cambio y muestra la solución más corta, o avisa
  si no tiene solución o si se gana sin hacer nada.
- **Guardar** escribe `src/levels/<nombre>.ts` y lo añade a `LEVELS`. Vite recarga la página y
  el editor vuelve solo. El borrador se conserva en el navegador entre sesiones.

## Añadir un nivel a mano

1. Crea `src/levels/levelN.ts` con un `LevelDef`: bloques (también `stair`/`ramp` con `up`),
   rotores, deslizadores (`locked` = solo los mueven botones), botones, decorado, cielo,
   inicio, meta y, si quieres, `rotateView` (mira `level4.ts` y `level5.ts`).
2. Añádelo a `LEVELS` en `src/levels/index.ts`.
3. Pasa `npm run check-levels` para confirmar que tiene solución.

El cubo `[x, y, z]` ocupa de x a x+1, de y a y+1 y de z a z+1. Cada casilla tiene puertos en
sus bordes; dos casillas se conectan si un puerto de una y el opuesto de la otra coinciden en
3D o **se ven en el mismo punto** desde la cámara. En la vista `(sx, 1, sz)` eso pasa cuando
difieren en k·(sx, 1, sz). Si varias coinciden, gana la unión real y después la más cercana a
la cámara. Usa `npm run links` para ver qué se conecta en cada vista.
