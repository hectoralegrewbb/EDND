# Changelog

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
