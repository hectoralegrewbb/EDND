# Plan de pruebas v0.1

Todos los casos de ejecución están pendientes: todavía no existe una build. Pruebas documentales: consistencia de rutas, responsabilidades, requisitos y decisiones pendientes.

## Estrategia

Vitest para lógica pura y contratos; integración de escenas y físicas en navegador; Playwright para flujos, viewports y navegadores. Pruebas manuales en Android físico, PC, táctil y gamepad. Probar Chromium y Firefox de escritorio y Chrome Android; evaluar otros navegadores y WebView nativo si se aprueba. No confundir emulación con validación de GPU o latencia real.

## Matriz responsive (px CSS)

| Viewport | Caso |
| --- | --- |
| 320×568 | Móvil pequeño |
| 360×800 | Android portrait |
| 800×360 | Android landscape |
| 768×1024 | Tablet portrait |
| 1024×768 | Tablet landscape |
| 1366×768 | Notebook |
| 1920×1080 | PC FHD |
| 2560×1440 | PC QHD |

Para cada tamaño: menú y HUD visibles, sin clipping ni scroll involuntario, proporción correcta, controles accesibles, safe areas, mismos límites de cámara jugable. Redimensionar y rotar durante salto y pausa sin reiniciar o alterar progreso. Verificar diferentes DPR y tamaños de texto.

## Casos funcionales

| Caso | Aceptación |
| --- | --- |
| Input | Teclado/gamepad/touch emiten las mismas acciones; mantener dirección + salto simultáneo; pointercancel y pérdida de foco limpian estado. |
| Salto | Salto simple, sin doble salto; coyote funciona dentro de ventana y falla fuera; mantener salto aumenta altura según configuración. |
| Pared | Wall slide limita descenso; wall jump separa del muro; contacto y dirección coherentes. |
| Stomp | Contacto desde arriba con enemigo vulnerable aplica ataque; colisión lateral no cuenta como stomp. |
| Vida | Inicio en tres; capacidad nunca excede ocho; daño y recuperación según diseño aprobado. |
| Cámara | Anticipa peligros inferiores; resize no cambia dificultad ni causa muerte injusta. |
| Niveles | Siete niveles, tres secciones cada uno, transición sin duplicar entidades/listeners. |
| Menú | Start, Options y FAQ navegables; pausa/reanudación y errores recuperables. |
| Ciclo de vida | Minimizar y volver sin saltos fantasma, audio descontrolado o acumulación de física. |
| Storage | Datos inválidos, ausentes, cuota excedida y versión desconocida manejados sin crash; borrado explícito. |
| Offline | Solo obligatorio si se aprueba PWA/offline: carga de versión cacheada, progreso local y actualización coherente. |

Casos de jump buffer, ground pound, checkpoints y mejoras detalladas dependen de aprobación del GDD.

## Input 1.2

Unit: pulsación y liberación entre ticks, estados por fuente, direcciones opuestas, repetición, reset/dispose, gamepad simulado (dead zone, desconexión, neutralidad y acceso restringido). E2E: teclado + dos punteros, cancelación independiente, blur/focus, controles de 44 px en 320×568 y 800×360, regresión de viewport. Manual: gamepad estándar real (stick/D-pad, desconexión y reconexión), Android físico con dos dedos, minimizar y reanudar, rotar manteniendo controles. No considerar emulación como validación de hardware.

## Lifecycle 1.3

Unit: estados, bloqueos independientes, confirmación explícita, pausa manual persistente, arranque oculto, eventos duplicados, snapshots y dispose. E2E: contador de ticks congelado durante pausa real de Phaser, reset de input, retorno de foco sin reanudación automática, rotación y conservación del canvas, pagehide/pageshow persistidos simulados. Regresión de input actualizada para exigir Continuar tras recuperar foco. Manual: alternar pestañas, minimizar, bloquear Android, volver, probar navegación atrás/adelante con BFCache real y gamepad mantenido. No confundir eventos simulados con prueba del navegador/host real.

## Integration Sandbox 1.4

Unit: muestreo único, bloqueo de input y limpieza de suscripciones. Integración: módulos reales con fuentes inyectables, gamepad simulado, resize/DPR, suspensión y delta acotado. E2E: marcador responde a teclado y dos punteros; resize, pausa y reanudación conservan coordenadas. Ejecutar regresión completa de 76 casos previos. Manual: PC, Android real, gamepad real, BFCache real. No hay todavía físicas a validar.

## Movement 2.1

Unit: decisiones de salto, dirección, snapshots y validación. Integración: reloj 30/60/120 Hz, límite de recuperación y reset. E2E en modo movement: gravedad, caída terminal prolongada, aterrizaje, salto simple, pared, techo, multitouch, pausa y rotación. Pendiente ampliar trayectoria física real a tasas controladas y pruebas hardware. Regresión del modo integración sin alterar sus pruebas.

## Jump System 2.2

Unit: salto corto, press/release en un paso, coyote en pasos 1 y 6, expiración tras seis pasos, consumo único, spawn, pausa, configuración inválida. E2E: comparar ápices corto/largo con observación de snapshots reales; mantener pruebas de colisión de techo con salto sostenido. Pendiente trayectoria física real a distintas tasas de render y prueba coyote en escena real. Regresión completa de fase 2.1.

## Wall Mechanics 2.3

Unit: slide solo hacia pared y descendiendo, límite restaurado al soltar, salto en ambos sentidos, bloqueo de seis pasos, no repetición del mismo lado, prioridad de salto normal, corte y validación. E2E: contacto con pared real, caída limitada y lanzamiento opuesto al input. Regresión completa de 130 pruebas. Pendiente prueba manual Android/gamepad y ajuste de sensación.

## Vertical Camera 2.4

Unit: zona muerta, seguimiento bidireccional, límites, reset, snapshots e inputs inválidos. Integración: misma trayectoria de cámara con entradas programadas a 30/60/120 FPS y pausa. E2E: descenso entre plataformas, posición relativa y scroll, rotación durante pausa, resolución interna constante y modo movement independiente. Regresión de 140 pruebas. Pendiente recorrido físico en Android/gamepad y ajuste de composición.

### Wall Mechanics 2.3.1

Unit: contacto perdido, expiración, reset y bloqueo del mismo lado durante tolerancia. E2E: dos punteros sintéticos, liberar dirección y esperar pérdida de contacto antes del nuevo salto; verificar impulso opuesto y aterrizaje. Prueba física pendiente.

### Wall Mechanics 2.3.2

Unit: 72 pasos de agarre a 60 Hz, caída sin cap al agotarse, salto repetido en el mismo lado, coste por salto, presupuesto compartido, pausa, recuperación al aterrizar, validación. E2E: dos saltos consecutivos en la pared derecha del pozo, consumo y recarga; regresiones de salto normal, touch y cámara.

## Stomp System 3.1

Unit: cruce descendente, contacto exacto, ascenso, lateral, solape al instante de impacto, cruce rápido, objetivo único, reset y geometría inválida. E2E: derrota por caída inicial, contacto lateral sin derrota, salto sobre segundo objetivo, aterrizaje sin rebote y pausa. Regresión de movimiento, cámara y agarre. Pendiente prueba física Android/gamepad.

## Health & Damage 3.2

Unit: configuración, tres corazones, daño, inmunidad exacta a 60 Hz, ausencia de avance sin ticks, muerte terminal, clamp, reset y contacto con objetivos vivos. E2E: stomp inicial sin daño, contacto lateral, pausa durante inmunidad, muerte sin ticks, reinicio de sesión. Regresión de modo combat sin salud y modos anteriores. Hardware físico y balance pendientes.

## Enemy Patrol 3.3

Unit: inversión, límites, reset, pausa, configuración inválida y stomp relativo, daño en posición actual y rechazo de posiciones inválidas. E2E: stomp de patrulla móvil, inversión de patrulla en plataforma elevada, pausa y reanudación. Regresión de todos los sandboxes. Pendiente hardware físico y sensores de terreno dinámico.

## Environmental Hazards 3.4

Unit: contacto estricto, peligro permanente, fronteras temporales a 60 Hz, pausa, reset y validación. E2E: daño de pinchos, aviso seguro de vapor, daño durante actividad y reposo sin daño, pausa de temporizador. Regresión de modos anteriores. Pendiente balance y hardware real.

## Vertical Slice 4.1

Unit: salida con solape estricto, jugador vivo y grounded, prioridad de muerte, resultado terminal, reset y validación. E2E: caída inicial con stomp, descenso por cuatro huecos, cámara en límite inferior, llegada, bloqueo de input/ticks y reinicio. Regresión de sandboxes. Pruebas manuales pendientes: ruta alternativa, wall jump, daño y ritmo en hardware real.

## Validación y balance del Vertical Slice 4.2

Unit: consistencia de geometría, soporte de patrullas, salida en suelo, límites de cámara y rangos de peligros; E2E: derrota por pinchos dentro del recorrido integrado, congelación terminal y restauración de sesión. Mantener el caso de llegada. Ver [BALANCE](BALANCE.md) para línea base, estimaciones continuas y protocolo manual. No cambiar valores de físicas sin resultados y aprobación. Handoff de arte en DESIGN_SYSTEM; no cambia presentación.

## Rendimiento y release

Objetivo de 60 FPS y física a 60 Hz. Comparar trayectoria, altura y tiempo de salto con render a 30/60/120 Hz; definir tolerancia cuantitativa en sandbox antes de aprobar. Medir frame times, memoria tras cambios repetidos de escena, tiempo de carga, latencia táctil y temperatura en Android físico. Acordar dispositivo mínimo y presupuestos antes del release. CI futura: lint, typecheck, unit, build y E2E. No marcar como aprobado un caso no ejecutado; registrar dispositivo, versión, resultado y evidencia. Probar instalación y arranque nativo solo si se aprueba su empaquetador.
