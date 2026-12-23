# Sistema de diseño v0.1

## Identidad confirmada

Pixel art retro con paleta limitada inspirada en NES o GBA; elección y colores finales pendientes. Interfaz simple, clara, con Start, Options y FAQ. HUD de tres corazones iniciales, capacidad máxima ocho.

## Propuesta visual no aprobada

Preferencia conceptual GBA con paleta original EDND-32 (no oficial):

```text
#10121C #1D2030 #30354D #454C66 #6A738D #A2ACC1 #D5D9E2 #FFF1D0
#292C24 #424D32 #5D7540 #87A653 #B5D97A #3C8375 #52C7AD #A7F5CD
#35242A #59363A #854541 #BA4848 #E96B49 #F5A34C #FFD078 #FFF0A0
#221C46 #393574 #514BB0 #487CDB #56C6FF #B5F2FF #866398 #CB9FBA
```

Subconjuntos cromáticos por nivel; contraste legible de jugador, terreno, peligro y enemigo. No depender exclusivamente de color. Propuestas: tiles 16×16, jugador 16×24, enemigos pequeños 16×16, grandes 32×32 o más; viewport lógico 240×240. Validar composición vertical, legibilidad y sensación de movimiento antes de fijarlos. Pixel art con nearest neighbor, evitar subpíxeles visuales cuando sea viable y no deformar imágenes.

## Responsive y accesibilidad

- Mobile-first: 320 px CSS mínimo; portrait y landscape; tablet y escritorio.
- Área jugable proporcional; HUD reubicable y corazones legibles hasta ocho. No ocultar peligros con touch.
- Objetivo de área táctil de 44–48 px CSS como mínimo; separación suficiente; safe areas. Dirección y salto simultáneos. Controles laterales en landscape e inferiores en portrait como propuesta.
- Mostrar controles táctiles según modalidad y permitir cambiar de dispositivo. Propuesta de teclado A/D o flechas, espacio salto, ESC pausa, Enter confirmar; gamepad D-pad/stick, botón inferior salto, Start pausa. Dive no confirmado.
- Controles con hover (si aplica), focus visible, active, disabled, loading y error; navegación por teclado/gamepad, labels accesibles en UI DOM. Evitar scroll involuntario solo en zona de juego.
- Feedback inmediato; carga con progreso/estado y errores accionables; estado vacío con CTA. Animaciones de interfaz 150–300 ms como guía y respetar prefers-reduced-motion. Opciones de reducción de destellos/sacudidas, música, efectos y volumen como propuesta. No sacrificar señales esenciales de gameplay.
- Tipografía, iconografía, diseño del menú, paleta final y distribución exacta del HUD pendientes.

Ver [TEST_PLAN](TEST_PLAN.md) para matriz de viewport.

## Handoff visual del Vertical Slice (propuesta)

La demo de fase 4.1 usa 160×160 lógicos y hitbox de jugador de 12×18. No sustituir estos valores por la resolución de producción propuesta (240×240) ni por dimensiones de sprite. Validar la composición y la física antes de una migración.

| Recurso | Tamaño propuesto | Ancla / contrato |
| --- | --- | --- |
| Jugador | 16×24 px por cuadro | Centro horizontal; pies alineados al borde inferior de hitbox |
| Enemigo pequeño | 16×16 px por cuadro | Pies alineados a plataforma; no modificar área de stomp |
| Terreno | Tiles 16×16 px | Cuadrícula y bordes sólidos independientes de decoración |
| Pinchos | Módulos 16×16 px | Punta visible coherente con zona dañina |
| Vapor | Módulo 16×16 px o atlas | Aviso, actividad y reposo distinguibles por forma y contraste |
| Corazón / agarre | Icono 8×8 o 16×16 y barra | Hasta ocho corazones, sin ocultar zona jugable |

Primera tanda propuesta: silueta del protagonista; idle, run, jump, fall, wall slide, wall jump, hurt y death; gusano o larva patrullera; tiles de raíz y tierra; iconos de salud y agarre. Frames y cadencia sujetos a exploración visual. Mantener origen consistente entre cuadros y espejar horizontalmente cuando corresponda.

Entrega propuesta: PNG RGBA transparente, tamaño nativo, sin antialias ni escalado previo; atlas y metadatos documentados, fuente editable separada cuando exista. Identificadores semánticos, sin dependencia de archivos de un módulo de gameplay. Nombres definitivos y rutas de assets se acuerdan antes de introducir un cargador. Registrar autoría, procedencia y licencia de cada recurso antes de distribuir. No se han creado ni incorporado assets finales.

Criterios: siluetas reconocibles a escala 1×, distinguir terreno/peligros/enemigos sin depender solo de color, contraste de avisos, animaciones sin modificar hitbox ni temporizadores, pruebas a 320 px CSS en portrait/landscape. La paleta EDND-32 y tamaños anteriores siguen pendientes de aprobación. Las representaciones geométricas continuarán disponibles como diagnóstico. Consultar [BALANCE](BALANCE.md) para métricas y pruebas antes de cambiar la presentación.

## Bioma 1: Cavernas de raíces, primera implementación

Modo level1: adaptación manual a píxeles nativos de las hojas conceptuales aprobadas de Elio (capucha mostaza, gafas, pañuelo azul petróleo, mochila), larva y terreno. Frames 16×24, larvas y tiles 16×16, corazón 8×8. Sprites indexados por caracteres y dibujados mediante Graphics a escala nativa. No se usan las imágenes de referencia como atlas ni se altera la hitbox. Animación inicial de idle, correr, salto, caída y pared; daño con parpadeo. Fondo, peligros y salida geométricos pixelados provisionales. HUD de vida y resistencia. Recursos originales de esta adaptación, no sprites finales recortados de las láminas. La paleta y el detalle se pueden iterar sin tocar gameplay.

### Revisión visual A.2: Elio y HUD

Se reemplaza la recreación por píxeles programados del protagonista y corazones con un PNG transparente extraído directamente de las láminas conceptuales aprobadas. Atlas elio-atlas.png de 240×144 px, 6 columnas × 3 filas de 40×48, origen del actor en los pies. Cuadros 0–3 idle, 4–9 carrera, 10 salto, 11 caída, 12 pared, 13 wall jump, 14 daño, 15 muerte, 16–17 corazones lleno/vacío. Se conservan la capucha, gafas, rostro, bufanda y mochila; extracción, limpieza de transparencia, escala nearest y cuantización local. SHA-256 aae45ba0279b5a7aa00fa0452fbcd0ce15f751d3b19d7d4078ccb36af6cbb6f0. Fuente: hoja_de_sprites_de_elio_animaciones_retro.png y hoja_de_assets_ednd_cavernas_de_raíces.png, conceptos creados y aprobados en el proyecto. La barra de agarre sigue el diseño segmentado mostaza. Render artístico 320×320, escala 2 sobre mundo físico y viewport de juego 160×160; la cámara se multiplica solo para presentación. Los demás modos quedan a 160×160. Pendiente revisión visual in-game, animaciones adicionales de stomp y transiciones, sustitución de larva, tileset, fondo y peligros con recursos fieles.

### Revisión A.3: una sola densidad de píxel (2026-12-23)

Regla del proyecto: todo el arte comparte la densidad de píxel de Elio. Nada se dibuja a escala 2 ni con transparencias parciales, degradés suaves o rotaciones libres; los degradés se hacen con dithering ordenado.

- Espacio de arte = mundo físico × 2 (`ROOT_CAVE_RENDER_SCALE`), un píxel de arte por píxel del canvas de 320×320. Física y hitbox no cambian.
- Fondo, plataformas, salida, larvas (32×24), espinas (32×24), respiradero (32×12), vapor (32×60) y HUD se hornean una sola vez como texturas (`src/modules/presentation/art/`); por frame solo se mueven sprites y se cambian cuadros. Paleta en `cavePalette.ts`, verificada por `tests/unit/caveArt.test.ts`.
- Daño de Elio: parpadeo cada 4 ticks en vez de transparencia.
