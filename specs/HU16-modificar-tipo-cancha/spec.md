# HU16 · Modificar un tipo de cancha

**Estado:** Implementada (13-dic-2026) · **HU:** [HU16](../../docs/historias/HU16.md) · **Módulo:** Escenarios y canchas (`co.edu.uco.canchaya.escenarios`) · **Alcance:** backend y pantalla

## Fuentes

- Dominio: [TipoCancha](../../docs/dominio/TipoCancha.md), atributos, tabla «Uso de cada atributo» (el `id` es requerido y no se modifica) y responsabilidad `modificar` (políticas 1, 5, 6 y 3).
- Mensajes: `EXI-TCA-02`, `ERR-TCA-01`, `ERR-TCA-03`, `ERR-TCA-05`, `ERR-TCA-06` y `ERR-GEN-01` a `ERR-GEN-04` ([mensajes.md](../../docs/especificacion/mensajes.md)).
- Parámetros: `PAR-TCA-01` (capacidad de 2 a 22 jugadores, «Definido») ([parametros.md](../../docs/especificacion/parametros.md)). Ya está en `application.properties` (HU15).
- Aspectos generales: AG-03 (todos los errores a la vez), AG-04 (después de modificar, el formulario muestra los datos actualizados; si hay error, conserva lo escrito), AG-06 (espacios sobrantes), AG-11 (rutas con sesión), AG-14 (el `id` no se muestra) y AG-21 (celular y computador).
- Decisiones: D04 (la gestión del catálogo es del Release 2) y D39 (paquetes). RN-16: solo el administrador del sistema gestiona el catálogo.
- Diseño: `TipoCancha.modificar(codigo, nombre, capacidadJugadores, solicitante)` en [clases.md](../../docs/diseno/clases.md): no estático, no devuelve nada y lanza ERR-TCA-01 y ERR-TCA-03; el caso de uso revisa antes ERR-TCA-05 y ERR-TCA-06. Los atributos `codigo`, `nombre` y `capacidadJugadores` son «no final».
- Prototipo: «10 Tipos de cancha» ([celular](../../docs/prototipos/celular/10-tipos-de-cancha.png), [computador](../../docs/prototipos/computador/10-tipos-de-cancha.png)): el botón «Editar» de cada fila. El prototipo no dibuja el formulario de edición (P1).
- Código que se reutiliza (HU15): `TipoCancha.validarAdministrador` y `normalizarCodigo`, `RepositorioTiposCancha` y `RepositorioTiposCanchaJpa` (con la traducción de `uq_tipo_cancha_codigo`), `TipoCanchaController`, `SolicitudRegistroTipoCancha` (mismas reglas de datos), `RespuestaTipoCancha`, `ERR-TCA-01 → 403` y, en la pantalla, el componente `TiposCancha` y `TiposCanchaService`. El patrón de modificar es el de HU9 (`ModificarCanchaCasoUso`, `existeNombreEnOtraCancha`, `actualizar` con `saveAndFlush`, `RespuestaModificarCancha`).

## Qué se construye

El administrador del sistema corrige el código, el nombre o la capacidad de jugadores de una modalidad del catálogo. El backend revisa el rol, que el tipo exista, que ningún **otro** tipo tenga ese código (el mismo tipo sí puede conservarlo) y que la capacidad esté en el rango de `PAR-TCA-01`, y guarda los cambios. Como la cancha guarda solo el identificador del tipo y no una copia de sus datos, el cambio se ve de inmediato en todas las canchas de ese tipo (búsqueda, perfil del escenario). En la pantalla `/administracion/tipos-cancha` cada fila del catálogo tiene «Editar», que carga el tipo en el formulario de la derecha para modificarlo.

## Contrato del servicio

### Modificar

`PUT /api/tipos-cancha/{id}` · con sesión · solo `ADMINISTRADOR_SISTEMA` · `application/json`

```json
{ "codigo": "f5", "nombre": "Fútbol 5", "capacidadJugadores": 10 }
```

Las mismas reglas de `SolicitudRegistroTipoCancha` (HU15). Los tres campos se envían siempre: el formulario manda los datos actuales con los que cambiaron (como HU9).

| Campo | Reglas (en `SolicitudModificarTipoCancha`) | Código |
|---|---|---|
| `codigo` | Obligatorio; se recortan los espacios (AG-06); de 2 a 5 caracteres; solo letras y dígitos `^[A-Za-z0-9]+$` (las minúsculas las convierte el dominio, P4 de HU15) | ERR-GEN-01, ERR-GEN-03, ERR-GEN-02 |
| `nombre` | Obligatorio; se recortan los espacios; de 1 a 50 caracteres | ERR-GEN-01, ERR-GEN-03 |
| `capacidadJugadores` | Obligatorio (`Integer`). El rango lo revisa el dominio (política 3) | ERR-GEN-01 |

Respuesta `200`:

```json
{
  "codigo": "EXI-TCA-02",
  "mensaje": "El tipo de cancha se modificó correctamente.",
  "tipoCancha": { "id": "uuid", "codigo": "F5", "nombre": "Fútbol 5", "capacidadJugadores": 10 }
}
```

`tipoCancha` tiene la forma de `RespuestaTipoCancha` (la de la lista): con ella el formulario muestra los datos como quedaron guardados, por ejemplo el código en mayúsculas (AG-04).

| HTTP | Código | Cuándo |
|---|---|---|
| 200 | `EXI-TCA-02` | Se guardó |
| 400 | `ERR-GEN-01` a `ERR-GEN-03` | Datos inválidos, todos a la vez (`ManejadorErrores`, AG-03) |
| 400 | `ERR-GEN-07` | El `id` no es UUID, o el JSON no se puede leer |
| 401 | `ERR-GEN-05` | Sin sesión |
| 403 | `ERR-TCA-01` | El solicitante no es administrador del sistema (ya está en `ManejadorErrores`) |
| 404 | `ERR-TCA-05` | No existe un tipo con ese `id` (**entrada nueva** en `ManejadorErrores`) |
| 422 | `ERR-TCA-06` | Otro tipo ya tiene ese código (después de pasarlo a mayúsculas), también si otra solicitud lo dejó al mismo tiempo |
| 422 | `ERR-TCA-03` | Capacidad menor que 2 o mayor que 22 (`PAR-TCA-01`) |

Notas:

- Como en las demás HU, la validación de los datos (`@Valid`) corre antes que el caso de uso: un usuario sin el rol que envía datos inválidos recibe 400 y no 403.
- El rol se revisa **antes** de buscar el tipo (P2): un usuario sin el rol recibe 403 aunque el `id` no exista, y así no puede averiguar qué identificadores existen.

### Lista

`GET /api/tipos-cancha` ya existe y no cambia. La pantalla la vuelve a pedir después de modificar (CA1).

## Diseño por capas

| Capa | Pieza | Qué hace |
|---|---|---|
| Dominio | `TipoCancha.modificar(String codigo, String nombre, int capacidadJugadores, Solicitante, int capacidadMinima, int capacidadMaxima)` | Política 1 (`validarAdministrador`, ERR-TCA-01) y política 3 (ERR-TCA-03, el mismo método privado que usa `registrar`). Normaliza el código (`normalizarCodigo`) y recorta el nombre como `registrar`. `codigo`, `nombre` y `capacidadJugadores` dejan de ser `final`; el `id` no cambia. Si una política falla, el objeto queda como estaba. Recibe el rango porque el dominio no lee la configuración (igual que `registrar`; clases.md no lo lista: P3) |
| Puerto de entrada | `ModificarTipoCancha` con el record `DatosModificacionTipoCancha(tipoCanchaId, codigo, nombre, capacidadJugadores)` | Contrato del caso de uso. Devuelve el `TipoCancha` modificado |
| Caso de uso | `ModificarTipoCanchaCasoUso` | Orden (P2): política 1 (`validarAdministrador`) → política 5 (`buscarPorId`, ERR-TCA-05) → `tipo.modificar(...)` (1 y 3) → política 6 (`existeCodigoEnOtroTipo`, ERR-TCA-06 con el código en mayúsculas) → `actualizar`. Lee `PAR-TCA-01` de `canchaya.tipo-cancha.capacidad-minima` y `capacidad-maxima`, como el registro. El tipo modificado solo vive en memoria hasta `actualizar`, así que un error en la política 6 no deja nada guardado |
| Puerto de salida | `RepositorioTiposCancha.buscarPorId(UUID)` | Nuevo. `Optional<TipoCancha>` |
| Puerto de salida | `RepositorioTiposCancha.existeCodigoEnOtroTipo(String codigo, UUID tipoCanchaId)` | Nuevo. Política 6: excluye el tipo que se modifica, así que conservar el código propio o escribirlo en minúsculas («f5» → «F5») sí se puede |
| Puerto de salida | `RepositorioTiposCancha.actualizar(TipoCancha)` | Nuevo. Si otra solicitud dejó el mismo código al mismo tiempo, la base lo rechaza (`uq_tipo_cancha_codigo`) y se traduce a ERR-TCA-06. `guardar` no sirve: hace INSERT |
| Persistencia | `RepositorioTiposCanchaJpa`, `TipoCanchaJpa` y `TipoCanchaEntidad` | `buscarPorId` con `findById`; `existsByCodigoAndIdNot`; `actualizar` carga la entidad, cambia los tres campos con un método nuevo de `TipoCanchaEntidad` y hace `saveAndFlush` para traducir la violación aquí. La traducción de `uq_tipo_cancha_codigo` se comparte entre `guardar` (ERR-TCA-02) y `actualizar` (ERR-TCA-06) |
| REST | `PUT /api/tipos-cancha/{id}` en `TipoCanchaController`; `SolicitudModificarTipoCancha` (mismas anotaciones que `SolicitudRegistroTipoCancha`) y `RespuestaModificarTipoCancha(codigo, mensaje, RespuestaTipoCancha tipoCancha)` | `ERR-TCA-05 → 404` en `ManejadorErrores` |
| Transversal | `catalogo-mensajes.properties` | `EXI-TCA-02`, `ERR-TCA-05` y `ERR-TCA-06`. Hoy no están. Los campos y formatos ya están (HU15) |

Sin migraciones: la tabla `tipo_cancha` de la V1 ya tiene la restricción única del código y las de formato y rango, y `cancha.tipo_cancha_id` es una llave foránea (la cancha no copia los datos del tipo). Concurrencia: dos modificaciones que dejan el mismo código al mismo tiempo las resuelve la restricción única (la segunda recibe ERR-TCA-06); dos modificaciones del mismo tipo al mismo tiempo quedan con la última que se guarda, como en HU9. No envía correos.

## Pantalla

- **Prototipo:** «10 Tipos de cancha» en [celular](../../docs/prototipos/celular/10-tipos-de-cancha.png) y [computador](../../docs/prototipos/computador/10-tipos-de-cancha.png). Se agrega el botón «Editar» (con el ícono de lápiz) al final de cada fila. «Eliminar» es de HU17 y la columna «Canchas», de HU14. El prototipo no dibuja la edición: se reutiliza la tarjeta del formulario (P1).
- **Ruta:** `/administracion/tipos-cancha`, que ya existe (HU15), con `sesionGuard` (AG-11). No cambia.
- **Componentes y servicio:** el componente `TiposCancha` que ya existe y `TiposCanchaService.modificar(id, datos)`, que devuelve el `mensaje` (EXI-TCA-02) y el `tipoCancha` guardado. Angular Material: `mat-button` para «Editar» y «Cancelar»; el resto ya está.
- **Edición** (P1): al pulsar «Editar», la tarjeta de la derecha (abajo en el celular) cambia su título a «Editar tipo de cancha», se llena con los datos de la fila (la lista ya los trae, como en HU9: no hace falta otra consulta), el botón dice «Guardar cambios» y aparece «Cancelar», que vuelve a «Nuevo tipo de cancha» con el formulario vacío. En el celular la pantalla se desplaza hasta el formulario y pone el foco en el código. La fila que se edita se resalta.
- **Formulario:** las mismas validaciones de HU15, que solo guían al usuario (AC-03.1): ERR-GEN-01 a 03 en código y nombre, ERR-GEN-01, 02 y ERR-TCA-03 en capacidad, al perder el foco o al intentar guardar (AG-02). En modo edición **no** se consulta `codigo-disponible` al perder el foco (P4).
- **Respuestas del backend:** con 200 se muestra el `mensaje` (EXI-TCA-02) encima del botón (`role="status"`, como HU15), el formulario se queda en modo edición con los datos de `tipoCancha` (AG-04) y se vuelve a cargar la lista (CA1). Con 400 o 422 cada error va a su campo (ERR-TCA-06 en código, ERR-TCA-03 en capacidad, con el mapa código → campo de HU15) o al aviso si no tiene campo; se conserva lo escrito (AG-04). Con 403 (ERR-TCA-01) y 404 (ERR-TCA-05) el mensaje va al aviso tal como llega. Si no llega una `RespuestaError`, ERR-GEN-07 (AG-10).
- **CA en la pantalla:** CA1, CA2, CA3, CA4, CA5 y CA6 con pruebas de Vitest en `tipos-cancha.spec.ts` (`it('CAn: …')`, con `HttpTestingController`).

## Criterios de aceptación → pruebas

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| CA1 | Cambia código (a mayúsculas y recortado), nombre (recortado) y capacidad; conserva el id | `ca1Modificar_cambiaLosDatosYConservaElId` | Dominio |
| CA1 | Se guarda; conservar el código propio o escribirlo en minúsculas sí se puede | `ca1Modificar_guardaLosCambios` y `ca1Modificar_mismoCodigoEnMinusculas_seGuarda` | Caso de uso |
| CA1 | `actualizar` cambia la fila | `ca1Actualizar_cambiaCodigoNombreYCapacidad` | Persistencia |
| CA1 | El cambio se ve en las canchas del tipo: la búsqueda (HU18) muestra el nombre nuevo sin tocar la cancha | `ca1Actualizar_seVeEnLasCanchasDelTipo` | Persistencia |
| CA1 | 200 con `EXI-TCA-02` y el tipo guardado; el id sale de la ruta y llega sin espacios en los extremos | `ca1ModificarTipo_200_EXI_TCA_02` | REST |
| CA1 | Lo mismo por HTTP con la base real; `GET /api/tipos-cancha` muestra el cambio | `ca1ModificarTipo_200_EXI_TCA_02_yListaActualizada` | Punta a punta |
| CA1 | «Editar» llena el formulario; al guardar muestra EXI-TCA-02, deja los datos guardados y vuelve a pedir la lista | `it('CA1: …')` | Pantalla |
| CA2 | Código vacío, de 6 caracteres o con símbolos; nombre de 51; capacidad ausente: 400 con su ERR-GEN y su campo; sin ningún dato, los 3 errores a la vez. No se llama al caso de uso | `ca2ModificarConDatosInvalidos_400_noLleganAlCasoDeUso` y `ca2ModificarConDatosInvalidos_400_conTodosLosErrores` | REST |
| CA3, CA4, CA6 | ERR-TCA-01 → 403, ERR-TCA-05 → 404 y ERR-TCA-03 → 422, con el texto del catálogo; ERR-TCA-06 → 422 con el código | `ca3Ca4Ca6ReglasAlModificar` y `ca5CodigoDeOtroTipo_422_ERR_TCA_06` | REST |
| CA2 | Con datos inválidos no envía nada y muestra los mensajes de cada campo | `it('CA2: …')` | Pantalla |
| CA3 | Jugador y administrador de cancha: ERR-TCA-01 y el tipo no cambia | `ca3SinRolAdministradorSistema_ERR_TCA_01` | Dominio |
| CA3 | No se guarda nada, también si el `id` no existe (403 antes que 404, P2) | `ca3SinRol_noGuarda` y `ca3SinRolEIdInexistente_ERR_TCA_01` | Caso de uso |
| CA3 | 403 `ERR-TCA-01` por HTTP | `ca3SinRol_403_ERR_TCA_01` | Punta a punta |
| CA3 | Muestra el mensaje de ERR-TCA-01 tal como llega | `it('CA3: …')` | Pantalla |
| CA4 | Tipo inexistente: ERR-TCA-05 y nada cambia | `ca4TipoInexistente_ERR_TCA_05` | Caso de uso |
| CA4 | `buscarPorId` de un id que no existe devuelve vacío | `ca4BuscarPorId_noExiste` | Persistencia |
| CA4 | 404 `ERR-TCA-05` por HTTP | `ca4TipoInexistente_404_ERR_TCA_05` | Punta a punta |
| CA4 | Muestra el mensaje de ERR-TCA-05 tal como llega | `it('CA4: …')` | Pantalla |
| CA5 | Código de otro tipo (también en minúsculas): ERR-TCA-06 con el código en mayúsculas, no se guarda | `ca5CodigoDeOtroTipo_ERR_TCA_06` | Caso de uso |
| CA5 | `existeCodigoEnOtroTipo` excluye el propio tipo | `ca5ExisteCodigoEnOtroTipo_excluyeElPropio` | Persistencia |
| CA5 | Dos solicitudes al mismo tiempo: la base rechaza el repetido y se responde ERR-TCA-06 | `ca5Actualizar_codigoRepetido_ERR_TCA_06` | Persistencia |
| CA5 | 422 `ERR-TCA-06` por HTTP | `ca5CodigoDeOtroTipo_422_ERR_TCA_06` | Punta a punta |
| CA5 | Muestra ERR-TCA-06 junto al código | `it('CA5: …')` | Pantalla |
| CA6 | Capacidad 1 y 23: ERR-TCA-03 y el tipo no cambia; 2 y 22 sí se pueden | `ca6CapacidadFueraDeRango_ERR_TCA_03` y `ca6CapacidadEnLosLimites_seModifica` | Dominio |
| CA6 | El rango sale de la configuración | `ca6RangoSaleDeLaConfiguracion` | Caso de uso |
| CA6 | 422 `ERR-TCA-03` por HTTP | `ca6Capacidad23_422_ERR_TCA_03` | Punta a punta |
| CA6 | Al perder el foco o al guardar con 23, muestra ERR-TCA-03 y no envía nada | `it('CA6: …')` | Pantalla |

Las pruebas siguen el estilo del módulo: `ca1Xxx`, con el criterio al principio del nombre. Las punta a punta modifican tipos que ellas mismas crean (no F5, F7 ni F11), para no romper `ca10LosTiposSalenDelCatalogoCargado` (P7 de HU15), y los borran al terminar.

## Decisiones tomadas

**P1 · La edición reutiliza la tarjeta del formulario (aprobada el 10-dic-2026: opción A)**
El prototipo tiene «Editar» en cada fila pero no dibuja el formulario. Al pulsar «Editar», la tarjeta cambia a «Editar tipo de cancha» con «Guardar cambios» y «Cancelar». Así hay un solo formulario con las mismas validaciones, y en el celular queda debajo de la lista como ya está. Se descartaron un diálogo (B: otro componente y, en el celular, ocupa toda la pantalla) y editar en la misma fila (C: incómodo en el celular, donde la tabla ya se desplaza a lo ancho).

**P2 · El rol se revisa antes que la existencia (aprobada el 10-dic-2026: opción A)**
Orden: rol (1) → existe (5) → `modificar` (1 y 3) → código en otro tipo (6). Así, alguien sin el rol recibe siempre 403 y no puede averiguar qué identificadores existen. Si fallan 3 y 6 a la vez, se responde ERR-TCA-03, como en HU15, que revisa 3 antes que 2. Se descartó seguir exactamente el orden 1, 5, 6, 3 del enriquecido (B), que obliga a normalizar el código en el caso de uso antes de llamar al dominio.

**P3 · `modificar` recibe el rango de `PAR-TCA-01` (aprobada el 10-dic-2026: opción A)**
Recibe `capacidadMinima` y `capacidadMaxima`, igual que `registrar` (P3 de HU15), porque el dominio no lee la configuración. **Diferencia reportada:** clases.md lista `modificar(codigo, nombre, capacidadJugadores, solicitante)` y `registrar` sin el rango; se ajusta en el Excel del diagrama de clases. Se descartó un record `RangoCapacidad` (B), que cambia también `registrar`.

**P4 · Al editar no se consulta si el código está libre al perder el foco (aprobada el 10-dic-2026: opción A)**
HU16 no tiene un criterio de validación al perder el foco, y `codigo-disponible` no excluye el tipo que se edita (diría que su propio código está ocupado). ERR-TCA-06 llega al guardar (CA5) y se muestra junto al código. Agregar `?excluirId=` a `codigo-disponible` (B) queda en «Fuera de alcance».

**P5 · CA2 y ERR-GEN-04: se aplica lo decidido en HU15 (aprobada el 10-dic-2026)**
El único campo de `TipoCancha` con rango es `capacidadJugadores`. Su error en el catálogo es ERR-TCA-03, que nombra la política 3 de `modificar` y el parámetro `PAR-TCA-01`, y el CA6 de esta misma HU también lo usa. Por eso ERR-GEN-04 no se usa en HU16, igual que en HU15 (su P2, aprobada el 9-dic-2026). **Contradicción reportada:** hay que corregir el CA2 de HU16 en el Excel del Tallaje y quitar HU15 y HU16 de la columna de HU de ERR-GEN-04 en el Excel del catálogo de mensajes.

## Fuera de alcance

- Revisar al perder el foco si el código está libre al editar (P4, opción B).
- Lo que es de HU14 (proteger la lista con ERR-TCA-01, INF-TCA-01, columna «Canchas») y de HU17 (eliminar y su botón).
- Avisar al administrador de cuántas canchas cambian con la modificación.
- La barra superior y su menú (HU4).
