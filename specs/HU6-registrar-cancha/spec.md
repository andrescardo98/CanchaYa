# HU6 · Registrar una cancha (solo la pantalla)

**Estado:** Implementada (backend, antes de `specs/`) · Implementada (pantalla, 6-dic-2026; aprobada el mismo día) · **HU:** [HU6](../../docs/historias/HU6.md) · **Módulo:** Escenarios y canchas (`co.edu.uco.canchaya.escenarios`) · **Alcance:** solo la pantalla

El backend se implementó antes de que existiera esta carpeta, así que esta especificación cubre **solo la pantalla** y el contrato se copia del código real. Es la primera pantalla del área `escenarios/` y la primera que muestra precios, así que también configura el formato de números en español de Colombia (pendiente `LOCALE_ID` de [projects/web/AGENTS.md](../../projects/web/AGENTS.md)).

## Fuentes

- HU: [HU6](../../docs/historias/HU6.md), CA1 a CA10 y la conversación (id y estado no se ven: la cancha nace DISPONIBLE; el nombre se compara sin distinguir mayúsculas; el tipo se elige de una lista de solo lectura).
- Dominio: [Cancha](../../docs/dominio/cancha.md), responsabilidad `registrar` (políticas 1 a 6), y [TipoCancha](../../docs/dominio/tipocancha.md) (catálogo). Ya implementadas en `Cancha.registrar` y `RegistrarCanchaCasoUso`.
- Mensajes ([mensajes.md](../../docs/especificacion/mensajes.md)): EXI-CAN-01, ERR-CAN-01 a 05, ERR-GEN-01 a 04 y ERR-GEN-07 para fallas inesperadas (AG-10). Todos están en `core/catalogo-mensajes.json`; `campos` trae `nombre`, `tipoCanchaId` y `precioHora`, y `formatos` trae `precioHora`.
- Parámetros: la HU no usa ninguno.
- Aspectos generales: AG-01 a AG-04 (validar al salir del campo, todos los errores a la vez, conservar lo escrito), AG-06 (espacios sobrantes), AG-10, AG-11 (la ruta exige sesión), AG-14 (el id no se muestra), AG-21 (celular y computador).
- Prototipo: [07 Canchas del escenario](../../docs/prototipos/README.md) ([celular](../../docs/prototipos/celular/07-canchas-del-escenario.png), [computador](../../docs/prototipos/computador/07-canchas-del-escenario.png)). Cubre HU6, HU9 y HU10; aquí solo va lo de HU6.
- Frontend: [projects/web/AGENTS.md](../../projects/web/AGENTS.md), `core/` (`MensajesService`, `RespuestaError`, `validadores.ts`), `identidad/registro/` (mismo manejo de errores y de la consulta al salir del campo, CA8 de HU1) y `app.routes.ts`.

## Qué se construye

La pantalla «Canchas» de un escenario del administrador de cancha: arriba el nombre del escenario con su estado; luego la lista de sus canchas (nombre, tipo, precio por hora y estado) y el formulario «Nueva cancha» (nombre, tipo de la lista del catálogo y precio por hora). Al salir de cada campo guía al usuario con ERR-GEN-01 a 03 y ERR-CAN-05, y al salir del nombre pregunta al backend si ya existe (CA8). Al registrar, muestra EXI-CAN-01, limpia el formulario y vuelve a cargar la lista.

## Contrato del servicio

Tomado del código; no cambia. Controlador: `escenarios/infrastructure/rest/CanchaController.java`. Ninguna de estas rutas es pública salvo `/api/tipos-cancha` (`identidad/infrastructure/security/ConfiguracionSeguridad.java`); las demás necesitan el token, que pone `sesionInterceptor`.

### `POST /api/escenarios/{escenarioId}/canchas` · con sesión (CA1 a CA7)

Entrada (`SolicitudRegistroCancha.java`):

```json
{ "nombre": "Cancha 4", "tipoCanchaId": "…uuid…", "precioHora": 80000 }
```

| Campo | Validación del backend | Código |
|---|---|---|
| `nombre` | `@NotBlank`; `@Size(1, 50)`; se recorta (AG-06) | ERR-GEN-01, 03 |
| `tipoCanchaId` | `@NotNull`; debe existir en el catálogo (política 4) | ERR-GEN-01, ERR-CAN-04 |
| `precioHora` | `@NotNull`; `@Digits(integer = 8, fraction = 2)`; mayor que cero en el dominio (política 5) | ERR-GEN-01, 02, ERR-CAN-05 |

Respuesta `201` (`RespuestaRegistroCancha.java`): `{ "codigo": "EXI-CAN-01", "mensaje": "La cancha se registró correctamente.", "id": "…" }`.

### `GET /api/escenarios/{escenarioId}/canchas` · con sesión (lista de CA1)

Respuesta `200`, un arreglo de `RespuestaCancha.java`: `{ "id", "nombre", "tipoCanchaId", "precioHora", "estado": "DISPONIBLE" | "INACTIVA" }`. Solo el propietario (ERR-CAN-01 y ERR-CAN-02, como el registro). Trae el id del tipo, no su nombre: la pantalla lo cruza con la lista de tipos.

### `GET /api/escenarios/{escenarioId}/canchas/nombre-disponible?nombre=…` · con sesión (CA8)

Respuesta `200` (`NombreCanchaDisponible.java`): `{ "disponible": true }` o `{ "disponible": false, "codigo": "ERR-CAN-03", "mensaje": "Ya existe una cancha llamada Cancha 4 en este escenario." }`.

### `GET /api/tipos-cancha` · público (CA10)

Respuesta `200`, arreglo de `RespuestaTipoCancha.java`: `{ "id", "codigo", "nombre", "capacidadJugadores" }`. Solo lectura: no hay servicio para crear ni editar desde aquí.

### `GET /api/escenarios/{id}` · con sesión, solo el propietario (encabezado, HU8)

`EscenarioController.consultar` → `RespuestaEscenario.java`. La pantalla solo usa `nombre` y `estado` (`ACTIVO` | `INACTIVO`). Errores: ERR-ESC-06 (404) y ERR-ESC-07 (403). Ver P2.

### Errores (formato `RespuestaError`, ya en `core/modelos.ts`; códigos HTTP de `transversal/infrastructure/rest/ManejadorErrores.java`)

| HTTP | Código | ¿Trae `campo`? | Cuándo |
|---|---|---|---|
| 400 | ERR-GEN-01 / 02 / 03 | Sí | Datos vacíos, sin formato o fuera de longitud (CA2); uno por campo, todos a la vez |
| 404 | ERR-CAN-01 | No | No existe el escenario (CA3) |
| 403 | ERR-CAN-02 | No | No es el propietario, incluido el encargado de sede (CA4) |
| 422 | ERR-CAN-03 | No | Ya existe una cancha con ese nombre, sin distinguir mayúsculas (CA5) |
| 422 | ERR-CAN-04 | No | El tipo no existe (CA6) |
| 422 | ERR-CAN-05 | No | Precio menor o igual a cero (CA7) |
| 401 | ERR-GEN-05 | No | Sin sesión o vencida (lo atiende `sesionInterceptor`) |
| 500 | ERR-GEN-07 | No | Falla inesperada (AG-10) |

## Diseño por capas

No cambia: el backend ya está (`escenarios/domain/Cancha.java`, `escenarios/application/usecase/RegistrarCanchaCasoUso.java`, `ListarCanchasEscenarioCasoUso.java`, `ConsultarNombreCanchaDisponibleCasoUso.java`, `ListarTiposCanchaCasoUso.java` y `CanchaController.java`), con sus pruebas por CA.

Fuera del código de la aplicación cambia `scripts/exportar_docs.py`, para que `catalogo-mensajes.json` traiga los nombres visibles de los estados (P3).

## Pantalla

- **Prototipo:** «07 Canchas del escenario». Se sigue la tarjeta de la lista y la de «Nueva cancha» (en el celular una debajo de la otra; en el computador lado a lado). No se construyen las piezas de otras HU: las pestañas Datos, Horarios, Encargados y Agenda (HU8, HU7, HU34, HU29), ni los botones «Editar» (HU9) y «Activar/Inactivar» (HU10) de cada fila (P4). El enlace «‹ Mis escenarios» lleva a `/mis-escenarios` (hoy `PaginaPendiente`, P1). El rótulo «HU6 · HU9 · HU10 · CANCHAS DEL ESCENARIO» es del prototipo y no va. Los rótulos, la ayuda «Único dentro del escenario.» y la nota «Solo las canchas disponibles aparecen en la búsqueda.» son textos de la interfaz, no mensajes del catálogo, y van en la plantilla como en las pantallas de identidad.
- **Ruta:** `mis-escenarios/:escenarioId/canchas` en `app.routes.ts`, hija de la ruta padre `mis-escenarios`, que lleva `sesionGuard` (AG-11); se carga con `loadComponent` (P1).
- **Componentes y servicio:**
  - `escenarios/canchas.service.ts`: `listar(escenarioId)`, `registrar(escenarioId, datos)` (recorta el nombre, AG-06, y devuelve el `mensaje`), `nombreDisponible(escenarioId, nombre)` (null si está libre; si no, el `mensaje` de ERR-CAN-03) y `tiposCancha()`.
  - `escenarios/escenarios.service.ts`: `consultar(id)` para el encabezado (P2).
  - `escenarios/canchas-escenario/canchas-escenario.{ts,html,scss,spec.ts}`: el componente de la pantalla. Se borra `escenarios/.gitkeep`. Los mensajes de los campos y los errores del backend usan los ayudantes compartidos de `core/errores-formulario.ts` (`mensajeDeCampo`, `erroresDe` y `mostrarErroresDelBackend`, de HU1 y HU3); la pantalla solo agrega lo propio de HU6: ERR-CAN-05 al salir del precio y la consulta de CA8.
  - Angular Material: `mat-table` para la lista, `mat-form-field` con `matInput` y `mat-select`, y `mat-flat-button`. Las tarjetas son contenedores con el estilo de las pantallas de identidad (`.tarjeta`), no `mat-card`. El «+» del botón y la flecha de «‹ Mis escenarios» son caracteres de texto, no `mat-icon`: la aplicación no carga una fuente de íconos. En el celular la tabla se desplaza a lo ancho, como en el prototipo.
  - Precio con `CurrencyPipe` en pesos sin decimales (`$ 80.000`), con `LOCALE_ID` `es-CO` y `registerLocaleData` en `app.config.ts` (pendiente de `projects/web/AGENTS.md`, que se actualiza).
  - Estado de cada cancha y del escenario como etiqueta (verde si DISPONIBLE o ACTIVO, gris si no), con el texto del catálogo (P3).
- **Formulario** (solo guía, AC-03.1; mensajes de `MensajesService`; se muestran al salir del campo o al intentar enviar, `soloTocados`):

  | Campo | Validación | Mensaje |
  |---|---|---|
  | Nombre (`nombre`), ayuda «Único dentro del escenario.» | Obligatorio, sin solo espacios; 1 a 50 caracteres | ERR-GEN-01, ERR-GEN-03 |
  | Tipo de cancha (`tipoCanchaId`), `mat-select` «Seleccione…» | Obligatorio | ERR-GEN-01 |
  | Precio por hora (COP) (`precioHora`) | Obligatorio; hasta 8 enteros y 2 decimales con punto (`^-?\d{1,8}(\.\d{1,2})?$`); mayor que cero (P5) | ERR-GEN-01, ERR-GEN-02 (`formatos.precioHora`), ERR-CAN-05 |

  El formato admite el signo menos porque `@Digits` también lo admite: «-5» no es un problema de formato sino de la política 5, así que muestra ERR-CAN-05, como respondería el backend. El precio se guarda como texto en el formulario (para revisar el formato tal como se escribió) y se envía como número.

- **Respuestas del backend:**
  - Al abrir: carga a la vez el escenario, la lista de canchas y los tipos, y espera las tres respuestas. Si alguna falla, se muestra un solo `mensaje`, tal como llega, en el aviso, y no se muestran la lista ni el formulario. Manda el error de la lista (ERR-CAN-01 o ERR-CAN-02, los mensajes de la HU); si la lista no falló, el del encabezado (ERR-ESC-06 o ERR-ESC-07); y si no, el de los tipos (P2). Así el mensaje no depende de cuál respuesta llegue primero.
  - Al salir del nombre, solo si pasó ERR-GEN-01 y 03 (CA8): consulta `nombre-disponible`; si no está libre, pone el `mensaje` de ERR-CAN-03 junto al campo. Si la consulta falla no se muestra nada: el backend lo revisa otra vez al registrar (CA5). Igual que el correo en HU1.
  - Al registrar con éxito (CA1): muestra el `mensaje` (EXI-CAN-01) en un aviso de éxito sobre el botón, limpia el formulario (sin marcarlo como tocado) y vuelve a pedir la lista. Si esa nueva consulta falla, su mensaje va al aviso de error. El aviso de éxito se quita al volver a registrar.
  - Con error: ERR-GEN-01 a 03 van junto al campo que trae `campo`; ERR-CAN-03 junto al nombre, ERR-CAN-04 junto al tipo y ERR-CAN-05 junto al precio (tabla `CAMPO_POR_CODIGO`, como P4 de HU1, porque `ReglaNegocioException` responde sin `campo`); ERR-CAN-01, ERR-CAN-02 y cualquier otro, en el aviso de error. Sin `RespuestaError`, ERR-GEN-07. Se conserva lo escrito (AG-04).
  - Mientras espera la respuesta del registro, el botón queda deshabilitado y no se envía dos veces.
- **CA en la pantalla:** ver la tabla siguiente, capa «Pantalla», con `HttpTestingController`.

## Criterios de aceptación → pruebas

Las filas de backend ya existen (pruebas de `Cancha`, `RegistrarCanchaCasoUso` y `CanchaControllerTest` con el CA en el nombre); aquí solo se listan las de la pantalla.

Las pruebas de la pantalla están en `escenarios/canchas-escenario/canchas-escenario.spec.ts`, salvo donde se indica otro archivo.

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| CA1 | Con datos válidos envía `POST` con el nombre recortado, el tipo y el precio como número; muestra EXI-CAN-01, limpia el formulario (sin errores) y vuelve a pedir la lista, que muestra la cancha nueva | `it('CA1: envía los datos, muestra EXI-CAN-01, …')`, `it('CA1: el mensaje de éxito se quita …')` | Pantalla |
| CA1 | La lista muestra nombre, nombre del tipo, precio en pesos (`$ 80.000`) y estado de cada cancha, sin el id; título «N canchas», «1 cancha» o «0 canchas» | `it('CA1: muestra la lista …')` y las dos del título | Pantalla |
| CA1 | El precio se ve en pesos con `es-CO` | `app.config.spec.ts` · `it('CA1 de HU6: …')` | Pantalla |
| CA2 | Con el formulario vacío no envía nada y muestra ERR-GEN-01 en los tres campos a la vez; un 400 con `campo` pone cada mensaje junto a su campo | `it('CA2: con el formulario vacío …')`, `it('CA2: un 400 …')` | Pantalla |
| CA3 | El registro responde 404 ERR-CAN-01 → aviso. Al abrir, el encabezado responde 404 ERR-ESC-06 y la lista 404 ERR-CAN-01 → aviso con ERR-CAN-01, sin lista ni formulario (P2) | `it('CA3: si el escenario no existe muestra ERR-CAN-01 en el aviso')`, `it('CA3 (P2): al abrir …')` | Pantalla |
| CA4 | El registro responde 403 ERR-CAN-02 → aviso. Al abrir, el encabezado responde 403 ERR-ESC-07 y la lista 403 ERR-CAN-02, en cualquier orden → siempre ERR-CAN-02, sin lista ni formulario (P2) | `it('CA4: si no es el propietario muestra ERR-CAN-02 en el aviso')`, `it('CA4 (P2): al abrir …')` (las dos órdenes) | Pantalla |
| CA5 | El registro responde 422 ERR-CAN-03 → mensaje junto al nombre; se conserva lo escrito (AG-04) | `it('CA5: …')` | Pantalla |
| CA6 | El registro responde 422 ERR-CAN-04 → mensaje junto al tipo | `it('CA6: …')` | Pantalla |
| CA7 | Precio `0`, `0.00` o `-5` al salir del campo → ERR-CAN-05 y no envía; el registro responde ERR-CAN-05 → mensaje junto al precio | `it('CA7: un precio menor o igual a cero …')`, `it('CA7: si el backend responde ERR-CAN-05 …')` | Pantalla |
| CA8 | Al salir del nombre válido consulta `nombre-disponible`; si `disponible: false` muestra el `mensaje` junto al campo; si está libre o la consulta falla, nada; con el nombre vacío o de más de 50 caracteres no consulta; ignora una respuesta de un nombre que ya cambió; el mensaje se quita al cambiar el nombre | `describe('CA8: nombre repetido al salir del campo')` (cinco pruebas) | Pantalla |
| CA9 | Al salir de cada campo: nombre con solo espacios → ERR-GEN-01 y de 51 caracteres → ERR-GEN-03; precio vacío → ERR-GEN-01 y `80.5.0`, 9 enteros, 3 decimales, letras o `80.000,00` → ERR-GEN-02; tipo sin elegir → ERR-GEN-01 | `it('CA9: …')` (tres pruebas) | Pantalla |
| CA10 | El selector lista los tipos de `GET /api/tipos-cancha` por su nombre y no ofrece crear ni editar | `it('CA10: …')` | Pantalla |
| — | P2: encabezado con el nombre y el estado del escenario; AG-10: ERR-GEN-07 al abrir y al registrar; un solo envío mientras espera | `it('P2: …')`, `it('AG-10: …')` (dos), `it('no envía dos veces …')` | Pantalla |
| — | P3: nombre visible de cada estado | `core/mensajes.service.spec.ts` · `describe('estado')` | Pantalla |
| — | Servicio: rutas, método, cuerpo y respuestas de `CanchasService` y `EscenariosService` | `canchas.service.spec.ts`, `escenarios.service.spec.ts` | Pantalla |
| — | La ruta es hija de `mis-escenarios`, que exige sesión; el enlace «Mis escenarios» lleva a `/mis-escenarios` (P1) | `app.routes.spec.ts`, `it('el enlace «Mis escenarios» …')` | Pantalla |

## Preguntas abiertas

Ninguna. Las cinco se resolvieron el 6-dic-2026; lo decidido queda aquí para sustentarlo.

**P1 · Cómo se llega a la pantalla.** Ruta `/mis-escenarios/:escenarioId/canchas`, con el mismo id que `GET` y `POST /api/escenarios/{escenarioId}/canchas`. Va como hija de la ruta padre `mis-escenarios`, que lleva `sesionGuard`, como se propuso en HU5: la ruta vacía redirige a `nuevo` (el registro de escenario de HU5, P1 de su especificación) y `:escenarioId/canchas` carga esta pantalla. «‹ Mis escenarios» lleva a `/mis-escenarios`, que por ahora abre el registro de escenario. Desde HU5 se puede llegar con un enlace «Agregar canchas» junto a EXI-ESC-01, porque `RespuestaRegistroEscenario` ya trae el id; ese enlace es de la pantalla de HU5 y no se agrega en esta rama. **Para el Tallaje:** falta la lista «Mis escenarios» del administrador de cancha (lo mismo que ya se anotó en HU2, HU5 y HU8).

**P2 · Encabezado con el nombre y el estado.** Sí, con `GET /api/escenarios/{id}` (HU8), que solo responde al propietario; coincide con CA4, porque el encargado tampoco gestiona canchas. Si el encabezado falla, su `mensaje` va al aviso y no se muestran la lista ni el formulario. **Decidido el 6-dic-2026, al revisar el PR:** cuando el encabezado y la lista fallan los dos (otro administrador abre un escenario que no es suyo, o el escenario no existe), se muestra siempre el error de la lista: ERR-CAN-02 o ERR-CAN-01, que son los mensajes de la HU. Antes se mostraba el de la respuesta que llegara primero, así que a veces salía ERR-ESC-07 («…modificar este escenario»). ERR-ESC-06 y ERR-ESC-07 solo se ven si la lista no falló.

**P3 · Texto de los estados.** `exportar_docs.py` agrega la sección `"estados": {k.removeprefix("estado."): v …}`, con el mismo patrón que `campos` y `formatos`, y `MensajesService.estado(valor)` la entrega (AG-07: sin textos sueltos en el código). Las claves no chocan: el escenario usa ACTIVO e INACTIVO, y la cancha DISPONIBLE e INACTIVA. **Cuidado al integrar:** si la rama de HU5 también cambia `exportar_docs.py` y el JSON (P5 de HU5), se integra primero una y en la otra se vuelve a ejecutar el script.

**P4 · Botones «Editar» y «Activar/Inactivar».** No van: son de HU9 (`PUT /api/canchas/{id}`) y HU10 (`PATCH /api/canchas/{id}/estado`), y unos botones que no hacen nada parecerían funciones que no existen. La columna de estado sí va: la HU solo oculta el estado en el formulario (se registra DISPONIBLE), y el prototipo 07 lo muestra en la lista.

**P5 · ERR-CAN-05 y no ERR-GEN-04 en el precio.** `precioHora` tiene mínimo 0,01 y ningún máximo, y ERR-GEN-04 («entre {minimo} y {maximo}») no tiene una variante sin máximo: usarlo obligaría a inventar un valor. Al salir del campo, un precio menor o igual a cero muestra ERR-CAN-05 (política 5, CA7). El resto de CA9 queda así: vacío → ERR-GEN-01; más de 8 cifras enteras o más de 2 decimales → ERR-GEN-02 con `formatos.precioHora`, igual que `@Digits(integer = 8, fraction = 2)`. **Para el Excel:** CA9 cita ERR-GEN-04, pero en HU6 ningún campo tiene un rango con mínimo y máximo.

**Notas.** CA8: `nombre-disponible` solo se llama si el nombre pasó antes las validaciones de la pantalla (ERR-GEN-01 y 03); a diferencia del correo de HU3, aquí la HU sí pide la revisión al salir del campo. CA10: `GET /api/tipos-cancha` llena el `mat-select`, sin opciones para crear ni editar tipos.

## Fuera de alcance

- Pestañas Datos, Horarios, Encargados y Agenda, y los botones Editar y Activar/Inactivar de cada fila (HU7, HU8, HU9, HU10, HU29, HU34).
- La pantalla «Mis escenarios» y su servicio (P1).
- Un mensaje para la lista vacía: el catálogo no tiene uno; con cero canchas el título dice «0 canchas».
