# HU1 · Formato del celular · Tareas

[spec.md](spec.md) está **Implementada**. En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Dominio · `IndicativoCelular` (los 9 países de PAR-USU-13) y `Usuario.validarCelular` (política 17) en `registrar` y `actualizarPerfil`, con `IndicativoCelularTest`, `UsuarioTest` y `UsuarioActualizarPerfilTest`; se ajustan las pruebas que registraban `3001234567` sin indicativo (HU1 CA14, HU3 CA9)
- [x] T2 · Catálogo · ERR-USU-17, `formato.numeroCelular.<ISO>` y `formato.numeroCelularSinIndicativo` en `catalogo-mensajes.properties`, `FormatoCelularCatalogoTest` y `catalogo-mensajes.json` regenerado (P1, P3)
- [x] T3 · REST · 422 con el texto de ERR-USU-17 en el registro y en el perfil: `UsuarioControllerTest`, `PerfilControllerTest` y `RegistroUsuarioPuntaAPuntaTest` (HU1 CA14, HU3 CA9)
- [x] T4 · Pantalla · `identidad/indicativos-celular.ts` y las 9 banderas en `public/banderas/` con su `LICENSE`, con `indicativos-celular.spec.ts` (P4)
- [x] T5 · Pantalla · El celular del registro con el selector de indicativo, la ayuda por país, el envío de `+indicativo+número` y ERR-USU-17 junto al número (HU1 CA7, CA14)
- [x] T6 · Verificación · `./mvnw verify`, `npx ng lint`, `npx ng test --watch=false` y `npx ng build`; nota en P5 de [HU1-registrar-usuario](../HU1-registrar-usuario/spec.md); estado en **Implementada** y `/pull-request`
