# HU13 · Tareas de la pantalla de administración de escenarios

[spec.md](spec.md) está **Implementada** (salvo INF-ESC-04, P10). En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Catálogo · Traer de `dcf1c90` (rama de HU6), con las mismas líneas, la sección `estados` en `exportar_docs.py`, `MensajesService.estado(valor)` y su prueba; regenerar `catalogo-mensajes.json` con el script (con INF-ESC-04 si ya está en el Excel) y revisar el diff (P9, P7). INF-ESC-04 todavía no está en el Excel: se regenera de nuevo cuando esté (P10)
- [x] T2 · Pantalla · `escenarios.service.ts`: `listarAdministracion(estado?)` y `cambiarEstado(id, estado)`, con sus interfaces (CA1, CA2, CA3)
- [x] T3 · Pantalla · Ruta `/administracion/escenarios` con `/administracion` que redirige ahí y `sesionGuard` en la ruta padre; ajustar `app.routes.spec.ts` y el comentario de `PaginaPendiente` (AG-11, P6)
- [x] T4 · Pantalla · `administracion-escenarios`: tabla, filtros, carga de la lista, INF-ESC-04 si está vacía y errores de la lista (CA1, CA5, AG-09, AG-10). La lista vacía queda con el respaldo de P7 (tabla sin filas) hasta que exista INF-ESC-04
- [x] T5 · Pantalla · `administracion-escenarios`: botones «Activar» e «Inactivar», la fila que cambia o sale según el filtro, aviso de éxito y de error, botón deshabilitado mientras espera (CA1, CA2, CA3, CA4, CA5, CA6, CA7, AG-10, P4)
- [x] T6 · Pantalla · Estilos para celular y computador según el prototipo, con la tabla en un contenedor `overflow-x: auto` (AG-21, P5)
- [x] T7 · Verificación · `npx ng lint`, `npx ng test --watch=false` y `npx ng build`; estado Implementada en `spec.md` y `specs/README.md`; `/pull-request`
