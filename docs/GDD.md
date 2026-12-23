# Game Design Document (GDD) v0.1

## Confirmado

EDND es un plataformas 2D de descenso vertical. El protagonista salta al pozo (salto de fe) en busca de algo preciado. Al final encuentra a su gato perdido. Siete niveles, tres secciones por nivel (21 en total). Arte pixel art retro inspirado en NES/GBA y música chiptune, electro y frenética. Menú inicial: Start, Options, FAQ.

## Niveles

| Nivel | Entorno y amenazas confirmadas                                                               |
| ----- | -------------------------------------------------------------------------------------------- |
| 1     | Brotes de árboles, gusanos, larvas e insectos pequeños (posibles enemigos).                  |
| 2     | Menos luz natural; insectos agresivos.                                                       |
| 3     | Sin luz natural; enemigos bioluminiscentes, luciérnagas aliadas, larvas y babosas luminosas. |
| 4     | Vapores y gases desde paredes y pisos, más pinchos, enemigos acorazados y pesados.           |
| 5     | Calor, lava, chispas y llamas; caracoles blindados y enemigos de fuego.                      |
| 6     | Ruinas de civilización antigua, insectos muertos, enemigos etéreos; predominan fuego y lava. |
| 7     | Lava y fuego azules, mayor calor, dragones y criaturas extrañas.                             |

Prólogo y reencuentro final no cuentan como niveles adicionales.

## Movimiento y combate confirmados

- Movimiento horizontal y salto simple, sin doble salto.
- Coyote time, wall slide, wall jump y jump sustain.
- Wall jump repetible incluso en la misma pared; agarre de duración limitada, fatiga y caída al agotarse. Presupuesto compartido sin recuperación aérea. Valores experimentales: 1200 ms de agarre y coste de 200 ms por salto de pared.
- Ataque principal: pisar enemigos (stomp).
- Tres corazones iniciales y máximo de ocho.
- Misma lógica de control en teclado, gamepad y multitouch.

## Propuestas pendientes de aprobación

- Secciones con introducción, dominio y clímax; alternar jefes con desafíos ambientales.
- Jump buffer, rebote tras stomp, dive/ground pound, ausencia de daño por caída.
- Un corazón por golpe normal, invulnerabilidad temporal, cinco mejoras de capacidad de vida, checkpoints al inicio de sección.
- Cámara con anticipación vertical, exploración local ascendente, nombres provisionales de biomas.
- Parámetros iniciales experimentales: velocidad 120 px/s, gravedad 900 px/s², impulso 260 px/s, coyote 100 ms, buffer 120 ms, caída máxima 320 px/s. No son valores finales.
- Ritmo musical tentativo por nivel: 110, 125, 140, 150, 165, 150 y 180 BPM; capas dinámicas y resolución musical tranquila al final.
- Duración de niveles, jefes, dificultad, identidad del protagonista, comportamiento de cada enemigo, muerte y recuperación de partida por definir.

## Valores provisorios de la campaña de prueba (2026-12-23)

Hector pidió armar los mundos con formas provisorias antes del arte. Se tomaron las propuestas pendientes como valores de partida, para cambiar cuando se prueben:

- Jump buffer de 120 ms, rebote al pisar, sin daño por caída, un corazón por golpe, 1 s de invulnerabilidad.
- Checkpoint al inicio de cada sección; al morir se repite la sección con los corazones llenos.
- Cinco contenedores de corazón (mundos 2 a 6): de 3 a 8 corazones.
- Jefes en los mundos 2 (escarabajo), 4 (acorazado pesado), 6 (espectro) y 7 (dragón); los mundos 1, 3 y 5 cierran con desafíos de entorno.
- Mundo 3: oscuridad con radio de luz que crece con cada luciérnaga. Mundo 5 y 7: chispas que caen del techo. Mundos 6 y 7: rocas que se desmoronan.
- Gameplay 2026-12-23: más flotación en el ápice de un salto sostenido (gravedad × 0,55 bajo 45 px/s) y caída más firme (× 1,2); 1,2 s de gracia al empezar cada sección; un golpe da un saltito hacia arriba; pisar con salto apretado rebota más alto; cada 3 pisotones encadenados en el aire devuelven un corazón.
- Un cascabel del gato escondido por sección (21 en total), guardado en el progreso como meta de largo plazo.
- Menos enemigos por sección (50 %, 65 % y 80 % de los lugares) y perseguidores más lentos (48 px/s, detectan a 64 px).
- Cámara y largo (pedido de Hector, referencia Once Upon a Tower): la vista abarca la pantalla entera a escala entera y cada sección es de 11, 13 o 15 trozos, varias pantallas de alto.
- Nombres de mundos de trabajo: Cavernas de raíces, Penumbra, Oscuridad, Vapores, Calor, Ruinas, Fuego azul.

La estética final, resolución lógica y controles específicos se registran en [DESIGN_SYSTEM](DESIGN_SYSTEM.md). No implementar propuestas como requisitos sin aprobación.
