# EDND — Validación y balance del recorrido técnico

Estado: parámetros experimentales; no constituyen el balance del nivel 1 definitivo. Revisar resultados con el diseñador antes de modificar valores. Sin telemetría ni persistencia.

## Línea base

| Variable | Valor actual | Fuente |
| --- | --- | --- |
| Viewport lógico | 160 × 160 px | verticalSlice.ts |
| Mundo | 160 × 640 px | verticalSlice.ts |
| Simulación | 60 Hz | verticalSlice.ts |
| Velocidad horizontal | 120 px/s | player.ts |
| Gravedad | 900 px/s² | player.ts |
| Impulso de salto | 260 px/s | player.ts |
| Corte de salto | 130 px/s | player.ts |
| Coyote / tolerancia lateral | 100 / 100 ms | player.ts |
| Caída máxima / slide | 320 / 65 px/s | player.ts |
| Agarre / coste por wall jump | 1200 / 200 ms | player.ts |
| Bloqueo de impulso lateral | 100 ms | player.ts |
| Salud / daño / inmunidad | 3 / 1 / 1000 ms | healthSandbox.ts |
| Vapor: aviso / emisión / reposo | 2000 / 800 / 1200 ms | verticalSlice.ts |

## Magnitudes teóricas orientativas

- Salto sostenido: ápice aproximado de 37,6 px y tiempo al ápice de 289 ms, sin colisión. La integración discreta y el corte modifican la trayectoria real.
- Caída desde reposo de 128 px: aproximadamente 578 ms con límite de 320 px/s, sin contacto lateral. Es una estimación continua, no una medición de la build.
- Agarre completo: hasta 78 px de descenso a 65 px/s, si no se emplea para saltar. Seis wall jumps son el máximo teórico sin gastar resistencia deslizándose.
- Cámara: el ancla inferior de 72 px deja unos 88 px visibles debajo del centro del jugador, equivalentes a 275 ms a velocidad terminal. Evaluar legibilidad y tiempo de reacción antes de aumentar dificultad.

## Protocolo de evaluación manual

Usar ?mode=slice una vez publicado, y los sandboxes especializados para aislar cualquier fallo. Registrar commit o versión, equipo, navegador, modalidad, orientación, resultado y pasos reproducibles. No registrar identificadores personales.

| Caso | Criterio inicial | Estado |
| --- | --- | --- |
| Recorrido completo | Llegada con vida; resultado terminal y reinicio | CI pendiente |
| Derrota | Contacto sostenido con pinchos agota salud; reinicio devuelve tres corazones | CI pendiente |
| Agarre | Salto repetido, fatiga, caída y recuperación clara al aterrizar | Automatizado en sandbox; dispositivo real pendiente |
| Ritmo | Sin esperas forzadas ni caídas ciegas; posibilidad de anticipar peligro | Pendiente de playtest |
| Combate | Distinguir stomp de daño lateral | Automatizado en sandbox; sensación pendiente |
| Android físico | Dirección y salto simultáneos, portrait y landscape, sin saltos fantasma | Pendiente |
| PC y gamepad físico | Dirección, salto, pausa, pérdida de foco y reanudación explícita | Pendiente |
| Rendimiento | Objetivo 60 FPS; estabilidad y temperatura en sesión de 5 minutos | Pendiente de medición |

Medir, en tres intentos por modalidad, tiempo de finalización, corazones restantes, muertes, percepción de control, visibilidad de peligros y puntos de confusión. Si se detecta un problema, cambiar una variable por vez, repetir la misma ruta y documentar antes/después. No aumentar dificultad, ajustar física ni fijar rebote/checkpoints sin evidencia y aprobación de diseño.

## Hoja de registro

Fecha y build:
Dispositivo y navegador:
Modalidad y orientación:
Intento 1 / 2 / 3 (tiempo, corazones, resultado):
Problemas reproducibles:
Sensación de salto / cámara / agarre / combate (1–5):
Observaciones y propuesta:
