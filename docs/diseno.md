# Faro — documento de diseño

Decisiones de identidad tomadas antes de la primera demo. El objetivo es que el
juego tenga sello propio: todo sale de dos ideas, **la niebla** y **la luz**.

## Premisa

El archipiélago del cielo vivía alrededor de sus faros. Una noche, una niebla
subió desde el mar de nubes, apagó los faros uno a uno y se tragó las islas.

La **farolera**, la última guardiana, sube de isla en isla con su farol. Cada
faro que enciende disipa la niebla a su alrededor y deja ver la isla siguiente.

Se cuenta con muy poco texto: una frase al empezar cada capítulo y lo que se ve
al encender cada faro (la niebla se retira).

## Protagonista: la farolera

- Silueta triangular: capa larga hasta los pies y capucha terminada en punta.
- Farol de latón colgado de la mano; es la única luz cálida de la escena.
- Colores: capa azul petróleo, ribete de latón, botas oscuras. Así destaca sobre
  la arquitectura clara y los cielos cálidos.
- Animación por piezas (sin esqueleto): pasos, vuelo de la capa, balanceo del
  farol, mirar alrededor, celebrar.
- El modelo se genera con `scripts/blender/farolera.py` y se exporta a
  `public/models/farolera.glb`. El juego cambia sus materiales por los de la
  paleta del juego, según el nombre de cada material.

## Capítulos

| Capítulo | Cielo | Mecánicas | Frase de apertura |
|---|---|---|---|
| I · Las islas del alba | Atardecer cálido | Andar, ruedas, ilusiones | «La niebla se llevó las islas. Solo queda una luz.» |
| II · La muralla de la mañana | Mañana | Ascensores, deslizadores, botones, girar la vista | «Detrás de cada faro, otra isla espera.» |
| III · El crepúsculo de cristal | Crepúsculo | Luz y espejos | «Hay caminos que solo existen mientras alguien los ilumina.» |
| IV · La noche del último faro | Noche | Todo combinado | «El último faro es el más alto.» |
| V · Las islas lejanas (tras el final) | Amanecer y mañana | Todo, en niveles largos y con ciudades | «Más allá de la niebla, otras islas esperaban su luz.» |

## Mecánica propia: luz y espejos

- Un **foco** lanza un haz recto en horizontal, siempre a la altura de su casilla.
  Los focos pueden ser fijos o giratorios (cuatro direcciones, como las ruedas).
- Un **espejo** desvía el haz 90°. Los espejos giratorios alternan entre las dos
  diagonales al tocarlos.
- Las **pasarelas de cristal** solo son sólidas mientras el haz las atraviesa.
  Sin luz se ven translúcidas y no se puede pisar sobre ellas.
- Las **piezas que se mueven cortan la luz**: una rueda, un deslizador o un
  ascensor en mitad del haz lo detiene. Es el núcleo de los niveles 11 y 12:
  la pieza que te lleva hasta el puente es la misma que lo deja a oscuras, y hay
  que apartarla después de usarla.

Niveles del capítulo III: 9 «El puente de cristal» (girar un foco), 10 «El espejo
de dos puentes» (repartir la luz), 11 «La rueda que corta la luz» (rueda + espejo)
y 12 «El ascensor y el espejo» (ascensor + botón que gira el espejo).

## Capítulo IV y final

De noche, todo combinado:

- 13 «Un haz, dos puentes»: un solo haz enciende dos puentes si el espejo lo
  dobla; al final, la torre del faro se une al cristal por una ilusión.
- 14 «El cristal desde el otro lado»: el puente de cristal solo toca la cornisa
  alta girando la vista; una rueda completa el camino.
- 15 «El Faro Mayor»: ascensor, botón y espejo, bajar el ascensor para que pase
  la luz, escalera y, girando la vista, la cima. El Gran Faro es el faro normal
  a escala 1,6 (`{ type: 'lighthouse', scale: 1.6 }`).

Al encender el Gran Faro empieza la cinemática final (unos 49 s): ella le
devuelve la llama, la niebla se retira, las islas y los barcos vuelven, alza el
farol hacia la estrella de la vieja farolera (que brilla más) y amanece. «Fin ·
Gracias por jugar». Se puede volver a ver desde el menú («Ver el final») cuando
todos los niveles están completados.
- El haz avanza por el aire y por el cristal; se detiene al chocar con cualquier
  otro bloque.
- La luz es física, no hace trucos de perspectiva. Las ilusiones siguen siendo
  cosa de la cámara. Combinar las dos es el material del capítulo IV.

## Lo que evitamos

Para no parecernos a Monument Valley: nada de compañero que hace de puente ni de
manivelas que giran toda la estructura. Las mecánicas nuevas salen de la luz y la
niebla.

## Capítulo V: las islas lejanas

Se juega después del final (el Faro Mayor lleva `finale: true`: es el nivel que
lanza la cinemática, aunque ya no sea el último). Niveles más largos, rodeados
de torres decorativas (`tower()` y `city()` en `src/levels/helpers.ts`, con el
adorno nuevo `spire`, la aguja):

- 16 «El palacio de las cúpulas» (5 acciones): ir y volver montada en la rueda
  para pisar el botón que alinea la rueda del patio; girar la vista al final.
- 17 «La muralla de los espejos» (8 acciones): dos focos, un espejo y el
  ascensor que corta el haz de arriba.
- 18 «La ciudad de las torres» (7 acciones): rueda y botón, foco y cristal, y
  la terraza alta que solo toca el cristal en la vista 3.

Para comprobar que no hay atajos por ilusiones no previstas sirve listar todas
las uniones de un nivel en cada combinación de piezas y vistas: a ojo, las
alineaciones en diagonal pasan desapercibidas.

## El juego largo: 36 niveles, siete capítulos

Orden (src/levels/index.ts) y capítulos (src/levels/chapters.ts, definidos por el
título de su primer nivel, para poder insertar niveles sin renumerar):

| Capítulo | Niveles | Lo nuevo |
|---|---|---|
| I · Las islas del alba | 1–3 | Ilusiones básicas |
| II · La muralla de la mañana | 4–8 | Vista giratoria, botones, ascensores |
| III · El crepúsculo de cristal | 9–12 | Luz, espejos y cristal |
| IV · Las islas lejanas | 13–18 | Niveles largos con ciudades |
| V · Las hogueras del camino | 19–22 | **Braseros**: hay que pisarlos todos antes de que se abra el faro |
| VI · Los arcos gemelos | 23–28 | **Portales**: entrar en un arco lleva al otro si los dos tienen suelo |
| VII · La noche del último faro | 29–36 | Todo mezclado; el Faro Mayor (`finale`) cierra el juego |

- **Chispas de luz** (`spark`): coleccionable opcional, fuera del camino de la
  solución. Se guardan aparte y se cuentan en el menú y en el cartel de victoria.
- **Progreso por título** (src/core/progress.ts): los títulos deben ser únicos.
  Las partidas del formato antiguo (por índice) se migran con `LEGACY_ORDER`.
- Para probar un nivel suelto: `#try=level19` en desarrollo y
  `npx vite-node scripts/check-one.ts src/levels/level19.ts` (solución, chispa y
  todas las uniones lejanas: cada una tiene que ser intencionada).
