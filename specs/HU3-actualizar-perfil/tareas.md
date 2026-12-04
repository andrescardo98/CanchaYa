# HU3 · Tareas (solo la pantalla)

[spec.md](spec.md) está **Aprobada** (pantalla, 3-dic-2026). El backend ya está implementado. En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Pantalla · `SesionService.idUsuario()` (P1), `UsuariosService.consultarPerfil` y `actualizarPerfil`, con sus pruebas (CA1, CA4, CA6)
- [x] T2 · Pantalla · `unirCelular` y `separarCelular` en `indicativos-celular.ts`, el registro pasa a usar `unirCelular`, e `identidad/roles.ts` (CA1, CA9, P5, P6)
- [x] T3 · Pantalla · Componente `identidad/perfil`: carga del perfil, formulario con el selector de indicativo, recuadro de solo lectura y validaciones al salir de cada campo; ruta `/mi-perfil` con `sesionGuard` (CA1, CA5, CA6, CA7, AG-10)
- [ ] T4 · Pantalla · Guardar y respuestas del backend: EXI-USU-02 con el formulario actualizado, errores junto a su campo, aviso y ERR-GEN-07 (CA1, CA2, CA3, CA4, CA5, CA6, CA8, CA9, AG-10)
- [ ] T5 · Verificación · `npx ng lint`, `npx ng test --watch=false` y `npx ng build`; prueba con el backend local por el proxy de `ng serve`; estado en **Implementada** y `/pull-request`
