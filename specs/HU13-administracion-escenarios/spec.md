# HU13 · Administración de escenarios (solo la pantalla)

**Estado:** Implementada (backend, antes de `specs/`; arreglo de concurrencia en [HU13-activar-inactivar-escenario](../HU13-activar-inactivar-escenario/spec.md)) · Implementada (pantalla, 6-dic-2026), salvo INF-ESC-04 (P10) · **HU:** [HU13](../../docs/historias/HU13.md) · **Módulo:** Escenarios y canchas (`co.edu.uco.canchaya.escenarios`) · **Alcance:** solo la pantalla

El backend se implementó antes de que existiera esta carpeta (pull request #13), así que esta especificación cubre **solo la pantalla** y el contrato se copia del código real. La otra especificación de HU13 solo cubre el arreglo de concurrencia y no repite el contrato; por eso esta va en una carpeta aparte, como [HU1-formato-celular](../HU1-formato-celular/spec.md). Reutiliza lo que dejaron HU1, HU2 y HU5: `MensajesService`, `RespuestaError`, `sesionGuard`, el interceptor que agrega el token, `EscenariosService` y los avisos de éxito y de error de `registro-escenario`.

## Fuentes

- HU: [HU13](../../docs/historias/HU13.md), CA1 a CA8 y la conversación (la lista muestra nombre, ciudad, administrador propietario y estado, y se filtra por estado; solo el rol ADMINISTRADOR_SISTEMA entra, y se valida en el servidor).
- Dominio: [Escenario](../../docs/dominio/escenario.md), responsabilidad `cambiarEstado` (políticas 6, 8, 9, 10, 14 y 15). Ya implementadas en `Escenario.cambiarEstado`, `CambiarEstadoEscenarioCasoUso` y `ListarEscenariosAdministracionCasoUso`.
- Mensajes ([mensajes.md](../../docs/especificacion/mensajes.md)): EXI-ESC-03, ERR-ESC-06, 08, 09 y 14, ERR-GEN-06 (la lista sin permiso) y ERR-GEN-07 (AG-10). Todos están en `core/catalogo-mensajes.json`. Falta INF-ESC-04, para la lista vacía (P7): se agrega en el Excel. COR-ESC-01 es el correo y no se ve en la pantalla (CA8).
- Parámetros ([parametros.md](../../docs/especificacion/parametros.md)): PAR-GEN-02 es del correo; la pantalla no lee ninguno.
- Aspectos generales: AG-07 (textos del catálogo), AG-08 (qué acciones piden confirmación), AG-09 (una lista vacía no se muestra en blanco), AG-10 (falla inesperada), AG-11 (exige sesión), AG-12 (ocultar en la interfaz no reemplaza la validación del servidor), AG-14 (el id y las fechas de registro no se muestran), AG-15 (del propietario solo el nombre), AG-21 (celular y computador).
- Decisiones: D08 (no se inactiva con reservas futuras), D15 (el correo no bloquea el cambio), D39.
- Prototipo: [09 Administración de escenarios](../../docs/prototipos/README.md) ([celular](../../docs/prototipos/celular/09-administracion-de-escenarios.png), [computador](../../docs/prototipos/computador/09-administracion-de-escenarios.png)).
- Frontend: [projects/web/AGENTS.md](../../projects/web/AGENTS.md), `core/`, `escenarios/` y [HU5-registrar-escenario](../HU5-registrar-escenario/spec.md). De la rama `feat/HU6-pantalla-registro-cancha` (todavía sin unir) se trae el commit `dcf1c90`: la sección `estados` del catálogo y `MensajesService.estado()` (P9).

## Qué se construye

La pantalla «Escenarios» del administrador del sistema: una tabla con el nombre, la ciudad, el propietario y el estado de cada escenario, con tres filtros («Todos», «Inactivos», «Activos») que piden la lista al backend (CA1). Cada fila tiene un botón: «Activar» si el escenario está INACTIVO e «Inactivar» si está ACTIVO. Al pulsarlo se envía el nuevo estado. Con éxito se muestra EXI-ESC-03 y la fila toma el nuevo estado, o sale de la tabla si ya no coincide con el filtro (CA1, CA2, CA3). Con error se muestra el `mensaje` que responde el backend (CA4 a CA7). Una lista vacía muestra INF-ESC-04 (AG-09). El backend no cambia; el frontend recibe la sección `estados` del catálogo.

## Contrato del servicio

Tomado del código; no cambia. Las dos rutas están en `escenarios/infrastructure/rest/EscenarioController.java` y ninguna está en las rutas públicas de `identidad/infrastructure/security/ConfiguracionSeguridad.java`: exigen token (AG-11). El rol no lo revisa la seguridad sino cada caso de uso.

### `GET /api/escenarios?estado=ACTIVO|INACTIVO` · exige sesión · CA1

`estado` es opcional: sin él trae todos. La lista viene **ordenada por nombre** (`EscenarioJpa.findAllByOrderByNombreAsc` y `findByEstadoOrderByNombreAsc`). Responde `200` con una lista de `escenarios/infrastructure/rest/RespuestaEscenarioAdministracion.java`:

```json
[
  { "id": "…", "nombre": "Canchas El Porvenir", "ciudad": "Rionegro", "propietario": "Carolina Ospina", "estado": "INACTIVO" }
]
```

El `id` es para cambiar el estado; no se muestra (AG-14). Del propietario solo llega el nombre (AG-15).

| HTTP | Código | Cuándo | Origen |
|---|---|---|---|
| 403 | ERR-GEN-06 | El usuario no es administrador del sistema. Es otro código que el del cambio de estado (ERR-ESC-08, CA5) | `ListarEscenariosAdministracionCasoUso` |
| 400 | ERR-GEN-07 | `estado` con un valor distinto de ACTIVO o INACTIVO | `ManejadorErrores` |
| 401 | ERR-GEN-05 | Sin sesión o con la sesión vencida; lo atiende el interceptor de HU2 | `RespuestaSinSesion` |

### `PATCH /api/escenarios/{id}/estado` · exige sesión · CA2 a CA8

Entrada (`escenarios/infrastructure/rest/SolicitudCambioEstado.java`): `{ "estado": "ACTIVO" }` o `{ "estado": "INACTIVO" }`, con `@NotNull` (ERR-GEN-01).

Respuesta `200` (`escenarios/infrastructure/rest/RespuestaCambioEstado.java`), con el nuevo estado para actualizar la fila:

```json
{ "codigo": "EXI-ESC-03", "mensaje": "El escenario Canchas El Porvenir quedó en estado Activo.", "id": "…", "estado": "ACTIVO" }
```

Errores, con el formato `RespuestaError` (ya en `core/modelos.ts`), sin `campo`. Códigos HTTP de `transversal/infrastructure/rest/ManejadorErrores.java` (los que no están en su tabla responden 422):

| HTTP | Código | Cuándo | Política |
|---|---|---|---|
| 404 | ERR-ESC-06 | El escenario no existe (CA4) | 6 |
| 403 | ERR-ESC-08 | El usuario no es administrador del sistema (CA5) | 8 |
| 422 | ERR-ESC-09 | El escenario ya está en ese estado (CA6), por ejemplo si otro administrador lo cambió antes | 9 |
| 422 | ERR-ESC-14 | Inactivar con reservas confirmadas futuras en sus canchas (CA7) | 14 |
| 401 | ERR-GEN-05 | Sin sesión o vencida; lo atiende el interceptor de HU2 | — |
| 400 / 500 | ERR-GEN-07 | Petición ilegible o falla inesperada (AG-10) | — |

El correo COR-ESC-01 sale después de guardar y, si falla, el cambio no se revierte (CA8, D15): la pantalla recibe el `200` igual.

## Diseño por capas

El código del backend no cambia ([`EscenarioController`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/EscenarioController.java), [`ListarEscenariosAdministracionCasoUso`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/application/usecase/ListarEscenariosAdministracionCasoUso.java), [`CambiarEstadoEscenarioCasoUso`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/application/usecase/CambiarEstadoEscenarioCasoUso.java), [`Escenario`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/domain/Escenario.java)), con sus pruebas en `EscenarioCambiarEstadoTest`, `CambiarEstadoEscenarioCasoUsoTest`, `ListarEscenariosAdministracionCasoUsoTest`, `CambioEstadoEscenarioPersistenciaTest`, `EstadoEscenarioControllerTest` y `CambioEstadoEscenarioPuntaAPuntaTest`.

Catálogo (P9): se trae, con las mismas líneas, el cambio de `dcf1c90` (rama de HU6). `scripts/exportar_docs.py` pasa los `estado.*` de `catalogo-mensajes.properties` a una sección `estados` de `catalogo-mensajes.json`, y `MensajesService.estado(valor)` los entrega (ACTIVO → «Activo»). Son los mismos textos que usa el backend en EXI-ESC-03 (`TextoCatalogo("estado." + …)`). El JSON se regenera con el script (incluye INF-ESC-04 si ya está en el Excel, P7) y en el diff se revisa que solo cambie lo esperado.

## Pantalla

- **Prototipo:** se siguen el de celular y el de computador, con lo que devuelve el backend (P1). Título «Escenarios», texto de apoyo «Revise los escenarios registrados y actívelos para que aparezcan en la búsqueda.», los filtros «Todos», «Inactivos» y «Activos» (al abrir queda «Todos») y una tabla con las columnas «Escenario», «Ciudad», «Propietario», «Estado» y la del botón.
  - El estado va como una etiqueta: «Activo» con los colores del tema principal (`--mat-sys-primary-container`) e «Inactivo» con el ámbar del prototipo. El tema no tenía un color de advertencia (el terciario es azul), así que se agregan en `src/styles.scss` dos variables del tema, `--canchaya-advertencia` y `--canchaya-on-advertencia`, que otras pantallas pueden reutilizar; la pantalla no lleva colores fijos (decidido el 6-dic-2026). El botón «Activar» es relleno (el primario) e «Inactivar» es con borde.
  - En celular la tabla se desplaza hacia los lados dentro de un contenedor con `overflow-x: auto`, no la página, como en el prototipo (P5); en computador cabe completa.
  - Se agrega lo que el prototipo no muestra: el aviso de éxito y el de error encima de la tabla (P4) y el mensaje de lista vacía (P7).
  - No se construye: «Registrado», «1 canchas · 0 horarios», «· pendiente de activación» y el número de «Inactivos (1)», porque el backend no los devuelve (P1); el enlace «Ver» (P2); la etiqueta «HU13 · ADMINISTRACIÓN DE ESCENARIOS», el pie de página y la barra superior con «Escenarios», «Tipos de cancha», el modo oscuro y el menú (HU4), como en HU1, HU2 y HU5.
- **Ruta:** `/administracion/escenarios` en `app.routes.ts`, con `loadComponent`, y `/administracion` redirige ahí, como `/mis-escenarios` en HU5 (P6). `sesionGuard` (AG-11) queda en la ruta padre, y sigue pasando `app.routes.spec.ts` (CA5 de HU2). La página de inicio del administrador del sistema (`PAGINA_INICIO`) sigue siendo `/administracion`. `PaginaPendiente` se queda solo para `/canchas` y se corrige su comentario.

  ```ts
  { path: 'administracion', canActivate: [sesionGuard], children: [
      { path: '', redirectTo: 'escenarios', pathMatch: 'full' },
      { path: 'escenarios', loadComponent: () => import('./escenarios/administracion-escenarios/administracion-escenarios').then((m) => m.AdministracionEscenarios) },
  ]},
  ```
- **Componentes y servicios:**
  - `escenarios/administracion-escenarios/administracion-escenarios.ts` (+ `.html`, `.scss`, `.spec.ts`): componente standalone. La lista y el filtro elegido van en signals. Angular Material: `MatChipListbox` con `MatChipOption` para los filtros (selección única, no se puede quedar sin ninguno), `MatTable` para la tabla y `MatButton` (`matButton="filled"` y `matButton="outlined"`) para las acciones.
  - `escenarios/escenarios.service.ts` (ya existe): se agregan `listarAdministracion(estado?)`, que llama a `GET {apiUrl}/escenarios` con `?estado=` solo si hay filtro, y `cambiarEstado(id, estado)`, que llama a `PATCH {apiUrl}/escenarios/{id}/estado` y devuelve la respuesta (`mensaje` y `estado`). Las interfaces `EscenarioAdministracion` y `EstadoEscenario` (`'ACTIVO' | 'INACTIVO'`) van en el mismo archivo, como `DatosRegistroEscenario`. La rama de HU6 también agrega un método a este archivo (`consultar`): al unir la segunda de las dos ramas puede haber un conflicto sencillo de resolver (se conservan los dos métodos).
  - `core/mensajes.service.ts`: `estado(valor)` (P9). El nombre del estado de cada fila sale de ahí, no de una constante del frontend.
- **Comportamiento:**
  - Al abrir y al cambiar de filtro se pide la lista (CA1). Mientras llega, los filtros siguen activos y la tabla conserva la lista anterior; si llega otra respuesta después de un cambio de filtro, solo cuenta la del último filtro pedido (`switchMap`).
  - Qué botón tiene cada fila sale del `estado` que respondió el backend: con INACTIVO envía ACTIVO, y con ACTIVO envía INACTIVO. La pantalla no revisa nada más (RT-01): si hay reservas futuras, lo dice el backend (CA7).
  - Sin confirmación antes de inactivar (P3, AG-08).
  - Mientras espera la respuesta del cambio, el botón de esa fila queda deshabilitado para no enviarlo dos veces. Las demás filas siguen activas.
  - La lista vacía no se debe mostrar en blanco: en lugar de la tabla va INF-ESC-04 con `mensajes.texto('INF-ESC-04', …)` (P7, AG-09), también cuando la última fila sale de la tabla por P4. **Hoy queda el respaldo de P7:** la tabla sin filas, porque INF-ESC-04 todavía no está en el Excel (P10). Cuando esté, se regenera el catálogo y se cambia la plantilla y la prueba `AG-09`.
- **Respuestas del backend:**
  - Lista `200`: se muestran las filas en el orden en que llegan (por nombre).
  - Lista `403` ERR-GEN-06 y cualquier otro error con `RespuestaError`: el `mensaje` en el aviso de error, sin tabla y sin INF-ESC-04, porque no es una lista vacía sino una que no se pudo traer (P8). Sin `RespuestaError` (sin conexión o 500): `mensajes.texto('ERR-GEN-07')` (AG-10). El 401 lo atiende el interceptor de HU2.
  - Cambio `200`: el `mensaje` (EXI-ESC-03, que ya nombra el escenario y su estado) va en el aviso de éxito (CA2, CA3, P4). Sin volver a pedir la lista: con «Todos», la fila toma el `estado` de la respuesta (cambia la etiqueta y el botón); con «Inactivos» o «Activos», si el `estado` de la respuesta ya no es el del filtro, la fila sale de la tabla, para que la tabla no contradiga el filtro (CA1).
  - Cambio con error (ERR-ESC-06, 08, 09, 14 u otro con `RespuestaError`): el `mensaje` tal como llega en el mismo aviso, como error, y la fila no cambia (CA4 a CA7). Sin `RespuestaError`: ERR-GEN-07 (AG-10).
  - Cada acción (cambiar de filtro o de estado) borra el aviso anterior. Los avisos usan el patrón de HU5: `<p class="exito" role="alert">` y `<p class="aviso" role="alert">`.
- **CA en la pantalla:** filas «Pantalla» de la tabla siguiente, con `HttpTestingController` en lugar del backend.

## Criterios de aceptación → pruebas

Las filas Dominio, Caso de uso, Persistencia, REST y Punta a punta ya existen; las de Pantalla son nuevas.

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| CA1 | Filtra por estado, ordena por nombre y trae ciudad y propietario; sin filtro trae todos | `ListarEscenariosAdministracionCasoUsoTest.ca1FiltraPorEstadoYMuestraCiudadYPropietario`, `ca1SinFiltroTraeTodos`, `CambioEstadoEscenarioPersistenciaTest.ca1ListaPorEstadoOrdenadoPorNombre`, `EstadoEscenarioControllerTest.ca1ListaLosInactivosConCiudadYPropietario`, `ca1SinFiltroPideTodos`, `CambioEstadoEscenarioPuntaAPuntaTest.ca1ElAdministradorFiltraLosInactivos` | Caso de uso, Persistencia, REST, Punta a punta |
| CA1 | `listarAdministracion()` hace `GET /escenarios` sin `estado`, y con filtro agrega `?estado=INACTIVO` | `escenarios.service.spec.ts` · `it('CA1: …')` | Pantalla |
| CA1 | Al abrir pide todos y muestra nombre, ciudad, propietario y el nombre del estado; al elegir «Inactivos» pide `?estado=INACTIVO` y muestra solo lo que llega | `administracion-escenarios.spec.ts` · `it('CA1: …')` | Pantalla |
| CA1 | `estado('ACTIVO')` e `estado('INACTIVO')` devuelven «Activo» e «Inactivo» del catálogo | `mensajes.service.spec.ts` · `describe('estado')` (traída de `dcf1c90`) | Pantalla |
| CA1 | Con el filtro «Inactivos», activar un escenario lo quita de la tabla; con «Todos» se queda con su nuevo estado | `administracion-escenarios.spec.ts` · `it('CA1: la fila sale de la tabla si ya no coincide con el filtro')` | Pantalla |
| AG-09 | Hoy, respaldo de P7: una lista vacía muestra la tabla sin filas y sin aviso. Cuando exista INF-ESC-04, la prueba pasa a revisar ese mensaje (P10) | `administracion-escenarios.spec.ts` · `it('AG-09 (respaldo de P7 mientras no exista INF-ESC-04): …')` | Pantalla |
| CA2 | Activa, guarda y responde EXI-ESC-03 con el nuevo estado | `EscenarioCambiarEstadoTest.ca2…`, `CambiarEstadoEscenarioCasoUsoTest.ca2ActivaGuardaYDespuesAvisaAlPropietario`, `EstadoEscenarioControllerTest.ca2Ca3RespondeExiEsc03ConElNuevoEstado`, `CambioEstadoEscenarioPuntaAPuntaTest.ca2YCa8ActivaYAvisaAlPropietario` | Dominio, Caso de uso, REST, Punta a punta |
| CA2, CA3 | `cambiarEstado(id, estado)` hace `PATCH /escenarios/{id}/estado` con `{ estado }` | `escenarios.service.spec.ts` · `it('CA2, CA3: …')` | Pantalla |
| CA2 | «Activar» en una fila INACTIVO envía ACTIVO; con `200` la fila queda «Activo» con «Inactivar» y se muestra EXI-ESC-03 | `administracion-escenarios.spec.ts` · `it('CA2: …')` | Pantalla |
| CA3 | Inactiva sin reservas futuras | `EscenarioCambiarEstadoTest.ca3…`, `CambioEstadoEscenarioPuntaAPuntaTest.ca3InactivaUnEscenarioSinReservasFuturas` | Dominio, Punta a punta |
| CA3 | «Inactivar» en una fila ACTIVO envía INACTIVO; con `200` la fila queda «Inactivo» con «Activar» y se muestra EXI-ESC-03 | `administracion-escenarios.spec.ts` · `it('CA3: …')` | Pantalla |
| CA4, CA5, CA7 | Cada regla incumplida responde su mensaje con su código HTTP | `EstadoEscenarioControllerTest.ca4Ca5Ca7LasReglasIncumplidasRespondenSuMensaje` y las pruebas `ca4`, `ca5`, `ca7` de dominio, caso de uso y punta a punta | Dominio, Caso de uso, REST, Punta a punta |
| CA4, CA5, CA6, CA7 | Un error del cambio (404 ERR-ESC-06, 403 ERR-ESC-08, 422 ERR-ESC-09, 422 ERR-ESC-14) muestra su `mensaje` tal como llega y la fila no cambia | `administracion-escenarios.spec.ts` · `it.each('%s: con %s (%i) muestra el mensaje tal como llega y la fila no cambia')` (un caso por código: CA4, CA5, CA6 y CA7) | Pantalla |
| CA5 | Un usuario sin el rol recibe ERR-GEN-06 al pedir la lista (y ERR-ESC-08 al cambiar el estado) | `CambioEstadoEscenarioPuntaAPuntaTest.ca5ElPropietarioNoPuedeActivarSuEscenarioNiVerLaLista` | Punta a punta |
| CA5 | La pantalla muestra ERR-GEN-06 de la lista en el aviso, sin tabla ni INF-ESC-04 (P8) | `administracion-escenarios.spec.ts` · `it('CA5: …')` | Pantalla |
| CA6 | El estado enviado es igual al actual: ERR-ESC-09 | `EscenarioCambiarEstadoTest.ca6ElEstadoEnviadoEsIgualAlActual`, `CambiarEstadoEscenarioCasoUsoTest.ca6…`, `CambioEstadoEscenarioPuntaAPuntaTest.ca6ElEscenarioYaEstaActivo` | Dominio, Caso de uso, Punta a punta |
| CA8 | El correo sale después de guardar y, si falla, no revierte | `CambiarEstadoEscenarioCasoUsoTest.ca8…`, `CambioEstadoEscenarioPuntaAPuntaTest.ca8SiElCorreoFallaElCambioDeEstadoSeMantiene` | Caso de uso, Punta a punta. No se ve en la pantalla |
| CA7 | Un error del cambio llega a quien llamó al servicio | `escenarios.service.spec.ts` · `it('CA7: deja pasar el error del backend…')` | Pantalla |
| CA1 | Pulsar el filtro elegido no lo deja sin filtro; si se cambia de filtro antes de que llegue la lista, solo cuenta la del último (`switchMap`) | `administracion-escenarios.spec.ts` · `it('CA1: pulsar el filtro que ya está elegido…')`, `it('CA1: si se cambia de filtro antes de que llegue la lista…')` | Pantalla |
| — | El botón de la fila queda deshabilitado mientras espera la respuesta; los de las demás filas siguen activos | `administracion-escenarios.spec.ts` · `it('deshabilita el botón de la fila mientras espera…')` | Pantalla |
| — | Cada acción borra el aviso anterior | `administracion-escenarios.spec.ts` · `it('cada acción borra el aviso anterior…')` | Pantalla |
| AG-10 | Sin `RespuestaError` (status 0 o 500), en la lista o en el cambio, muestra ERR-GEN-07 | `administracion-escenarios.spec.ts` · `it('AG-10: …')` | Pantalla |
| AG-11 | `/administracion` exige sesión y redirige a `/administracion/escenarios`, que carga la pantalla | `app.routes.spec.ts` · `it('CA5: /mis-escenarios y /administracion exigen sesión')` (de HU2, sin cambios) y `it('HU13 (P6): /administracion lleva a /administracion/escenarios…')` | Pantalla |

## Preguntas abiertas

- **P10 · Texto de INF-ESC-04 (no bloquea: se puede implementar todo lo demás).** El mensaje lo agregas tú en el Excel del catálogo (hoja «Mensajes»). Con el filtro «Todos» no hay `{estado}` que poner, así que propongo un texto sin parámetro: «No hay escenarios para mostrar con este filtro.» (Información · Usuario · Escenario · HU13 · Release 1). Si prefieres «No hay escenarios en estado {estado}.», con «Todos» haría falta un segundo mensaje. Cuando esté en el Excel, corro `scripts/exportar_docs.py` y reviso que en el diff solo cambie lo esperado. Si no puede ser ahora, la T3 queda con la opción A de respaldo (tabla sin filas) y se reporta.

## Decisiones tomadas (6-dic-2026)

- **P1 · Datos extra del prototipo → A.** Se muestra solo lo que pide la HU y devuelve `RespuestaEscenarioAdministracion`: nombre, ciudad, propietario y estado. La fecha «Registrado» no está en el modelo y AG-14 no deja mostrar fechas de registro. «n canchas · n horarios» y «pendiente de activación» exigirían cambiar el backend sin que un CA lo pida. Además, con el modelo actual no se distingue un escenario recién registrado de uno inactivado: los dos están INACTIVO.
- **P2 · Enlace «Ver» → A.** No se pone hasta que exista la pantalla del perfil (`/escenarios/:id`, HU19). Un enlace que no lleva a nada es peor que no tenerlo.
- **P3 · Confirmación antes de inactivar → A.** Sin confirmación. AG-08 solo la pide para eliminar, cancelar una reserva y marcar una inasistencia; inactivar se deshace activando de nuevo, y no existe un `CNF-ESC-*`.
- **P4 · Resultado del cambio → aviso arriba; la fila no se queda si contradice el filtro.** EXI-ESC-03 y los errores van en el aviso encima de la tabla. Sin volver a pedir la lista, la fila toma el `estado` de `RespuestaCambioEstado`, y sale de la tabla si ya no coincide con el filtro (CA1: con «Inactivos» se listan los inactivos). Con un error, la fila no cambia.
- **P5 · Tabla en el celular → A.** La tabla del prototipo, que se desplaza hacia los lados dentro de un contenedor con `overflow-x: auto`, no la página (AG-21).
- **P6 · Ruta → A, con el patrón de `mis-escenarios`.** `sesionGuard` en la ruta padre `administracion` y, como hijas, `''` → `escenarios` y `escenarios`. Así sigue pasando la prueba de CA5 de HU2. HU14 a HU17 (tipos de cancha) son del Release 2: la ruta deja el espacio, sin prisa.
- **P7 · Lista vacía → INF-ESC-04 en el catálogo.** La tabla en blanco incumple AG-09. Se agrega INF-ESC-04 en el Excel y se vuelve a exportar (texto en P10). Conviene resolverlo junto con «Sin horario» de HU7, que tiene el mismo problema. Si el Excel no se puede editar ahora, el respaldo es la tabla sin filas y se reporta.
- **P8 · Pantalla según el rol → así, con dos códigos.** El guard solo revisa la sesión (AG-12), como en HU2 y HU5. Al abrir la pantalla, `ListarEscenariosAdministracionCasoUso` responde ERR-GEN-06; al cambiar el estado, ERR-ESC-08, que es el que pide CA5.
- **P9 · Nombre visible de los estados → del catálogo, trayendo el cambio de HU6.** No se escribe una constante como `NOMBRE_ROL`: `estado.ACTIVO` y `estado.INACTIVO` ya están en `catalogo-mensajes.properties` y el backend los usa en EXI-ESC-03 (regla 6, AG-07). HU6 todavía tiene tres tareas pendientes, así que se toma el camino b: se trae a esta rama el cambio de `dcf1c90` (script, `MensajesService.estado()` y su prueba) con las mismas líneas. `catalogo-mensajes.json` y `mensajes.service.spec.ts` ya cambiaron en `main` después de que nació la rama de HU6, así que no se copian completos: se aplican las mismas líneas y el JSON se regenera con el script.

**Para reportar en el Excel (no bloquea):**
- Prototipo «09 Administración de escenarios»: muestra la fecha «Registrado» (AG-14 no la deja mostrar y no está en el modelo), «n canchas · n horarios», «Inactivo · pendiente de activación» y el número en «Inactivos (1)», que la HU no pide (P1).
- Catálogo de mensajes: ERR-GEN-06 solo cita a HU29 en «HU»; falta HU13 (P8).
- Catálogo de mensajes: falta INF-ESC-04 para la lista vacía de HU13 (P7, P10), y el de «Sin horario» de HU7.

## Fuera de alcance

- El enlace «Ver» al perfil del escenario (P2), hasta que exista la pantalla de HU19.
- Fecha de registro, conteo de canchas y horarios, «pendiente de activación» y el número de inactivos en el filtro (P1).
- La barra superior con «Escenarios» y «Tipos de cancha», el modo oscuro y el menú del usuario (HU4).
- La pantalla de tipos de cancha (HU14).
- Cualquier cambio en el backend.
