# Mapa de módulos v0.1

Estado: arquitectura objetivo. Lifecycle 1.3 integrado; fase 1.4 agrega runtime de composición y escena diagnóstica. No hay módulos de gameplay implementados. Los nombres de contratos son propuestas a concretar antes de escribir código.

## Estructura objetivo

```text
EDND/
  docs/
  public/assets/
    sprites/
    tilesets/
    audio/
    maps/
    fonts/
  src/
    main.ts
    core/
    config/
    scenes/
    modules/
      player/
      input/
      camera/
      combat/
      enemies/
      world/
      hazards/
      progression/
      audio/
      storage/
      ui/
      viewport/
    platform/
    styles/
  tests/
    unit/
    integration/
    e2e/
  .github/workflows/
  index.html
  package.json
  package-lock.json
  tsconfig.json
  vite.config.ts
```

Crear directorios solo al introducir responsabilidades reales. Cada módulo expone index.ts; sus archivos internos no forman parte de su API. Los contratos comunes mínimos se ubican en core o en la API que los posee, evitando dependencias circulares.

| Módulo | Responsabilidad | API conceptual | Consume |
| --- | --- | --- | --- |
| core/config | Composición, ciclo de vida y configuración tipada | Bootstrap, configuración | APIs públicas, plataforma |
| input | Unificar acciones y estados | InputSnapshot, sample, getSnapshot, reset, dispose | Adaptadores de teclado, touch, gamepad |
| player | Movimiento, estados, habilidades | update, reset, snapshot | InputSnapshot, consultas de colisión |
| camera | Seguimiento y anticipación | update, reset | Estado de jugador, viewport, límites de mundo |
| combat | Salud, daño, stomp | aplicar daño, consultar salud | Contratos de contacto y entidades |
| enemies | IA y entidades hostiles | spawn, update, dispose | Consultas de mundo, objetivo |
| world | Mapas, secciones y colisiones | load, unload, query | Datos de nivel, recursos |
| hazards | Peligros ambientales | update, contactos | Datos de mundo |
| progression | Progreso y checkpoints | snapshot, restore | Eventos de sección y salud |
| audio | Música y efectos | play, pause, volume | Eventos y opciones |
| storage | Persistencia versionada | load, save, clear | Adaptador de almacenamiento |
| ui | Menú, HUD, feedback y touch visual | render, actions | Snapshots de estado, viewport |
| viewport | Layout, orientación, escalado | getMetrics, getOrientation, calculateScale, subscribe, dispose | ViewportConfig y ViewportSource |
| platform | Particularidades de host | lifecycle, storage, display | APIs del host |
| scenes | Orquestar módulos por escena | Ciclo Phaser | APIs públicas |

## Implementación actual

- src/main.ts: entrada privada (sin exports), consume Phaser, DOM y estilos; render de diagnóstico y estado de carga/error. No implementa mecánicas.
- src/styles/global.css: layout de prueba, safe areas y canvas pixelado.
- tests/unit/toolchain.test.ts: contratos de build y HTML; tests/e2e/bootstrap.spec.ts: inicio del motor y adaptación de viewport.
- Configuración de raíz y CI: infraestructura, no API de gameplay. package-lock.json generado por npm en CI y versionado, con verificación de integridad.

### Viewport (fase 1.1)

- src/modules/viewport/index.ts: API pública. Exporta ViewportManager, createBrowserViewportSource, calculateScale, getOrientation y tipos.
- ViewportTypes.ts: contratos de configuración, fuente, orientación, safe areas, escala y snapshots.
- ViewportMath.ts: validación y cálculo puro, sin DOM ni motor.
- ViewportManager.ts: snapshots, suscripciones y adaptador de navegador; dispose libera observadores y listeners.
- src/config/viewport.ts: configuración de diagnóstico, consumida por src/main.ts; no define resolución final de gameplay.
- src/main.ts: composición de viewport y Phaser; consume únicamente index.ts; CSS aplica safe areas y centra la superficie. Pruebas unitarias y E2E cubren cálculo, ciclo de vida y resizing.

### Input (fase 1.2)

- src/modules/input/index.ts: API pública, tipos y adaptadores KeyboardAdapter, TouchAdapter, GamepadAdapter.
- InputManager.ts: agrega estados por adaptador y fuente, consume transiciones una vez por sample(), snapshots inmutables, reset y dispose.
- InputTypes.ts: acciones, contratos de fuente/adaptador y configuración.
- adapters/: teclado por código físico, touch por pointerId, gamepad estándar por índice. No importan Phaser ni viewport.
- src/config/input.ts: mapeos diagnósticos y dead zone; src/main.ts compone adaptadores y muestra el último snapshot, sin modificar viewport ni gameplay.

### Platform Lifecycle (fase 1.3)

- src/platform/lifecycle/index.ts: API pública y tipos.
- LifecycleManager.ts: estados, motivos, start, pause, resume, getSnapshot, subscribe y dispose. Consume LifecycleSource, sin DOM ni motor.
- LifecycleTypes.ts: contratos de host, snapshots y motivos.
- BrowserLifecycleAdapter.ts: traducción de eventos del navegador y limpieza de listeners.
- src/main.ts: coordina lifecycle, input y Phaser por APIs públicas; diagnóstico DOM y contador de ticks. Viewport conserva su API e implementación.

### Integration Sandbox (fase 1.4)

- src/core/index.ts: API pública; GameRuntime coordina snapshots, pausa, suscripciones y actualización diagnóstica; RuntimeTypes define contratos.
- src/config/sandbox.ts: parámetros exclusivos del marcador.
- src/scenes/IntegrationSandboxScene.ts: presentación Phaser y callbacks de arranque/update, sin físicas.
- src/main.ts: composición, DOM y ownership del motor/módulos; GameRuntime libera suscripciones, bootstrap dispone dependencias. Los tres módulos existentes no cambian.

### Player Controller (fase 2.1)

- src/modules/player/index.ts: API pública, PlayerController, PlayerBody, PlayerSnapshot, PlayerConfig, ArcadeBodyAdapter.
- PlayerController.ts: decisiones y estado; consume InputSnapshot por API pública y puerto PlayerBody.
- adapters/ArcadeBodyAdapter.ts: encapsula el cuerpo Arcade; la escena crea sólidos y collider.
- src/core/FixedStepClock.ts: acumulador acotado; GameRuntime agrega samplePhysicsInput sin cambiar update existente.
- src/config/player.ts y movementSandbox.ts: parámetros experimentales y geometría de prueba.
- src/scenes/MovementSandboxScene.ts: composición y presentación física; bootstrap selecciona modo explícito.

### Jump System (fase 2.2)

- src/modules/player/JumpController.ts: política interna de salto, corte y ventana coyote. No exporta API nueva.
- PlayerController.update conserva llamada con InputSnapshot; duración de paso opcional. PlayerConfig añade jumpCutSpeed y coyoteTimeMs opcionales, configurados en src/config/player.ts.
- MovementSandboxScene entrega duración del paso físico. Sin cambios internos en otros módulos.

### Wall Mechanics (fase 2.3)

- src/modules/player/WallController.ts: política interna de deslizamiento, impulso, bloqueo y lado consumido.
- PlayerController coordina salto normal y pared; PlayerBody añade límite de caída opcional, adaptador Arcade lo aplica por paso. Configuración wall opcional; diagnóstico DOM.
- Escenario de movimiento extiende pared derecha; sin nuevos módulos de plataforma.

### Vertical Camera (fase 2.4)

- src/modules/camera/index.ts: API pública CameraController y tipos. Consume coordenada Y y configuración; sin dependencia de Phaser ni player.
- CameraController.ts: seguimiento acotado, zona muerta, reset, snapshots.
- src/config/descentSandbox.ts: layout diagnóstico profundo; MovementSandboxScene acepta layout opcional y aplica cámara de Phaser tras paso físico.
- src/main.ts: selección de modo descent y diagnóstico de cámara; viewport y player intactos.

### Stomp System (fase 3.1)

- src/modules/combat/index.ts: API pública StompController, isStomp y contratos CombatRect, StompTarget, CombatSnapshot.
- StompController.ts: clasificación geométrica del cruce y derrotas idempotentes; sin imports de otros módulos.
- src/config/combatSandbox.ts: dos objetivos inmóviles de diagnóstico.
- MovementSandboxScene: convierte snapshots de player a rectángulos y resuelve combate después de física. main presenta contador; modos anteriores conservados.

### Health & Damage (fase 3.2)

- src/modules/combat/HealthController.ts: salud, invulnerabilidad por tick, daño y muerte; API pública a través de index.ts.
- StompController.hasDamageContact: consulta de solape con objetivos vivos, sin mutar estado.
- src/config/healthSandbox.ts: modo de salud aislado con parámetros provisionales.
- MovementSandboxScene compone salud tras stomp y presenta snapshots; main gestiona bloqueo al morir y reinicio. No modifica APIs de player, input, viewport ni lifecycle.

### Enemy Patrol (fase 3.3)

- src/modules/enemies/index.ts: API pública PatrolController, PatrolConfig, EnemySnapshot. Sin imports de otros módulos.
- src/config/enemySandbox.ts: tres patrullas en plataformas continuas.
- Combat recibe posiciones horizontales opcionales; la escena compone enemigos, combate y salud vía APIs públicas. No modifica player ni plataforma.

### Environmental Hazards (fase 3.4)

- src/modules/hazards/index.ts: HazardController y contratos de rectángulos, configuración, fases y snapshots.
- src/config/hazardSandbox.ts: pinchos estáticos y vapor temporizado.
- MovementSandboxScene compone hazards y health por APIs públicas, sin modificar player, viewport o lifecycle. main presenta fases.

### Vertical Slice técnico (fase 4.1)

- src/modules/progression/index.ts: GoalController, GoalRect y RunSnapshot. Regla pura de llegada y resultado terminal.
- src/config/verticalSlice.ts: datos del recorrido integrado; no define un nivel de producción.
- MovementSandboxScene compone APIs públicas y resuelve objetivo después de daño; main presenta resultado y reinicio.

### Presentación A.1

- src/modules/presentation/index.ts: API pública RootCaveView. RootCavePixels define arte nativo; RootCaveView compone snapshots sin alterar lógica.
- MovementSandboxScene instancia la presentación opcional y mantiene sus cuerpos físicos. main selecciona level1; slice sigue técnico.

## Dependencias

Las escenas componen e inyectan servicios. Player no conoce UI, audio ni storage; combat no importa internals de player/enemies; progression no escribe storage directamente; UI no cambia estados de gameplay sin pasar por acciones públicas. World entrega consultas de colisión y datos, no controla el jugador. El núcleo no contiene lógica específica de Android/PC. Evitar singletons globales; eventos tipados únicamente donde desacoplen de forma útil.

Los módulos liberan listeners, timers, colliders y recursos propios al salir de escena. Documentar API, entradas, salidas, consumidores, errores y pruebas antes de implementar cada módulo. No cambiar firmas sin autorización.
