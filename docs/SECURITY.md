# Seguridad y datos v0.1

## Alcance

Juego web-first local, sin cuentas, backend, credenciales ni telemetría prevista. No recoger PII. El repositorio es público; nunca incluir tokens, claves, archivos .env privados, firmas Android ni credenciales de distribución. Antes de tocar auth, storage o fetch, declararlo en el plan.

## Persistencia propuesta

Solo storage lee/escribe el adaptador local (localStorage como candidato web; adapter nativo por evaluar). Validar todo dato al entrar y recuperar; tratar almacenamiento no disponible, cuota excedida, JSON corrupto y versión desconocida sin romper la partida.

| Dato | Lectores autorizados | Retención y borrado |
| --- | --- | --- |
| Volumen y opciones | UI, audio mediante API | Hasta restablecer opciones o borrar datos |
| Controles | Input y UI mediante API | Hasta restablecer opciones o borrar datos |
| Checkpoint, progreso, corazones máximos | Progression y UI mediante API | Hasta nueva partida o borrar partida |
| Estado temporal de input | Input y player mediante snapshot | Memoria de sesión; limpiar al perder foco, pausa o destruir escena |

El esquema y claves se definirán antes de implementar. Validar tipos, límites (vida 0 a capacidad, capacidad 3 a 8), IDs de sección y rangos. No sobrescribir una versión desconocida sin recuperación o confirmación; permitir reinicio explícito de progreso. No sincronización entre dispositivos ni datos personales.

## Recursos e inputs

Validar mapas y configuraciones: tipos, dimensiones, IDs, referencias, rangos y rutas permitidas; no ejecutar código proveniente de datos. Sanitizar contenido si se inserta en DOM, preferir textContent sobre HTML dinámico. No interpolar entrada en rutas, comandos ni código. Limitar requests y gestionar errores/timeouts al cargar recursos. Si se introduce backend, validar también en servidor y revisar amenazas antes de implementar.

## Dependencias y distribución

Fijar dependencias con lockfile, revisar advisories y licencias, no actualizar automáticamente sin pruebas. HTTPS para distribución web, CSP compatible con recursos reales a definir, sin scripts remotos innecesarios. Revisar permisos mínimos de Android y configuración segura de empaquetadores si se aprueban. Electron, si se incorpora, deberá aislar contexto, desactivar Node integration en contenido web y restringir navegación/IPC. No guardar secretos en variables VITE_*. No loguear PII ni contenido de partidas; diagnósticos mínimos y sanitizados.

Pendientes: licencias, política offline, claves de persistencia, migraciones, CSP y procesos de firma/distribución.
