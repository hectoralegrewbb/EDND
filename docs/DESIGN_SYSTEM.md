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
