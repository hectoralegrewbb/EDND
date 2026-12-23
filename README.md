# EDND — Every Day a New Day

Plataformas 2D de descenso vertical: un salto de fe, siete biomas subterráneos y la búsqueda de un gato perdido.

**Estado:** base de movimiento, combate y peligros integrada; Vertical Slice técnico y validación en curso. Demo técnica, no gameplay de producción.

## Stack y plataformas

- Phaser + TypeScript + Vite.
- Una base de código para web, Android y PC, con teclado, multitouch y gamepad.
- Responsive desde 320 px CSS, en orientación vertical y horizontal; físicas independientes del viewport.
- Pixel art de estética retro y música chiptune/electro.

## Documentación

| Documento                              | Contenido                                         |
| -------------------------------------- | ------------------------------------------------- |
| [GDD](docs/GDD.md)                     | Juego, niveles, mecánicas y propuestas            |
| [PROJECT_MAP](docs/PROJECT_MAP.md)     | Responsabilidades, APIs y dependencias            |
| [ARCHITECTURE](docs/ARCHITECTURE.md)   | Stack, composición y plataformas                  |
| [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) | Arte, interfaz y responsive                       |
| [SECURITY](docs/SECURITY.md)           | Validación, persistencia y seguridad              |
| [CHANGELOG](docs/CHANGELOG.md)         | Cambios aprobados y pendientes                    |
| [TEST_PLAN](docs/TEST_PLAN.md)         | Criterios de aceptación                           |
| [BALANCE](docs/BALANCE.md)             | Parámetros experimentales y protocolo de playtest |

## Desarrollo

Node 24.24.0 y npm 11.21.3 (ver .nvmrc y package.json). Phaser 4.3.0, TypeScript 5.9.3 y Vite 8.4.5 con versiones exactas. El lockfile inicial fue generado por npm en GitHub Actions, verificado contra el artefacto original y versionado.

```sh
npm ci
npm run dev
npm run build
npm run preview
npx playwright install chromium firefox
npm run check
```

Scripts adicionales: typecheck, lint, format, format:check, test, test:watch y test:e2e (requiere build previa). En Android físico, usar `npm run dev:lan` y abrir la IP de la PC con puerto 5173 en una red confiable. El servidor normal escucha solo localhost; no exponerlo a Internet. El canvas actual es exclusivamente una prueba técnica. Su resolución lógica y preferencia de escala se configuran en `src/config/viewport.ts`; no son una resolución de juego aprobada.

CI comprueba instalación, tipos, formato, lint, unit, build, E2E y audit; desde fase 1.5 publica únicamente el build validado de main en GitHub Pages. CI exige el lockfile versionado en todas las ramas y utiliza npm ci. La primera ejecución completa (51072798979) pasó instalación, tipos, lint, formato, unit, build, E2E y auditoría al umbral high. El commit final de Foundation pasó CI de push y PR (51075457749 y 51075543418), y el PR #1 se integró en main. Viewport 1.1 pasó CI 51078555931 y fue integrado mediante PR #2. Input 1.2 pasó CI 51079773617 (29 unit y 25 E2E), integrado mediante PR #3. Lifecycle 1.3 pasó 76 pruebas en CI 51081798896 (PR #4); Integration Sandbox 1.4 pasó 93 pruebas en CI 51083385679 (PR #5). La prueba Android física sigue pendiente.

Antes de modificar un módulo: identificar sus APIs y dependencias, presentar plan, riesgo y pruebas; pedir aprobación si se afectan varios módulos o el despliegue. Mantener firmas y estructura, no refactorizar fuera del alcance y actualizar el changelog. Documentación en español, identificadores de código en inglés.

El panel de diagnóstico muestra dirección y acciones mantenidas. Teclado: A/D o flechas, espacio, Escape y Enter. Touch: botones de prueba. Gamepad estándar: D-pad/stick, botón inferior para salto, Start para pausa, botón derecho para confirmación diagnóstica. Los mapeos están en src/config/input.ts; no son controles de producción aprobados. Conectar un gamepad y activarlo con un botón puede ser necesario para que el navegador lo exponga.

El panel de ciclo de vida muestra los ticks de diagnóstico. Escape o el control Pausa detienen Phaser. Perder foco, ocultar la página o una navegación conservada por BFCache requieren confirmación explícita mediante Continuar cuando el host vuelve a estar disponible. La prueba real de BFCache, bloqueo de pantalla y gamepad físico sigue pendiente.

El Sandbox muestra una cuadrícula y marcador abstracto: dirección mueve el marcador, salto cambia su altura y color sin físicas; pausa y Continuar prueban lifecycle. Métricas visibles de escala, DPR, coordenadas y ticks. Para probar en PC y móvil en la misma red, usar dev:lan; La demo publicada está en https://hectoralegrewbb.github.io/EDND/; cada nuevo modo requiere que su revisión supere CI y Pages. El pipeline solo publica dist/ tras superar todas las pruebas y auditoría. Para activar el origen de publicación si fuera necesario: Settings > Pages > Source > GitHub Actions.

Movement Sandbox: abrir `?mode=movement` en la demo web una vez integrado y publicado. A/D o flechas para caminar, espacio para salto simple, Escape para pausa, Continuar para reanudar. Rectángulos provisionales, gravedad y colisiones reales; no son arte ni balance definitivos. Parámetros en src/config/player.ts y escenario en src/config/movementSandbox.ts. La URL sin query conserva Integration Sandbox.

En fase 2.2, soltar salto antes del ápice acorta el ascenso. Mantener salto conserva el impulso completo; coyote de 100 ms tras salir de plataforma, sin doble salto. Sin jump buffer.

Fase 2.3: mantener dirección contra una pared mientras se cae limita el descenso; pulsar salto en contacto aéreo impulsa hacia el lado opuesto. Desde 2.3.2, el mismo lado admite saltos repetidos mientras quede resistencia: 1200 ms de slide, coste de 200 ms por salto y recuperación al aterrizar. Pared de prueba extendida; parámetros experimentales en player.ts.

Fase 2.4: modo `?mode=descent` con pozo diagnóstico de 160 × 960 px, cámara vertical acotada y zona muerta. Movimiento conserva el sandbox de 160 × 160. Sin arte ni cambios de físicas; parámetros en src/config/descentSandbox.ts. Disponible tras CI y publicación.

Modo `?mode=combat`: sandbox técnico de stomp, dos objetivos estáticos y contador de derrotas. Contactos laterales y desde abajo no atacan; todavía sin daño al jugador ni rebote.

Modo `?mode=health`: salud diagnóstica, daño por contacto, inmunidad temporal, muerte y reinicio explícito. Conserva el modo combat de stomp aislado.

Modo `?mode=enemies`: enemigos patrulleros de geometría provisional, límites de plataforma, stomp y daño de contacto. Disponible tras validación.

Modo `?mode=hazards`: pinchos y vapor con aviso, daño activo y reposo, integrados con salud. Disponible tras CI.

Modo `?mode=slice`: recorrido diagnóstico integrado de principio a fin, salida verde al fondo y reinicio explícito. No es el nivel 1 definitivo.

Modo `?mode=level1`: Cavernas de raíces, primera adaptación artística del mismo recorrido técnico. Sprites, terreno, HUD y peligros pixelados; disponible tras CI y publicación.

## Campaña (versión de prueba)

La URL sin parámetros abre el juego: título con Empezar, Continuar, Opciones y FAQ; prólogo con el salto de fe, siete mundos de tres secciones y el reencuentro con el gato. Todo con formas provisorias; el arte se hace cuando la jugabilidad esté cerrada.

- Secciones armadas con bloques de 20 celdas de 8 px (`src/modules/campaign/chunks.ts`) y un mundo por bioma del GDD (`worlds.ts`). La misma sección se arma siempre igual.
- Enemigos, peligros, recogibles, rocas que se caen y jefes en `src/modules/campaign`; lógica pura y probada sin Phaser.
- Controles como en Iluminary: mitad izquierda stick flotante, mitad derecha salto; teclado A/D o flechas, Espacio/W/Z/K saltar, Esc/P pausa; gamepad.
- Para probar: `?seccion=N` (0 prólogo, 1 a 21 las secciones) arranca directo en esa sección; `&inmortal=1` ignora el daño.
- Los sandboxes técnicos siguen en `?mode=integration`, `?mode=level1`, etc.

## Roadmap

0. Foundation: documentación y toolchain.
1. Cross-platform Core: viewport, input, ciclo de vida.
2. Movement Sandbox: físicas, saltos y cámara.
3. Combat Sandbox: stomp, salud, enemigos y peligros.
4. Vertical Slice: nivel 1, sus tres secciones, arte, audio y HUD.
5. Distribution: validación de web, Android y PC; empaquetado según aprobación.
6. Production: niveles 2–7.
7. Release: balance, accesibilidad y rendimiento.

Licencia y distribución de código y recursos: pendientes de definir. El repositorio público no implica una licencia de reutilización.
