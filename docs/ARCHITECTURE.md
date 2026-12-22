# Arquitectura v0.1

## Decisiones confirmadas

- Phaser + TypeScript + Vite, web-first, una base de código para Android, web y PC.
- Diseño adaptable desde 320 px CSS, orientación vertical y horizontal, teclado, multitouch y gamepad.
- Separación estricta de lógica de juego, presentación y plataforma. Sin backend ni autenticación para la primera fase.
- TypeScript estricto, configuración centralizada, módulos autocontenidos con APIs públicas y composición por escenas.

## Stack de implementación inicial

Phaser 4.x, Arcade Physics, Node.js 24 LTS, npm, Vitest, Playwright, ESLint, Prettier, Tiled y GitHub Actions. Versiones directas fijadas en package.json y Node en .nvmrc; la resolución transitiva se realizó mediante npm real en GitHub Actions (ejecución 51072798979). Se verificó y versionó package-lock.json sin alterar el artefacto. El entorno local no alcanzó el registro npm (EAI_AGAIN); CI completó las pruebas de toolchain. No incorporar telemetría por defecto.

## Bootstrap de fase 0.2

src/main.ts consume Phaser y DOM, crea exclusivamente un canvas diagnóstico y notifica carga, éxito o error recuperable. No exporta API de gameplay ni fija resolución de producción. CSS fluido, safe areas y escalado proporcional. El acceso LAN es explícito (dev:lan); por defecto localhost. CI de validación de solo lectura; todas las ejecuciones exigen lockfile versionado y npm ci. Desde fase 1.5 un job separado publica el build validado de main.

## Escenas y flujo

BootScene → PreloadScene → MainMenuScene → GameScene. Options y FAQ desde menú; HUDScene y PauseScene se componen con gameplay; ResultScene para resultados. Una GameScene parametrizada por nivel/sección, no 21 escenas duplicadas. Mapas y configuración de enemigos/peligros definidos como datos y validados al cargar. Contratos y claves definitivas antes de implementar.

## Simulación

Objetivo: física a 60 Hz y render a 60 FPS cuando el equipo lo permita; definir orden de actualización (input, simulación, resolución de contactos, estado y presentación) sin ejecutar la física dos veces. Arcade Physics maneja colisiones; las unidades de movimiento no dependen del tamaño del canvas ni del refresco de pantalla. Validar que 30, 60 y 120 Hz no cambien sustancialmente el comportamiento. Limitar recuperación de pasos y pausar al quedar en segundo plano. No prometer determinismo bit a bit.

## Viewport y plataformas

- Coordenadas del mundo y área visible de gameplay consistentes; no cambiar distancias, velocidad, hitboxes ni dificultad al redimensionar.
- Scale Manager de Phaser: escalado proporcional y centrado; integer scaling cuando sea viable, fallback fraccional. Sin estirar sprites. Resolución lógica propuesta 240 × 240, pendiente.
- Contenedor con 100dvh y fallback, safe areas y reacción a resize/orientationchange; comprobar DPR y evitar aumentar innecesariamente la resolución interna. HUD y controles adaptables en espacio libre o sin ocultar peligros. Preservar partida y cámara al rotar.
- Input por acciones abstractas (held, pressed, released), estado independiente por fuente y pointer id; liberación al perder foco, pointercancel, desconectar gamepad y suspender aplicación. Admitir dirección + salto simultáneo.
- Web: build Vite servida por HTTPS, rutas de assets compatibles con base path. Android: navegador y posible empaquetado Capacitor (APK/AAB); PC: navegador y posible Electron. Capacitor, Electron y PWA/offline requieren aprobación específica antes de integrarlos. Aislar adaptadores de host; no introducir dependencias nativas en módulos de gameplay.

## Fase 1.1: Viewport Manager

El módulo viewport no importa Phaser, UI ni gameplay. Su fuente de medidas es inyectable; el adaptador del navegador observa el contenedor con ResizeObserver, escucha resize de ventana y visualViewport y reestablece la media query de resolución ante cambios de DPR. Orientación según el viewport (portrait, landscape o square). Métricas en px CSS, snapshots inmutables, suscripción a cambios y dispose idempotente. El DPR es informativo: no multiplica la resolución lógica. Las safe areas se aplican una sola vez mediante CSS en el layout; se reportan como métricas sin restarlas nuevamente del contenedor.

src/config/viewport.ts define tamaño lógico y preferencia de escala (160×160 diagnóstico, no diseño aprobado). calculateScale calcula el mayor factor entero que cabe cuando es posible y usa ajuste proporcional fraccional si no cabe 1×. Si no hay espacio, informa unavailable. El bootstrap centra una superficie dentro de #game y aplica las dimensiones calculadas. Phaser FIT usa esa superficie y getParentBounds() relee las dimensiones del padre antes de scale.refresh(), que actualiza sus límites y coordenadas de input. No se cambia la resolución de simulación, no se reinicia la escena al rotar. La API pública del módulo está en index.ts; no hay acceso desde otros módulos a sus archivos internos. Limpieza de observadores/listeners en dispose y del bootstrap en pagehide no persistido, fallo y HMR.

CI 51078555931 aprobado y PR #2 integrado. Pendiente: Android físico (notch, barras dinámicas, WebView/GPU y orientación real).

## Fase 1.2: Input Manager

Acciones moveLeft, moveRight, jump, pause y confirm. Cada adaptador comunica conjuntos por fuente; el manager agrega por unión, acumula transiciones globales pressed/released incluso entre ticks, y produce snapshots inmutables. Direcciones opuestas resultan en moveX=0; getSnapshot no consume transiciones; sample las consume una vez. Diagnóstico muestrea por update de escena; en gameplay se deberá muestrear una vez por tick de simulación. Reset limpia estados y edges; dispose libera adaptadores. Teclado ignora repetición y campos editables, touch usa captura por pointerId, gamepad estándar consulta estado y aplica dead zone 0.20; tras reset espera neutralidad antes de aceptar un gamepad mantenido. Mapeo diagnóstico de gamepad: botón 0 salto, 1 confirmación; resolución contextual de menú queda pendiente. El estado se mantiene en memoria de sesión, no se almacena ni transmite. Bootstrap coordina la limpieza de input con Platform Lifecycle desde fase 1.3; recuperar foco/visibilidad no reanuda automáticamente. Sin cambios en API viewport, dependencias ni resolución lógica.

## Fase 1.3: Platform Lifecycle

src/platform/lifecycle contiene una máquina de estados pura con fuente de host inyectable. Estados booting, running, paused, suspended y disposed. Motivos independientes: manual, blur, hidden, page-hidden y resume-required. Un bloqueo deja una solicitud de reanudación latente incluso cuando desaparece; resume solo es válido en paused con host visible, presente y enfocado. start activa el estado tras el arranque; dispose es terminal. BrowserLifecycleAdapter traduce focus/blur, visibilitychange y pagehide/pageshow. El módulo no importa Phaser, input ni viewport.

Bootstrap bloquea muestreo, limpia input y pausa el motor mediante game.pause(). Al confirmar Continuar desde DOM, limpia input nuevamente, reinicia delta y ejecuta game.resume(). Los ticks de diagnóstico se incrementan en update real de escena, no en un temporizador externo. El panel usa botones DOM accesibles incluso con el motor pausado. Pause de input se consume en el tick de diagnóstico. BFCache conserva instancia si pagehide.persisted; pagehide no persistido y HMR destruyen recursos. No se añade audio, persistencia, gameplay ni empaquetado. Validación física y BFCache real pendientes.

## Fase 1.4: Integration Sandbox

GameRuntime coordina las APIs públicas de input, viewport y lifecycle mediante contratos de composición. Recibe dependencias inyectadas y no importa Phaser ni DOM. Consume input una vez por update si lifecycle está running, aplica pausa antes de mover el marcador, reinicia input en transiciones y delega presentación a callbacks. El contador mide llamadas reales a update; el marcador es diagnóstico, no simulación física. Resize y DPR no alteran coordenadas. IntegrationSandboxScene dibuja cuadrícula y marcador; main conserva creación y destrucción del motor y módulos, mientras GameRuntime libera suscripciones. No se modifica resolución lógica ni APIs existentes. No hay persistencia, gameplay ni deploy. Vitest incluye pruebas de integración.

## Fase 1.5: demo web

GitHub Pages sirve exclusivamente dist/ generado por Vite con base relativa. CI conserva las pruebas y auditoría; solo main (push o ejecución manual) empaqueta el artefacto validado y habilita deploy con needs: validate. Permisos pages: write e id-token: write limitados al job deploy, entorno github-pages y concurrencia serializada de publicación. Pull requests no despliegan. Verificación posterior: HTTP, HTML esperado y assets JS/CSS enlazados. Sin credenciales nuevas, backend ni cambios en módulos; prueba en navegador y hardware físico aparte.

## Fase 2.1: Player Controller

PlayerController consume InputSnapshot y PlayerBody (puerto sin Phaser); ArcadeBodyAdapter implementa el puerto, configura gravedad local, límites de velocidad y contactos. Centro del cuerpo en coordenadas lógicas; snapshot inmutable, salto solo en flanco grounded, sin coyote ni salto variable. MovementSandboxScene compone sólidos estáticos y cuerpo dinámico. GameRuntime añade samplePhysicsInput sin modificar sus contratos previos; solo el modo movement consume esta ruta. FixedStepClock limita a cuatro pasos por frame y descarta acumulación al cambiar lifecycle. Arcade customUpdate con singleStep a 60 Hz realiza preUpdate, contactos y postUpdate; no hay actualización física automática. La escena de integración sigue siendo default; modo movement usa tamaño diagnóstico configurable independiente y URL ?mode=movement. Sin persistencia ni dependencias nuevas. Pruebas de CI pendientes.

## Fase 2.2: Jump System

JumpController interno del módulo player consume el flanco de salto y el estado de contacto resuelto. Ventana de coyote de 100 ms, disponible durante seis oportunidades de paso a 60 Hz desde que se pierde el suelo sin saltar; se consume al saltar y se restablece al aterrizar. No se concede al spawn. El corte único limita el ascenso a -130 px/s al dejar de mantener salto; no cambia la caída, no aplica impulsos adicionales y admite press/release dentro del mismo tick. Tras pausa, la entrada neutral puede cortar el salto en el primer paso reanudado, sin cambiar la posición o velocidad mientras está pausado. Temporizadores avanzan por paso físico; update acepta un segundo argumento opcional de duración (default 60 Hz). Config opcional preserva comportamiento anterior si se omite. Sin jump buffer ni cambios a Arcade, viewport o lifecycle.

## Fase 2.3: Wall Mechanics

WallController es una política interna del módulo player. Configuración wall opcional: slideSpeed 65, jumpSpeedX 140, jumpSpeedY 260 y lockMs 100. Contacto lateral resuelto, descenso y dirección hacia pared activan límite de caída de Arcade (no se aplica gravedad doble). Un flanco de salto aéreo en contacto impulsa en sentido opuesto; salto de suelo/coyote conserva prioridad. Durante seis pasos se mantiene impulso horizontal; jump cut se comparte con JumpController. Se impide repetir salto del mismo lado hasta aterrizar o saltar desde lado opuesto (identidad por lado, no por collider; límites del mundo también cuentan). Snapshots amplían indicadores opcionales sin modificar PlayerState. Puerto PlayerBody incorpora setFallSpeedLimit opcional, implementado por Arcade. Temporizadores solo por paso; sin cambios de input, lifecycle ni viewport. Escenario extiende pared derecha para validación.

## Fase 2.4: Vertical Camera

CameraController puro en modules/camera calcula scrollY a partir del centro del jugador tras resolver cada paso físico. Límites 0 a worldHeight - viewportHeight; zona muerta entre 40 y 72 px de pantalla (anticipación de descenso por composición, sin predicción temporal). Seguimiento bidireccional para saltos; sin modificar cuerpos, velocidad ni viewport lógico. Snapshot inmutable; reset explícito. La escena aplica setScroll de Phaser sin startFollow ni otro bucle. MovementSandboxScene recibe layout y callback de cámara opcionales, preservando constructor previo; modo descent reutiliza la escena con mundo de 160 × 960 y plataformas estáticas alternas. Los modos anteriores permanecen. Pausa congela pasos y cámara; resize solo escala presentación. Configuración experimental, sin arte ni persistencia.

### Ajuste 2.3.1: tolerancia de contacto lateral

WallController recuerda el último lado de contacto durante 100 ms de simulación al perderlo sin aterrizar. Solo habilita el flanco de wall jump, no el slide; se consume al lanzar y se limpia al aterrizar o resetear. El bloqueo del mismo lado continúa vigente. Configuración opcional contactGraceMs, sin cambios de velocidad, duración del bloqueo, input ni adaptador. Prueba de regresión con dos punteros sintéticos y pérdida real de contacto.

### Ajuste 2.3.2: resistencia de agarre

Sustituye el bloqueo por lado de 2.3. WallController posee presupuesto compartido de 1200 ms; cada tick de slide consume su duración y cada wall jump consume 200 ms. Permite repetir en el mismo lado tras bloqueo direccional y contacto actual o tolerancia. Sin recarga por cambio de pared, salto, pausa ni separación; aterrizaje y reset restauran presupuesto. Agotamiento retira límite de caída y bloquea nuevos wall jumps; no cancela impulso ya aplicado. PlayerSnapshot añade wallGripRemainingMs opcional; main presenta diagnóstico en RAM, sin persistir. Configuración opcional gripDurationMs/jumpCostMs positiva, coste no mayor al presupuesto.

## Fase 3.1: Stomp System

Combat es independiente de Phaser, input y player; recibe rectángulos de mundo antes y después del paso físico resuelto. isStomp exige cruce descendente del borde inferior del jugador sobre el borde superior del objetivo y solape horizontal estricto en el instante interpolado de cruce. No cuenta contacto lateral, desde abajo ni solape persistente. StompController valida geometría e IDs únicos, conserva objetivos activos y derrotados por sesión, snapshots inmutables y reset. Cada objetivo se derrota una vez. La escena usa datos de layout opcionales, elimina su rectángulo diagnóstico y presenta resultados; no introduce colisión sólida ni otra simulación. Modo combat aislado; dos blancos estáticos de una pisada como fixture, no balance de enemigos de producción. No se añade rebote, daño al jugador, IA, hit points de enemigos, persistencia ni arte; decisiones pendientes del GDD.

## Fase 3.2: Health & Damage

HealthController puro del módulo combat, configuración validada (3 corazones iniciales, máximo permitido 8, daño de contacto 1, invulnerabilidad diagnóstica 1000 ms). Snapshot inmutable; advance por paso físico, applyDamage descarta daño durante inmunidad, clamp en cero, muerte terminal y reset explícito. Primero se resuelve stomp, luego daño por solape estricto con objetivos aún activos; sin daño del objetivo derrotado en ese paso. Modo health separado de combat para preservar pruebas y comportamiento anterior. Al morir se detienen pasos físicos, se pausa lifecycle y se bloquea Continuar; reinicio diagnóstico mediante recarga explícita. Datos exclusivamente en RAM de sesión, descartados al recargar. Sin persistencia, knockback, respawn de producción, mejoras ni arte. Daño e inmunidad son valores de prueba, no balance confirmado.

## Fase 3.3: Enemy Patrol

Módulo enemies puro con PatrolController y snapshots inmutables. Patrulla horizontal por ticks de 60 Hz, rango de coordenada izquierda explícito, inversión al llegar a extremos y clamp de sobrante (sin atravesar bordes). La escena valida que todo el rango y ancho del enemigo se apoyen en una plataforma continua y que coincida con un objetivo registrado. StompController.update admite posiciones horizontales opcionales, conserva firmas anteriores y resuelve cruce relativo entre jugador y objetivo; daño consulta posición actual. Derrota elimina patrulla y geometría en el mismo paso; pausa/muerte detienen actualización. Modo enemies separado, tres objetivos diagnósticos. No se añade persecución, pathfinding, gravedad de enemigos, sensores de terreno dinámico, arte ni persistencia. Los rangos y velocidades son experimentales.

## Fase 3.4: Environmental Hazards

HazardController puro en modules/hazards, rectángulos validados y snapshots inmutables. Peligro estático siempre activo; temporizado alterna aviso, actividad y reposo por tiempo de simulación. Solo contacto con fase activa causa daño. La escena presenta estados con geometría provisional y combina daños simultáneos por máximo, una llamada a HealthController por tick, compartiendo invulnerabilidad. Modo hazards aislado: pinchos y vapor con ciclos experimentales 2000/800/1200 ms. Pausa y muerte congelan fases; reset y recarga restauran estado. No hay persistencia, arte, lava definitiva ni lógica de producción de niveles.

## Fase 4.1: Vertical Slice técnico

Modo slice reúne movimiento, agarre, cámara, stomp, patrullas, salud y hazards en un recorrido diagnóstico de 160 × 640 px con cinco plataformas, tres enemigos y dos peligros. No es el diseño definitivo de nivel 1. GoalController puro en progression valida llegada con vida, suelo y solape con salida; daño fatal tiene prioridad. Resultado terminal inmutable; la escena detiene pasos y bootstrap bloquea input y Continuar, con recarga explícita para repetir. Datos de sesión en RAM; sin checkpoints, guardado, arte, menú de producción ni nuevas dependencias. Los sandboxes previos se conservan.

## Presentación artística A.1

RootCaveView consume snapshots de player, enemies, hazards y health por APIs públicas. Pinta terreno estático, actores y HUD de scroll fijo en capas separadas; no crea cuerpos ni ejecuta simulación. Modo level1 reutiliza exactamente verticalSliceConfig y oculta la geometría diagnóstica sin desactivar sus cuerpos. Posiciones redondeadas solo para render; pivote de pies mantiene alineación con hitbox. El modo slice conserva representación original. Sin almacenamiento, descarga externa o dependencias nuevas.

### Revisión A.2: resolución de presentación independiente

RootCaveView precarga atlas PNG local con Vite y usa Image sin cuerpo físico, frame seleccionado por snapshots. Escala de presentación 2× en nivel 1: canvas 320×320, gráficos y cámara multiplicados, posiciones de sprites alineadas a los pies; simulación, hitboxes, layout, CameraController y sus diagnósticos conservan unidades originales. Los otros sandboxes no cargan el atlas. HUD con corazones extraídos y barra segmentada. Sin cambio de física ni datos persistentes.

## Recursos, rendimiento y ciclo de vida

Carga inicial mínima, recursos por bioma, feedback de progreso con reintento ante fallo; liberar recursos al transicionar cuando ya no se usen. Atlas, pooling cuando el profiling lo justifique, presupuesto de partículas y efectos adaptables. Objetivo 16.67 ms por frame a 60 FPS, no garantía de hardware universal. Audio desbloqueado por gesto de usuario; pausa al perder foco y recuperación explícita sin acumular input. Comprobar dispositivos reales y definir hardware mínimo antes de release.

## Persistencia

Solo storage accede al adaptador local; datos versionados, validados y recuperables. Sin sincronización entre dispositivos. Ver [SECURITY](SECURITY.md).

## Flujo de cambios

Plan con archivos, APIs, consumidores, riesgos y pruebas; aprobación previa si afecta varios módulos o despliegue. Implementar únicamente alcance autorizado; ejecutar pruebas y registrar resultados y deuda pendiente. Sin refactors oportunistas.
