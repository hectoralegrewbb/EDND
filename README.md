# EDND — Every Day a New Day

Plataformas 2D de descenso vertical: un salto de fe, siete biomas subterráneos y la búsqueda de un gato perdido.

**Estado:** fase 0 (Foundation), documentación inicial. Aún no existe una build jugable.

## Stack y plataformas

- Phaser + TypeScript + Vite.
- Una base de código para web, Android y PC, con teclado, multitouch y gamepad.
- Responsive desde 320 px CSS, en orientación vertical y horizontal; físicas independientes del viewport.
- Pixel art de estética retro y música chiptune/electro.

## Documentación

| Documento | Contenido |
| --- | --- |
| [GDD](docs/GDD.md) | Juego, niveles, mecánicas y propuestas |
| [PROJECT_MAP](docs/PROJECT_MAP.md) | Responsabilidades, APIs y dependencias |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Stack, composición y plataformas |
| [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md) | Arte, interfaz y responsive |
| [SECURITY](docs/SECURITY.md) | Validación, persistencia y seguridad |
| [CHANGELOG](docs/CHANGELOG.md) | Cambios aprobados y pendientes |
| [TEST_PLAN](docs/TEST_PLAN.md) | Criterios de aceptación |

## Desarrollo

La fase siguiente configurará Node, npm, TypeScript, Phaser y Vite, fijará versiones y añadirá scripts de desarrollo, compilación y pruebas. Los comandos npm todavía no están disponibles.

Antes de modificar un módulo: identificar sus APIs y dependencias, presentar plan, riesgo y pruebas; pedir aprobación si se afectan varios módulos o el despliegue. Mantener firmas y estructura, no refactorizar fuera del alcance y actualizar el changelog. Documentación en español, identificadores de código en inglés.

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
