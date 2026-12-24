# Changelog

## 2026-12-24 — Plataformas sin trabas, IA de enemigos y piedras con volumen (rama gameplay-plataformas)

- Arreglo (reportado por Hector): todas las secciones tenían huecos de 1 y 2 casillas pegados a las paredes (piezas pitfall, ceiling y heartRoom), más angostos que Elio. Ahora todo hueco en un piso tiene 3 casillas o más.
- `levelCheck.ts` recorre cada sección como Elio (2x3 casillas, caminar, caer con algo de control, saltos cortos) y la prueba falla si hay un hueco angosto, si no se llega a la salida o si queda un pozo sin salida.
- Cuatro piezas nuevas (islas, columnas, escalones, repisas), la mitad de las piezas del medio se espejan y las secciones son algo más cortas.
- IA: los que caminan frenan y miran al llegar al borde; el ciempiés acelera hacia Elio; el saltador salta hacia él; el cargador muestra un "!" antes de embestir y queda mareado después (momento para pisarlo); el volador se lanza en picada y vuelve; el espectro jefe embiste después de avisar.
- Roca dibujada como piedras biseladas: cara de arriba iluminada con un borde oscuro, juntas entre piedras y base más oscura.

## 2026-12-23 — Detalles vivos en los niveles (rama detalles)

- `decorArt.ts`: decoraciones animadas por mundo, dibujadas a la densidad de Elio y cambiadas por cuadros (sin rotar ni transparencias): pasto que se mece, flores, hongos que laten, raíces con bulbos de luz, gotas que caen, hilos de luz, cristales con destello, llamitas, velas, runas, faroles, válvulas.
- `decorPlan.ts`: las pone solo sobre roca firme con aire arriba, debajo de salientes con lugar libre y en la pared del fondo (destellos); nada sobre bloques que se rompen, compuertas ni peligros.
- `decorLayer.ts`: solo anima las que están cerca de la cámara. En el mundo oscuro las que brillan se ven a través de la oscuridad.
- `critterLayer.ts`: bichitos de ambiente por mundo (mariposas, polillas, medusas de luz, burbujas, fuegos fatuos) que van y vienen mientras Elio cae.

## 2026-12-23 — Música chiptune y sonidos (rama musica)

- Motor chiptune por código en `src/modules/audio`: canciones como datos (grados de la escala en semicorcheas, acorde por compás, estilos de bajo, batería y arpegio), dos pulsos, triángulo y ruido como la NES, eco tipo SNES.
- 18 temas: dos por mundo, título y final. Hector eligió en la página de prueba: Título A, Cavernas de raíces A, Penumbra A, Oscuridad B, Vapores A, Calor A, Ruinas B, Fuego azul A y Final A (`src/app/gameAudio.ts`).
- Efectos de sonido chip: salto, caída fuerte, resorte, pisotón (sube con el combo), golpe, corazón, contenedor, cascabel, luciérnaga, compuerta, sección superada, récord, muerte, final y menú.
- Opciones: Música y Sonidos se apagan por separado y se guardan. La música baja en pausa y al morir. El audio arranca con el primer toque o tecla.

## 2026-12-23 — Lugar para saltar (rama espacio-plataformas)

- Arreglo (reportado por Hector): al apilar tramos quedaban plataformas a 3 filas del techo, sin lugar para saltar ni para pasar. `spaceOut` agrega filas vacías bajo cada techo hasta dejar 6 filas libres (48 unidades) sobre cualquier piso; una prueba lo verifica en las 22 secciones.
- La panza de roca bajo los salientes cuelga como máximo 6 píxeles para no tapar el lugar libre.
- El primer plano se repite en una tira de 640 píxeles: con secciones más largas, la textura completa pasaba el tamaño que aceptan los celulares.

## 2026-12-23 — Estética con profundidad (rama estetica)

- Fondo en capas con paralaje vertical: pared lejana (0,55), formas medias de raíces, columnas o estalactitas (0,8) y primer plano oscuro con salientes y lianas delante de Elio (1,2) (`depthArt.ts`).
- Plataformas con volumen: cara de arriba iluminada, lados y panza más oscuros, esquinas recortadas y una panza de roca redondeada colgando bajo cada saliente.
- Sombra tramada sobre la pared bajo cada saliente y a la derecha de las paredes (luz desde arriba a la izquierda), y bordes del pozo más oscuros.
- Partículas de ambiente por mundo (`ambientLayer.ts`): esporas, polvo en la luz, esporas luminosas, vapor, brasas, polvo de piedra y chispas azules.

## 2026-12-23 — Cámara y niveles más largos (rama camara-niveles)

- La vista muestra todo el alto de pantalla que permite una escala entera: en un celular de 390 × 844 se ven unas 416 unidades de pozo (antes 288); en PC 200 (antes 160). Tope 480.
- Cada sección suma trozos del mismo mundo, con semilla, hasta 11, 13 y 15 trozos intermedios (antes 4 a 6): entre 100 y 170 filas por sección. La sala del corazón no se repite y ningún trozo sale dos veces seguidas.

## 2026-12-23 — Gráficos (rama graficos)

- Arte a la densidad de Elio (2 píxeles de arte por unidad) siguiendo los concept de Hector: fondo y roca horneados por sección con paleta y vegetación de cada mundo (`presentation/campaign/terrainArt.ts`, `worldArt.ts`), panal en Penumbra.
- Enemigos y jefes dibujados con dos cuadros y poses de caparazón, ardiendo, cansado y translúcido (`enemyArt.ts`); el gusano del mundo 1 es nuevo y el reptador se ve como cráneo en Ruinas.
- Recolectables, salida, gato, roca que se desmorona, rejas, pinches, rejillas, lava animada, columnas, gotas de lava, rocas que caen y capullos que gotean luz (`propArt.ts`, `propLayer.ts`).
- Oscuridad con tramado de píxeles opacos y agujero de luz, solo en Oscuridad (`darknessLayer.ts`).
- Chorros desde las paredes: vapor (mundo 4), llamas (mundo 5) y el dragón que rompe la pared y escupe fuego azul a lo ancho del pozo (mundo 7), pedido de Hector.
- Efectos de píxeles: polvo al caer, chispas al pisar (más con combo), astillas al recibir daño y brillos al juntar (`fxLayer.ts`).
- Mundo 3 sin perseguidores ni voladores (solo babosas y larvas, como el concept); mundo 4 con vapor en vez de gas.

## 2026-12-23 — HUD y UI/UX

- Fuente pixel reciclada de Iluminary (`presentation/ui/pixelFont.ts`) con ♥, · y el cascabel; todo texto de menús, tarjetas y HUD se dibuja con ella (`pixelText.ts`), con copia oculta para lectores de pantalla.
- HUD en canvas a la misma grilla que Elio (`hudArt.ts`): corazones, barra de agarre de 5 tramos como en los concept, reloj, sección, cascabel de la sección, total de cascabeles, luz y combo.
- Récords por sección (mejor tiempo, mejor combo, menos golpes, cascabel, veces superada) y sección más lejana alcanzada; aviso de récord y de sección sin golpes.
- Pantalla Mundos para rejugar cualquier sección alcanzada; Empezar conserva récords y cascabeles.
- Opciones con botones en vez de controles nativos; borrar progreso pide un segundo toque.
- Vibraciones en un solo módulo (`app/haptics.ts`).
- Arreglo: el botón Salto táctil y el HUD perdían su posición porque las variables de zona segura solo existían en el modo de prueba.

## 2026-12-23 — Gameplay

- PlayerController: gravedad por tramos opcional (ápice y caída) mediante `setGravityScale` del cuerpo; solo la campaña la activa.
- HealthController: `grantInvulnerability` para la gracia al empezar sección.
- Campaña: combos de pisotón con curación cada 3, rebote alto con salto apretado, saltito al recibir daño, cascabel por sección guardado en el progreso, estadísticas por intento (tiempo, pisotones, mejor combo, golpes, cascabel) y dificultad más baja en los primeros tramos.

## 2026-12-23 — Campaña con formas provisorias

- La raíz abre la campaña: título (Empezar, Continuar, Opciones, FAQ), pausa, muerte con reintento y final con el gato. Progreso y opciones en localStorage, validados al leer.
- Prólogo + 7 mundos × 3 secciones desde bloques ASCII; 14 tipos de enemigos, 4 jefes con compuerta, pinchos, lava, lava azul, vapor/gas/llamas, chispas, rocas que se caen, corazones, contenedores y luciérnagas.
- Controles táctiles tipo Iluminary (StickAdapter), teclado ampliado, jump buffer opcional en JumpController, HealthController con curación y capacidad extra.
- Sandboxes movidos a `?mode=integration`; `main.ts` solo enruta.
- Pruebas: cada sección se puede bajar hasta su salida, comportamiento de enemigos, compuertas, rocas, guardado y E2E de menú, pausa y continuar.

## 2026-12-22 — Revisión de fidelidad artística A.2

- Se reemplaza Elio y los corazones por atlas PNG transparente extraído de las láminas aprobadas. SHA-256 verificado, frames reales, sin redibujar el personaje.
- Canvas artístico 320×320 con escala de presentación 2×, sin alterar mundo físico, cámara lógica, controles ni hitboxes. HUD segmentado.
- Tests de integridad del atlas, selección de poses, carga real del recurso y regresión del recorrido. CI pendiente; fondo, terreno y enemigos aún provisionales. Revisión visual física pendiente.

## 2026-12-22 — Bioma 1 / primera presentación artística

- Modo level1 con adaptación pixel art nativa de Elio, larvas, terreno de raíces, fondo, peligros, salida y HUD de vida/agarre. Frames y animaciones iniciales, no atlas final.
- Presentación separada de físicas, mismo layout verticalSliceConfig, modos diagnósticos intactos. Unit de dimensiones y E2E de arranque, stomp, descenso y pausa. CI pendiente; revisión visual y hardware físico pendientes.

## 2026-12-22 — Validación y handoff visual 4.2

- Agrega comprobaciones de geometría del recorrido y prueba E2E de derrota/reinicio. CI pendiente.
- BALANCE registra parámetros actuales, estimaciones teóricas y protocolo de playtest; DESIGN_SYSTEM incorpora propuesta de sprites, tiles, pivotes, hitboxes y entrega de recursos.
- README actualizado para evitar instrucciones obsoletas de wall jump. Sin cambios de código de producción, físicas, dependencias, assets ni publicación previa a validación.

## 2026-12-22 — Vertical Slice técnico 4.1

- Salud y patrullas integrados conjuntamente mediante #14 (918c9bd), CI 51145909820: 100 unit/integración, 115 E2E, cero vulnerabilidades.
- Modo slice: recorrido de 160 × 640, cinco plataformas, tres patrullas, pinchos, vapor y salida. Cámara, agarre, stomp y salud existentes.
- GoalController y resultados terminales con reinicio explícito, sin persistencia ni arte. CI pendiente; depende de #15 hazards.

## 2026-12-22 — Environmental Hazards 3.4

- Módulo hazards independiente: peligros estáticos y temporizados con aviso, actividad y reposo, daño por contacto activo.
- Demo hazards, daño compartido con salud, máximo por tick para contactos simultáneos; ciclos y cantidades experimentales. Pausa congela temporizadores.
- Unit y E2E de fases, daño y pausa. CI pendiente; rama incluye salud y patrullas pendientes de integración. Sin arte ni persistencia.

## 2026-12-22 — Enemy Patrol 3.3

- PR #12 stomp integrado (311fc64); 89 unit/integración, 105 E2E, cero vulnerabilidades.
- Patrullas horizontales con límites de soporte validados, inversión y movimiento por tick; combate relativo y daño con posición actual. Demo enemies con tres objetivos, pausa y eliminación.
- Unit y E2E de bordes, movimiento, stomp y pausa. CI pendiente; rama apilada sobre salud pendiente. Sin arte, dependencias ni IA de producción.

## 2026-12-22 — Combat Sandbox / Health & Damage 3.2

- HealthController independiente: tres corazones, daño provisional de uno, inmunidad diagnóstica de 1000 ms, muerte y reset; máximo 8 validado.
- Modo health con prioridad de stomp sobre daño, pausa de inmunidad, bloqueo de simulación al morir y reinicio explícito. Sin persistencia, arte ni cambios de APIs existentes.
- Unit y E2E de daño, inmunidad, stomp sin daño, pausa, muerte y recuperación de demo. CI pendiente; rama apilada sobre fase 3.1 hasta integración.

## 2026-12-22 — Combat Sandbox / Stomp System 3.1

- Detector de cruce descendente y solape horizontal interpolado, objetivos únicos y snapshots inmutables; módulo combat independiente.
- Modo combat con dos blancos geométricos estáticos. Ataque desde arriba elimina objetivo; lado y ascenso no. Sin rebote, daño al jugador, IA ni arte.
- Pruebas de contactos, idempotencia, validación, caída real, contacto lateral y pausa. CI pendiente; fase basada en rama de resistencia de agarre pendiente de integración.

## 2026-12-22 — Wall Mechanics 2.3.2 / Grip

- Vertical Camera 2.4 integrado (a7c73ba), CI combinado 51128633494 aprobado; publicación separada.
- Regla aprobada: repetir salto incluso en la misma pared, limitado por resistencia de agarre compartida. Presupuesto inicial 1200 ms, consumo por paso de slide y 200 ms por wall jump, sin recarga hasta aterrizar. Agotado: sin slide ni wall jump, caída normal. El impulso ya iniciado no se cancela.
- Diagnóstico de resistencia restante en ambos sandboxes; unit y E2E de salto repetido, agotamiento, recuperación y tolerancia. CI pendiente, parámetros experimentales. Sin arte ni dependencias.

## 2026-12-22 — Wall Mechanics 2.3.1

- Reporte de usuario: wall jump no responde. CI anterior aprobaba salto con dirección mantenida; no cubría pérdida de contacto al soltarla.
- Ventana de tolerancia lateral de 100 ms por pasos de simulación, sin conceder wall slide fuera de contacto ni repetir salto del mismo lado. Conserva velocidades y bloqueo direccional existentes.
- Regresión unit y E2E multitouch sintético con liberación de dirección antes del salto. Identificador de versión visible en modo movement. Pendiente CI y prueba física de usuario; causa exacta del reporte no confirmada.

## 2026-12-22 — Movement Sandbox / Vertical Camera 2.4

- Wall Mechanics 2.3 integrado (43945d5), CI 51116875742 aprobado (65 unit/integración, 75 E2E, cero vulnerabilidades); publicación separada en main.
- CameraController independiente, zona muerta 40–72 px, límites y seguimiento bidireccional por tick. Nuevo layout descent de 160 × 960 con viewport lógico 160 × 160, conserva otros modos y APIs.
- Pruebas de límites, seguimiento, reloj 30/60/120 FPS, pausa, resize y descenso real de plataforma. CI pendiente; sin arte, cambios de físicas, dependencias ni persistencia.

## 2026-12-22 — Movement Sandbox / Wall Mechanics 2.3

- Jump System 2.2: PR #7 integrado (2a7f17d), CI 51115543877 aprobado (60 unit/integración, 70 E2E, cero vulnerabilidades).
- WallController interno, deslizamiento 65 px/s, impulso 140 horizontal/260 vertical, bloqueo 100 ms y salto de pared con corte. Repetición del mismo lado bloqueada hasta suelo o salto opuesto. Parámetros experimentales y diagnóstico.
- Extensión de pared derecha del sandbox, pruebas unitarias y E2E. Pendiente CI y validación física. Sin arte, dependencias ni cambios en input, viewport o lifecycle.

## 2026-12-22 — Movement Sandbox / Jump System 2.2

- Player Controller 2.1: PR #6 integrado (f22b6d1), CI aprobado (52 unit/integración, 65 E2E), publicación Pages verificada en CI 51113885748.
- Implementación de salto variable con corte a 130 px/s y coyote de 100 ms. Salto único, sin buffer, sin cambios del adaptador físico ni módulos de plataforma.
- Pruebas unitarias de límite de ventana, corte, reset y salto único; E2E compara alturas y mantiene prueba de techo con pulsación sostenida (el salto corto ya no alcanza ese techo).
- Aprobación general de fases técnicas previas a gráficos y arte; no aprueba propuestas de diseño pendientes del GDD. CI de esta fase pendiente.

## 2026-12-22 — Movement 2.1 / validación

- CI inicial 51109611623 aprobó tipos y lint; formato falló en main.ts. Ajuste del bootstrap y carga de escena antes de registrar callbacks.
- Spawn elevado en corredor libre para comprobar caída terminal; diagnóstico de VX/VY y máximo de caída en sesión. E2E adicional de multitouch y pausa con conservación de coordenadas y velocidad. Pendiente revalidación.

## 2026-12-22 — Movement Sandbox / Player Controller 2.1

- Nuevo PlayerController desacoplado de Phaser mediante PlayerBody y ArcadeBodyAdapter; parámetros GDD experimentales, salto simple, sólidos estáticos y contactos.
- FixedStepClock y samplePhysicsInput aditivo; Arcade manual 60 Hz, máximo cuatro pasos, limpieza de acumulación en lifecycle. Modo ?mode=movement independiente, integración default preservada.
- Unit, integración de reloj y E2E de caída, salto, pared, techo y pausa. Pendiente CI, pruebas de trayectoria completa a distintas tasas de render, Android/gamepad físicos y publicación. No se añaden dependencias, persistencia, coyote, wall slide/jump ni arte final.

## 2026-12-22 — Demo web de desarrollo 1.5

- Integration Sandbox 1.4: CI 51083385679 aprobado (43 unit/integración, 50 E2E, cero vulnerabilidades npm); PR #5 integrado en main (7d3d72e74967e622ef17aa1a589fa2552c0467c1).
- Pipeline de GitHub Pages autorizado: empaquetado de dist/ tras validación completa y despliegue solo desde main. Job separado con permisos mínimos y entorno github-pages; verificación HTTP de HTML y assets.
- URL objetivo: https://hectoralegrewbb.github.io/EDND/. Pendiente confirmación del primer deploy y prueba física. Sin cambios de gameplay, módulos, dependencias ni lockfile.

## 2026-12-22 — Cross-platform Core / Integration Sandbox 1.4

- Lifecycle 1.3: CI 51081798896 aprobado (36 unit, 40 E2E, cero vulnerabilidades npm); PR #4 integrado en main (1d14a2217feb34b82df2f74de9a16a0700fc6c09).
- Nuevo GameRuntime, escena IntegrationSandbox y configuración de marcador diagnóstico. Composición por APIs públicas, métricas DOM, cuadrícula, movimiento y salto visual sin físicas. Layout responsive; no se cambian módulos existentes ni dependencias.
- Unit, integración y E2E nuevos; CI pendiente. Android físico, gamepad real y BFCache real pendientes. Demo pública solicitada; hosting/deploy separado de esta fase, aún no configurado.

## 2026-12-22 — Cross-platform Core / Platform Lifecycle 1.3

- Input 1.2: CI 51079773617 aprobado (29 unit, 25 E2E, cero vulnerabilidades npm); PR #3 integrado en main (8daf76a417b5693beb24a73fed77fa032cb17e95).
- Implementada máquina de estados de lifecycle y fuente de navegador, motivos independientes y reanudación explícita. Bootstrap usa APIs públicas de input y Phaser, sin cambiar viewport ni input.
- Panel DOM de pausa, reanudación y contador de ticks. BFCache conservado cuando pagehide.persisted; HMR y navegación definitiva liberan recursos.
- Prueba de input existente actualizada para confirmar reanudación tras blur/focus; nuevos casos unit y E2E de pausa, foco, rotación y pagehide/pageshow simulados. Pendiente CI, Android/gamepad físicos y BFCache real. Sin dependencias, gameplay, auth, storage, fetch ni deploy.

## 2026-12-22 — Cross-platform Core / Input Manager 1.2

- Viewport 1.1: CI 51078555931 completo aprobado; PR #2 integrado en main (9bb7125df7401d2e51c2510541a024afb71d8d96).
- Implementado Input Manager y adaptadores de teclado, touch y gamepad estándar; snapshots inmutables, fuentes independientes, transiciones acumuladas, reset y dispose. Mapeos configurables, dead zone 0.20, controles de diagnóstico.
- Integración acotada en bootstrap y layout; limpieza al perder foco/visibilidad, sin gameplay, persistencia, auth, fetch, dependencias ni cambios de viewport. Confirmación de gamepad en botón 1 durante diagnóstico; contexto de menú pendiente.
- Pruebas unitarias y E2E de agregación, liberación, desconexión, reset, multitouch simulado y responsive; pendiente CI de 1.2, Android físico y gamepad real.

## 2026-12-22 — Cross-platform Core / corrección de resize 1.1

- CI 51077976425: formato, tipos, lint, unit y build aprobados; E2E: 10 aprobados y 5 fallidos, todos en resize del contenedor con safe areas simuladas. La traza muestra superficie de 80×80 CSS px y canvas de 480×480 CSS px, con resolución interna intacta.
- Corrección acotada al bootstrap: Scale Manager relee los límites del padre con getParentBounds() antes de refresh(). Se conserva la API de viewport y la prueba E2E original; sin cambios de dependencias ni gameplay.
- Pendiente: nueva ejecución CI y validación en Android físico.

## 2026-12-22 — Cross-platform Core / Viewport 1.1

- Foundation 0.2: CI de push 51075457749 y PR 51075543418 aprobados; PR #1 integrado en main mediante merge 19755654e16156c31a953ae059e53490ef17ccb2.
- Agregado módulo viewport autocontenido, cálculo de escala pura, fuente inyectable, mediciones de orientación/DPR/safe areas, suscripciones y limpieza idempotente. Resolución lógica configurable en src/config/viewport.ts (160×160 de diagnóstico; 240×240 sigue pendiente).
- Integración acotada con bootstrap y CSS; Phaser FIT en superficie centrada y scale.refresh() al cambiar dimensiones. Sin gameplay, almacenamiento, fetch, auth ni despliegue; dependencias y lockfile sin cambios.
- Pruebas unitarias de matemática, configuración y ciclo de vida; E2E desde 320 px hasta 4K, rotación, cambio de contenedor y safe areas simuladas. Pendiente ejecución CI de esta fase y prueba Android física.

## 2026-12-22 — Foundation / cierre de lockfile v0.2

- Incorporado package-lock.json v3, generado por npm en la ejecución CI 51072798979, artefacto 17552163026. SHA-256: 4f409d3fe2992b449790e424c708296a406e525029808ed58ae45d60b8155af4. Blob Git: 854d46727129afa5827339771394d3f8bf64e631. Coincide byte a byte con el artefacto original.
- CI anterior completó runtime, npm ci, typecheck, lint, formato, Vitest, build, Playwright Chromium/Firefox (incluidas emulaciones móviles) y npm audit al umbral high. Ver [ejecución](https://github.com/hectoralegrewbb/EDND/actions/runs/51072798979).
- Eliminada la ruta temporal de generación del lockfile; CI exige npm ci con archivo versionado y usa caché npm. Permisos de solo lectura, sin despliegue.
- Pendiente: revalidación de este commit, revisión/merge y prueba en Android físico. No se implementa gameplay ni se confirman nuevas decisiones de diseño.

## 2026-12-22 — Foundation / Toolchain v0.2

- Configuración de Phaser 4.3.0, TypeScript 5.9.3, Vite 8.4.5, Node 24.24.0, npm 11.21.3; herramientas de calidad y testing con versiones directas exactas.
- Bootstrap de render técnico sin gameplay; CSS fluido, carga y recuperación de error. No se aprueba una resolución de producción.
- CI de solo lectura en chore/toolchain y main, sin despliegue. Servidor local por defecto, LAN explícita para pruebas Android.
- Pendiente: package-lock.json auténtico, instalación, lint, formato, typecheck, build, unit, E2E, audit y prueba Android física. El entorno de ejecución local tiene Node 22.16.0/npm 10.9.2 y DNS npm EAI_AGAIN. CI permite generar un lockfile inicial como artefacto en la rama de trabajo; debe revisarse y versionarse antes del merge.
- No se modifican GDD, seguridad ni decisiones pendientes de diseño. No se incorpora gameplay, almacenamiento, backend ni empaquetadores.

## 2026-12-22 — Foundation / documentación v0.1

### Aprobado

- Stack Phaser + TypeScript + Vite.
- Arquitectura modular con APIs públicas, composición por escenas y documentación en español.
- Una base web-first responsive para Android, web y PC; portrait/landscape, teclado, multitouch y gamepad.
- GDD inicial: siete niveles de tres secciones, gato perdido, movimiento confirmado, stomp, tres corazones iniciales y máximo ocho, menú Start/Options/FAQ.
- Documentación inicial README, GDD, PROJECT_MAP, ARCHITECTURE, DESIGN_SYSTEM, SECURITY y TEST_PLAN.

### Pendiente de aprobación

- Resolución lógica 240×240, tamaño de tiles/sprites, estética NES vs GBA y EDND-32.
- Ground pound/dive, rebote, jump buffer, daño por caída, parámetros de físicas, checkpoints y reglas detalladas de salud/progresión.
- Nombres de biomas, estructura interna de desafíos, jefes, curva musical, controles concretos, opciones y presentación final.
- Capacitor, Electron, PWA/offline, licencia y política de distribución.
- Versiones exactas de dependencias y toolchain, hardware mínimo, presupuestos de rendimiento, contratos de módulos y esquema de guardado.

### Verificación y deuda técnica

No existe código funcional ni dependencias instaladas; no se han ejecutado builds ni pruebas de juego. No hay deuda de código identificada. Próximo paso: plan de configuración de toolchain, sin implementar gameplay. Inicialización del repositorio mediante README raíz y segundo commit con los siete documentos, por restricción del mecanismo de creación de commits en repositorios vacíos.
