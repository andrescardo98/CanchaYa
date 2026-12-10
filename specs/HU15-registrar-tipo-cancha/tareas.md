# HU15 · Tareas

[spec.md](spec.md) está **Implementada**. En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Dominio · `TipoCancha.registrar`, `validarAdministrador`, `normalizarCodigo` y `conNuevoId`, con `TipoCanchaRegistrarTest` (CA1, CA3, CA5; políticas 1 y 3)
- [x] T2 · Caso de uso · `RegistrarTipoCancha` y `ConsultarCodigoTipoCanchaDisponible` con sus casos de uso, `existeCodigo` y `guardar` en `RepositorioTiposCancha` y un repositorio en memoria para las pruebas; `PAR-TCA-01` en `application.properties` (CA1, CA3, CA4, CA5, CA8; políticas 1 a 4)
- [x] T3 · Persistencia · `existeCodigo` y `guardar` en `RepositorioTiposCanchaJpa` (ERR-TCA-02 si la base rechaza el código), con su prueba (CA1, CA4)
- [x] T4 · REST · `TipoCanchaController` (`POST /api/tipos-cancha`, `GET /api/tipos-cancha/codigo-disponible` y el `GET /api/tipos-cancha` que se mueve de `CanchaController`), `SolicitudRegistroTipoCancha`, `RespuestaRegistroTipoCancha`, `CodigoTipoCanchaDisponible`, `ERR-TCA-01 → 403`, y los mensajes, campos y formatos en `catalogo-mensajes.properties` (CA1 a CA5, CA8)
- [x] T5 · Punta a punta · `RegistroTipoCanchaPuntaAPuntaTest`: registrar y verlo en la lista, sin rol, código repetido, capacidad fuera de rango y código disponible (CA1, CA3, CA4, CA5, CA8)
- [x] T6 · Pantalla · `campos` y `formatos` nuevos en `catalogo-mensajes.json` (con `scripts/exportar_docs.py`) y `TiposCanchaService`, con su prueba (CA1, CA8)
- [x] T7 · Pantalla · componente `TiposCancha` y ruta `/administracion/tipos-cancha`, en celular y computador (CA1, CA2, CA3, CA6, CA7, CA8)
- [x] T8 · Verificación · `./mvnw verify`; `npx ng lint`, `npx ng test --watch=false` y `npx ng build`; `/pull-request`
