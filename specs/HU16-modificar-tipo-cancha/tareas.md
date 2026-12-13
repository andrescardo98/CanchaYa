# HU16 · Tareas

[spec.md](spec.md) está **Implementada**. En cada tarea se escribe primero la prueba del criterio.

- [x] T1 · Dominio · `TipoCancha.modificar` (atributos `codigo`, `nombre` y `capacidadJugadores` sin `final`), con `TipoCanchaModificarTest` (CA1, CA3, CA6; políticas 1 y 3)
- [x] T2 · Caso de uso · `ModificarTipoCancha` y `ModificarTipoCanchaCasoUso`; `buscarPorId`, `existeCodigoEnOtroTipo` y `actualizar` en `RepositorioTiposCancha` y en el repositorio en memoria de las pruebas (CA1, CA3, CA4, CA5, CA6; políticas 1, 3, 5 y 6)
- [x] T3 · Persistencia · `buscarPorId`, `existeCodigoEnOtroTipo` y `actualizar` en `RepositorioTiposCanchaJpa` (ERR-TCA-06 si la base rechaza el código), con su prueba y la de que el cambio se ve en las canchas del tipo (CA1, CA5)
- [x] T4 · REST · `PUT /api/tipos-cancha/{id}` en `TipoCanchaController`, `SolicitudModificarTipoCancha`, `RespuestaModificarTipoCancha`, `ERR-TCA-05 → 404` y `EXI-TCA-02`, `ERR-TCA-05` y `ERR-TCA-06` en `catalogo-mensajes.properties` (CA1, CA2)
- [x] T5 · Punta a punta · `ModificacionTipoCanchaPuntaAPuntaTest`: modificar y verlo en la lista, sin rol, tipo inexistente, código de otro tipo y capacidad fuera de rango (CA1, CA3 a CA6)
- [x] T6 · Pantalla · `TiposCanchaService.modificar`, con su prueba (CA1)
- [x] T7 · Pantalla · «Editar» en cada fila y modo edición del formulario de `TiposCancha`, en celular y computador (CA1 a CA6)
- [x] T8 · Verificación · `./mvnw verify`; `npx ng lint`, `npx ng test --watch=false` y `npx ng build`; `/pull-request`
