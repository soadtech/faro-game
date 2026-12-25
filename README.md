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
  core/solver.ts       solucionador (pistas, check-levels y tests)
  camera/IsoCamera.ts  cámara ortográfica isométrica y vista "revelar el truco"
  world/PathGraph.ts   grafo de caminos: conecta lo que SE VE contiguo
  world/Level.ts       construye un nivel a partir de sus datos
  world/Mechanism.ts   base de las piezas móviles (estados, arrastre, encaje)
  world/Rotor.ts       plataformas giratorias
  world/Slider.ts      plataformas deslizantes y ascensores
  world/shapes.ts      escaleras y rampas
  world/decor.ts       arcos, cúpulas, ventanas, cornisas y el faro
  world/Environment.ts cielo, nubes, islas lejanas, motas de luz y pájaros
  audio/GameAudio.ts   música generativa y efectos con Web Audio
  world/grid.ts        utilidades de cuadrícula
  world/materials.ts   paleta y geometría compartida
  actors/Hero.ts       personaje y movimiento
  levels/              datos de cada nivel
public/models/         modelos .glb exportados de Blender
```

## Añadir un nivel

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
