# Faro

Prototipo de un juego de puzles isométrico con geometría imposible, hecho con Three.js, Vite y TypeScript.

## Uso

```bash
npm install
npm run dev        # servidor con recarga al guardar
npm run build      # comprueba tipos y genera dist/
npm run preview    # sirve dist/ para probar la build
npm run check-levels  # resuelve cada nivel y avisa si no tiene solución o se gana sin mover piezas
```

## Estructura

```
src/
  main.ts              arranque y botones de la interfaz
  core/Game.ts         bucle, escena, rotaciones, victoria
  core/Input.ts        toques y arrastres circulares sobre objetos 3D
  camera/IsoCamera.ts  cámara ortográfica isométrica y vista "revelar el truco"
  world/PathGraph.ts   grafo de caminos: conecta lo que SE VE contiguo
  world/Level.ts       construye un nivel a partir de sus datos
  world/Mechanism.ts   base de las piezas móviles (estados, arrastre, encaje)
  world/Rotor.ts       plataformas giratorias
  world/Slider.ts      plataformas deslizantes y ascensores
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

1. Crea `src/levels/levelN.ts` con un `LevelDef`: bloques, rotores, deslizadores,
   decorado, cielo, inicio y meta (mira `level3.ts` como ejemplo completo).
2. Añádelo a `LEVELS` en `src/levels/index.ts`.
3. Pasa `npm run check-levels` para confirmar que tiene solución.

El cubo `[x, y, z]` ocupa de x a x+1, de y a y+1 y de z a z+1. Dos casillas se conectan
si su posición en pantalla `(x−y, z−y)` difiere en 1, aunque estén a distinta altura.
