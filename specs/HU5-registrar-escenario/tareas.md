# HU5 · Tareas (solo la pantalla)

[spec.md](spec.md) está **Aprobada** (pantalla, 3-dic-2026). El backend ya está implementado. En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Catálogo · `campo.departamentoId`, `campo.ubicacion` y `formato.fotos` en `catalogo-mensajes.properties`, y `catalogo-mensajes.json` regenerado con `scripts/exportar_docs.py` (P5; CA8, CA9 a CA11)
- [x] T2 · Pantalla · `ubicacion/ubicacion.service.ts` (`departamentos`, `ciudades`) y `escenarios/escenarios.service.ts` (`registrar` multipart), con sus pruebas (CA1, CA6)
- [x] T3 · Pantalla · Leaflet (`leaflet`, `@types/leaflet`, estilos en `angular.json`), `environment.mapas.centro` entre Medellín y Rionegro (P2, D16) y el componente `escenarios/mapa-ubicacion` (CA1, CA5)
- [x] T4 · Pantalla · Componente `escenarios/registro-escenario` con el formulario, departamento y ciudad, el mapa y las validaciones al salir de cada campo; ruta `/mis-escenarios/nuevo` como hija de `/mis-escenarios`, con el guard en la ruta padre (P1) (CA2, CA6, CA7, CA8)
- [x] T5 · Pantalla · Fotos: agregar, miniaturas y quitar, con la ayuda del catálogo (P4)
- [ ] T6 · Pantalla · Envío y respuestas del backend: éxito con EXI-ESC-01 y formulario limpio, errores junto a su campo o sección, ERR-ESC-01 en el aviso y ERR-GEN-07 (CA1, CA2, CA3, CA4, CA5, CA9, CA10, CA11, AG-10)
- [ ] T7 · Verificación · `./mvnw verify` (por el catálogo), `npx ng lint`, `npx ng test --watch=false` y `npx ng build`; revisión en celular y computador con el backend local; estado en **Implementada** y `/pull-request`
