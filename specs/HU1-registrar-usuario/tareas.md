# HU1 · Tareas (solo la pantalla)

[spec.md](spec.md) está **Implementada** (pantalla, 1-dic-2026). El backend ya está implementado. En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Catálogo · `formato.numeroDocumento.<TIPO>` en `catalogo-mensajes.properties`, prueba del backend que los compara con `TipoDocumento.getFormatoEsperado()` y `catalogo-mensajes.json` regenerado con `scripts/exportar_docs.py` (CA10)
- [x] T2 · Pantalla · `identidad/usuarios.service.ts` (`registrar`, `correoDisponible`) e `identidad/tipos-documento.ts`, con `usuarios.service.spec.ts` (CA1, CA8)
- [x] T3 · Pantalla · Componente `identidad/registro` con el formulario, las tarjetas de rol, la casilla de TI y las validaciones al salir de cada campo; ruta `/registro` (CA5, CA6, CA7, CA13)
- [x] T4 · Pantalla · Consulta de `correo-disponible` al salir del correo (CA8)
- [x] T5 · Pantalla · Envío y respuestas del backend: éxito a `/iniciar-sesion` con EXI-USU-01, errores junto a su campo y ERR-GEN-07 (CA1, CA2, CA3, CA4, CA9, CA10, CA12, CA13, AG-10)
- [x] T6 · Pantalla · Enlaces «¿No tiene cuenta? Regístrese» en inicio de sesión y «¿Ya tiene cuenta? Inicie sesión» en el registro
- [x] T7 · Verificación · `./mvnw verify` (1194 pruebas), `npx ng lint`, `npx ng test --watch=false` (104 pruebas) y `npx ng build` en verde; contrato verificado por el proxy de `ng serve` con el backend local (CA1 a CA4, CA8 a CA13); la revisión visual en celular y computador queda en las instrucciones del PR; estado en **Implementada** y `/pull-request`
