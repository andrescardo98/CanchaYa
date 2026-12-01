# HU1 · Tareas (solo la pantalla)

[spec.md](spec.md) está **Aprobada** (pantalla, 1-dic-2026). El backend ya está implementado. En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Catálogo · `formato.numeroDocumento.<TIPO>` en `catalogo-mensajes.properties`, prueba del backend que los compara con `TipoDocumento.getFormatoEsperado()` y `catalogo-mensajes.json` regenerado con `scripts/exportar_docs.py` (CA10)
- [x] T2 · Pantalla · `identidad/usuarios.service.ts` (`registrar`, `correoDisponible`) e `identidad/tipos-documento.ts`, con `usuarios.service.spec.ts` (CA1, CA8)
- [ ] T3 · Pantalla · Componente `identidad/registro` con el formulario, las tarjetas de rol, la casilla de TI y las validaciones al salir de cada campo; ruta `/registro` (CA5, CA6, CA7, CA13)
- [ ] T4 · Pantalla · Consulta de `correo-disponible` al salir del correo (CA8)
- [ ] T5 · Pantalla · Envío y respuestas del backend: éxito a `/iniciar-sesion` con EXI-USU-01, errores junto a su campo y ERR-GEN-07 (CA1, CA2, CA3, CA4, CA9, CA10, CA12, CA13, AG-10)
- [ ] T6 · Pantalla · Enlaces «¿No tiene cuenta? Regístrese» en inicio de sesión y «¿Ya tiene cuenta? Inicie sesión» en el registro
- [ ] T7 · Verificación · `./mvnw verify` (por T1), `npx ng lint`, `npx ng test --watch=false` y `npx ng build`; revisión en celular y computador; estado en **Implementada** y `/pull-request`
