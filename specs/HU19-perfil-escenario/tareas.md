# HU19 · Tareas

[spec.md](spec.md) está **Aprobada**. En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Dominio · `Escenario.calcularCalificacionPromedio(List<Short>)` y `Cancha.publicarEnBusqueda(Escenario, boolean escenarioTieneHorarios)` con las firmas de `clases.md`, y sus pruebas `EscenarioCalificacionPromedioTest` y `CanchaPublicarEnBusquedaTest` (CA1 promedio y canchas publicables, CA2; políticas 11 y 12 de Escenario, política 11 de Cancha). Se corrigió la celda K62 de la hoja Cancha del Excel de clases (P5)
- [x] T2 · Puertos · `ConsultarPerfilEscenario` (entrada, con los records `PerfilEscenario` y `CanchaPerfil`), `ConsultaCalificaciones` (salida) y `escenarios.infrastructure.calificaciones.ConsultaCalificacionesSinResenas` (P6), con `ConsultaCalificacionesSinResenasTest` y `ConexionConsultaCalificacionesTest` (esta necesita Docker; se confirma en T7)
- [x] T3 · Caso de uso · `ConsultarPerfilEscenarioCasoUso`: ERR-ESC-06 con `estaActivo()`, canchas publicables con `RepositorioHorarios.buscarPorEscenario`, ciudad y departamento con `ConsultaUbicacion`, tipo con `RepositorioTiposCancha` y promedio con `idsCanchas` y `ConsultaCalificaciones` (CA1, CA2, CA4), con `ConsultarPerfilEscenarioCasoUsoTest` (8 pruebas). Si faltara la ciudad o el departamento (la llave foránea lo impide), es un error inesperado (ERR-GEN-07)
- [x] T4 · REST · `GET /api/escenarios/{id}/perfil`, `RespuestaPerfilEscenario`, ruta pública en `ConfiguracionSeguridad` (solo GET) e `INF-RSE-01` en `catalogo-mensajes.properties` (CA1, CA2, CA3, CA4, CA6), con `PerfilEscenarioControllerTest` (6 pruebas). `EscenarioControllerTest` y `EstadoEscenarioControllerTest` reciben el simulacro del nuevo caso de uso
- [x] T5 · Punta a punta · `PerfilEscenarioPuntaAPuntaTest` (7 pruebas) con un escenario ACTIVO, uno INACTIVO, uno sin horarios y uno inexistente, sin token (CA1, CA2, CA3, CA4, CA6). También revisa que el celular del administrador no salga y que `GET /api/escenarios` siga pidiendo sesión
- [x] T6 · Documentación · paquete `calificaciones` (temporal) en `AGENTS.md` (hecho en T2) y sección «Pendientes en los Excel de origen» en [spec.md](spec.md): la D40 y la corrección de P3 quedan para el desarrollador
- [x] T7 · Verificación · `./mvnw verify` en verde el 17-nov-2026 (489 pruebas, incluye `ArquitecturaTest`) y estado de `spec.md` en **Implementada**. El commit y el pull request se hacen con la confirmación del desarrollador

No hay tarea de persistencia: se reutilizan los métodos de los repositorios que ya existen y no se cambia el modelo de datos.

## Pantalla

La parte de la pantalla de [spec.md](spec.md) está **Implementada**. Rama `feat/HU19-pantalla-perfil-escenario`.

- [x] T8 · Pantalla · `EscenariosService.consultarPerfil(id)` con las interfaces `PerfilEscenario` y `CanchaPerfil`, y sus pruebas en `escenarios.service.spec.ts` (CA1, CA4)
- [x] T9 · Pantalla · `MapaUbicacion` con la entrada `soloLectura`: sin clic y centrado en el punto con `mapas.acercamientoEscenario` de `environment`; HU5 no cambia (CA1, P11)
- [x] T10 · Pantalla · rutas `/escenarios/:escenarioId` (pública, con el componente `PerfilEscenario` todavía vacío) y `/canchas/:canchaId/disponibilidad` (`PaginaPendiente`, P7), con `app.routes.spec.ts` (CA5, CA6)
- [x] T11 · Pantalla · `escenarios/perfil-escenario/`: encabezado con calificación o INF-RSE-01, galería con imagen por defecto (`public/escenario-por-defecto.svg`, P10), descripción, contacto, mapa y errores ERR-ESC-06 y ERR-GEN-07 (CA1, CA2, CA3, CA4), con `perfil-escenario.spec.ts` (9 pruebas) y la variable `--canchaya-calificacion` en `styles.scss`
- [x] T12 · Pantalla · la sección «Canchas» del perfil con tipo, precio por hora y «Ver disponibilidad» (CA1, CA5, P9), con 3 pruebas más en `perfil-escenario.spec.ts` (12 en total)
- [x] T13 · Verificación · `npx ng lint`, `npx ng test --watch=false` (343 pruebas) y `npx ng build` en verde el 9-dic-2026; revisada en el navegador contra el backend local (escenario activo, sin canchas y sin fotos, e inactivo); estado **Implementada (pantalla)**. El pull request se abre con la confirmación del desarrollador
