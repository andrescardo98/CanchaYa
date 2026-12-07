# HU7 · Definir un horario de atención (solo la pantalla)

**Estado:** Implementada (backend, antes de `specs/`) · Implementada (pantalla, 6-dic-2026; aprobada el mismo día) · **HU:** [HU7](../../docs/historias/HU7.md) · **Módulo:** Escenarios y canchas (`co.edu.uco.canchaya.escenarios`) · **Alcance:** solo la pantalla

El backend se implementó antes de que existiera esta carpeta (#15), así que esta especificación cubre **solo la pantalla** y el contrato se copia del código real. Reutiliza `MensajesService`, `RespuestaError`, `core/errores-formulario.ts` (`mensajeDeCampo`, `mostrarErroresDelBackend`), `core/validadores.ts` (`soloTocados`), `sesionGuard`, el interceptor del token y el estilo de tarjetas de HU5.

Depende de la pantalla de HU6 ([HU6-registrar-cancha](../HU6-registrar-cancha/spec.md), aprobada en su rama y todavía sin unir): reutiliza su ruta padre, su encabezado (`EscenariosService.consultar`) y la sección `estados` del catálogo. Por eso **se implementa después de unir HU6**, con esta rama actualizada sobre `main` (P2).

## Fuentes

- HU: [HU7](../../docs/historias/HU7.md), CA1 a CA8 y la conversación (el horario es del escenario y rige para todas sus canchas; varios horarios por día si no se cruzan; horas en punto, RN-18; las franjas no se guardan).
- Dominio: [HorarioRecurrente](../../docs/dominio/horariorecurrente.md), responsabilidad `definir` (políticas 1 a 5 y 13). Ya implementadas en `HorarioRecurrente.definir` y `DefinirHorarioCasoUso`.
- Mensajes ([mensajes.md](../../docs/especificacion/mensajes.md)): EXI-HOR-01, ERR-HOR-01 a 04 y 13, ERR-GEN-01 a 04 y ERR-GEN-07 para fallas inesperadas (AG-10). Todos están en `core/catalogo-mensajes.json`; `campos` trae `diaSemana`, `horaInicio` y `horaFin`. Con el encabezado de HU6 también se ven ERR-ESC-06 y ERR-ESC-07. Faltan:
  - Los nombres de los días: `dia.LUNES`… están en `catalogo-mensajes.properties` pero **no** en el JSON (P4).
  - INF-HOR-02, para el día sin horarios (P6, AG-09). Se agregó al Excel (P6b).
- Parámetros: PAR-HOR-01 (franja de una hora) y PAR-HOR-02 (horas en punto), los dos «No (regla fija)» y **Definidos**. La pantalla no lee ninguno: las listas de horas se arman con un ciclo de horas en punto, porque la granularidad es fija (P3).
- Aspectos generales: AG-01 a AG-04 (validar al salir del campo y al guardar; con éxito se limpia el formulario), AG-07 (ningún texto suelto), AG-09 (una lista vacía no se muestra en blanco), AG-10, AG-11 (exige sesión), AG-12 (la propiedad la revisa el servidor), AG-14 (el id no se muestra), AG-21 (celular y computador).
- Decisiones: D10 (franjas de una hora), D18 (horas en punto), D27 (las horas son de reloj local en `America/Bogota`, sin fecha, así que no hay conversión), D39.
- Prototipo: [08 Horarios de atención](../../docs/prototipos/README.md) ([celular](../../docs/prototipos/celular/08-horarios-de-atencion.png), [computador](../../docs/prototipos/computador/08-horarios-de-atencion.png)). Cubre HU7, HU11 y HU12; aquí solo va lo de HU7.
- Frontend: [projects/web/AGENTS.md](../../projects/web/AGENTS.md), `core/`, `escenarios/registro-escenario/`, la pantalla de canchas de HU6 y `app.routes.ts`.

## Qué se construye

La pantalla «Horarios de atención» de un escenario del administrador de cancha: arriba el nombre del escenario con su estado (el encabezado de HU6) y dos tarjetas. «Horario semanal» muestra los siete días con sus horarios («16:00 a 23:00»), o INF-HOR-02 en los días que no tienen. «Nuevo horario» tiene el día de la semana, la hora de inicio y la hora de fin. Al guardar muestra EXI-HOR-01, limpia el formulario y vuelve a cargar la lista (CA1); con un error, muestra el `mensaje` junto a su campo o en el aviso y conserva lo elegido.

## Contrato del servicio

Tomado del código; no cambia. Controlador: [`HorarioController.java`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/HorarioController.java). Ninguna de las dos rutas está entre las públicas de `ConfiguracionSeguridad.java`: exigen token (AG-11). La propiedad la revisa el dominio (política 2), no la seguridad.

### `GET /api/escenarios/{escenarioId}/horarios` · con sesión, solo el propietario

`ListarHorariosCasoUso`: mismas reglas de acceso que al definir. Responde `200` con un arreglo de [`RespuestaHorario`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/RespuestaHorario.java), ordenado de lunes a domingo y por hora (`RepositorioHorariosJpaTest.ca1LaListaSaleDeLunesADomingoYPorHora`):

```json
[{ "id": "…", "diaSemana": "LUNES", "horaInicio": "16:00", "horaFin": "23:00" }]
```

Errores: ERR-HOR-01 (404, no existe el escenario) y ERR-HOR-02 (403, no es el propietario, incluido el encargado de sede).

### `POST /api/escenarios/{escenarioId}/horarios` · con sesión, solo el propietario

Entrada ([`SolicitudDefinirHorario.java`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/SolicitudDefinirHorario.java)):

```json
{ "diaSemana": "LUNES", "horaInicio": "16:00", "horaFin": "23:00" }
```

| Campo | Validación del backend | Código |
|---|---|---|
| `diaSemana` | `@NotBlank`; `@Pattern("LUNES\|MARTES\|MIERCOLES\|JUEVES\|VIERNES\|SABADO\|DOMINGO")` | ERR-GEN-01, 02 |
| `horaInicio` | `@NotBlank`; `@Pattern("([01]\\d\|2[0-3]):[0-5]\\d")` (hh:mm de 00:00 a 23:59). Que los minutos sean 00 lo revisa el dominio | ERR-GEN-01, 02, ERR-HOR-13 |
| `horaFin` | Igual que `horaInicio`; mayor que la de inicio (dominio, `horaFin.isAfter(horaInicio)`) | ERR-GEN-01, 02, ERR-HOR-03, 13 |

Respuesta `201` ([`RespuestaDefinirHorario.java`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/RespuestaDefinirHorario.java)):

```json
{ "codigo": "EXI-HOR-01", "mensaje": "El horario de atención se definió correctamente.", "horario": { "id": "…", "diaSemana": "LUNES", "horaInicio": "16:00", "horaFin": "23:00" } }
```

Errores, con el formato `RespuestaError` (`core/modelos.ts`):

| HTTP | Código | ¿Trae `campo`? | Cuándo | Origen |
|---|---|---|---|---|
| 400 | ERR-GEN-01 / 02 | Sí | Datos vacíos o sin formato, todos a la vez (CA2) | `ManejadorErrores.camposInvalidos` |
| 404 | ERR-HOR-01 | No | El escenario no existe (CA3) | `DefinirHorarioCasoUso`, política 1 |
| 403 | ERR-HOR-02 | No | No es el propietario, incluido el encargado de sede (CA4) | `HorarioRecurrente.validarPropietario`, política 2 |
| 422 | ERR-HOR-13 | No | Una hora no es en punto (CA8) | Política 13 |
| 422 | ERR-HOR-03 | No | La hora de fin es igual o anterior a la de inicio (CA5) | Política 3 |
| 422 | ERR-HOR-04 | No | Se cruza con otro horario del mismo día; el texto lleva el día (CA6) | Política 4 y la restricción `ex_horario_recurrente_sin_cruce` |
| 401 | ERR-GEN-05 | No | Sin sesión o vencida; lo atiende el interceptor de HU2 | `RespuestaSinSesion` |
| 400 / 500 | ERR-GEN-07 | No | `escenarioId` que no es UUID, JSON ilegible o falla inesperada (AG-10) | `ManejadorErrores` |

ERR-GEN-03 y ERR-GEN-04 los nombra CA2 por la convención general, pero no aplican: ningún campo tiene longitud ni rango numérico (lo mismo que se anotó en HU11).

### `GET /api/escenarios/{id}` · con sesión, solo el propietario (encabezado)

El mismo de HU6 (`EscenarioController.consultar` → `RespuestaEscenario.java`): la pantalla solo usa `nombre` y `estado`. Errores: ERR-ESC-06 (404) y ERR-ESC-07 (403).

## Diseño por capas

No cambia: el backend ya está ([`HorarioController`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/HorarioController.java), [`DefinirHorarioCasoUso`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/application/usecase/DefinirHorarioCasoUso.java), [`ListarHorariosCasoUso`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/application/usecase/ListarHorariosCasoUso.java), [`HorarioRecurrente`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/domain/HorarioRecurrente.java)), con sus pruebas en `HorarioRecurrenteTest`, `DefinirHorarioCasoUsoTest`, `ListarHorariosCasoUsoTest`, `RepositorioHorariosJpaTest`, `HorarioControllerTest` y `DefinirHorarioPuntaAPuntaTest`.

Fuera de `projects/web` solo cambian:

- `scripts/exportar_docs.py`: la sección `dias` del JSON, generada de las claves `dia.*` que ya están en `catalogo-mensajes.properties`, después de la sección `estados` que agrega HU6 (P4).
- El Excel del catálogo de mensajes y el Tallaje: INF-HOR-02 (P6, P6b). Como solo lo usa la pantalla, no va en `catalogo-mensajes.properties`.

El código del backend no cambia.

## Pantalla

- **Prototipo:** «08 Horarios de atención». Encabezado de HU6 (nombre del escenario con su estado), título «Horarios de atención» y dos tarjetas: en el celular una debajo de la otra y en el computador lado a lado (la lista a la izquierda, más ancha, y el formulario a la derecha).
  1. «Horario semanal», con la ayuda «Aplica a todas las canchas del escenario. Las franjas de una hora se calculan a partir de aquí.» y una fila por día, de lunes a domingo, con una pastilla por horario («16:00 a 23:00»). Un día sin horarios muestra INF-HOR-02 (P6, AG-09).
  2. «Nuevo horario»: «Día de la semana *» (lista), «Hora de inicio *» y «Hora de fin *» (listas, en una fila), la ayuda «Los horarios se definen en horas en punto.» y el botón «+ Agregar horario», que ocupa el ancho de la tarjeta.

  Los rótulos y las ayudas son textos de la interfaz, no mensajes del catálogo, y van en la plantilla, como en HU5 y HU6.
  - No se construye: los íconos de editar y eliminar de cada pastilla (HU11 y HU12, P5), la segunda frase de la ayuda («Al modificar un horario, las reservas ya hechas se respetan.», que es de HU11), las pestañas Datos, Canchas, Horarios, Encargados y Agenda (HU8, HU6, HU34, HU29), la etiqueta «HU7 · HU11 · HU12 · HORARIOS DE ATENCIÓN», el pie de página y la barra superior (HU4).
  - El enlace «‹ Mis escenarios» lleva a `/mis-escenarios`, como en HU6.
- **Ruta:** `/mis-escenarios/:escenarioId/horarios`, hija de la ruta padre `mis-escenarios`, que lleva `sesionGuard` (AG-11), con `loadComponent` (P1).
- **Componentes y servicios:**
  - `escenarios/horarios-escenario/horarios-escenario.ts` (+ `.html`, `.scss`, `.spec.ts`): componente standalone con el encabezado, la lista y el formulario reactivo. Angular Material `MatFormField`, `MatSelect`, `MatButton`, `MatIcon` y `MatError`/`MatHint`. Lee `escenarioId` de la ruta.
  - `escenarios/horarios.service.ts`: `listar(escenarioId)` (`GET`) y `definir(escenarioId, datos)` (`POST`, devuelve el `mensaje`). Como un `@Service` de Spring que envuelve un cliente HTTP. HU11 y HU12 le agregarán `modificar` y `eliminar`.
  - `escenarios/escenarios.service.ts`: `consultar(id)`, de HU6, para el encabezado (P2).
  - Se comparten con HU6, sin cambiar su comportamiento, las piezas que las dos pantallas necesitan: `core/consultas.ts` (`resultado`, para que el error de una consulta no detenga a las demás de `forkJoin`), `mensajeDeError` en `core/errores-formulario.ts` (los mensajes del backend tal como llegan o ERR-GEN-07) y `escenarios/_pantalla-escenario.scss` (enlace «‹ Mis escenarios», encabezado, tarjetas y avisos). Antes estaban dentro de la pantalla de canchas.
  - `core/mensajes.service.ts`: `dia(valor)` devuelve el nombre del día de la sección `dias` (P4), en minúscula como en el catálogo. La mayúscula inicial de la lista y del selector se pone con CSS (`text-transform: capitalize`).
- **Formulario:** validaciones que solo guían (AC-03.1, AG-01, AG-02) y repiten las de `SolicitudDefinirHorario` y la política 3. Los textos salen de `MensajesService`:

  | Campo | Opciones | Al salir del campo y al guardar | Mensaje |
  |---|---|---|---|
  | `diaSemana` | Lunes a domingo (valores `LUNES`…`DOMINGO`, textos de `mensajes.dia`) | Obligatorio | `obligatorio('diaSemana')` |
  | `horaInicio` | Horas en punto de 00:00 a 22:00 (P3) | Obligatorio | `obligatorio('horaInicio')` |
  | `horaFin` | Horas en punto de 01:00 a 23:00 (P3) | Obligatorio; mayor que la hora de inicio (CA5) | `obligatorio('horaFin')`, `texto('ERR-HOR-03')` |

  - Los tres empiezan vacíos. Las listas se arman con un ciclo de horas en punto (`hh:00`), no con un parámetro (P3). Con listas no hay formato que fallar, así que la pantalla no muestra ERR-GEN-02.
  - CA5 se revisa también al salir del campo, como ERR-CAN-05 en HU6: si las dos horas están elegidas y la de fin no es mayor que la de inicio, se muestra ERR-HOR-03 junto a la hora de fin. Es un validador del grupo que solo guía (AC-03.1): el backend sigue decidiendo con la política 3. Se vuelve a revisar al cambiar cualquiera de las dos horas.
  - La pantalla **no** revisa que el horario se cruce con otro: es la política 4 y la decide el backend (RT-01, CA6).
  - Al pulsar «Agregar horario» con errores se muestran todos (AG-03) y no sale la petición (CA2, CA5).
  - Mientras espera la respuesta, el botón queda deshabilitado para no definir dos veces.
  - El error de un campo solo se muestra cuando ya se salió de él o se intentó enviar (`soloTocados`).
- **Al abrir:** se piden el escenario (`GET /api/escenarios/{id}`, encabezado de HU6) y los horarios. Si alguno responde con `RespuestaError`, el `mensaje` va en el aviso y **no** se muestran la lista ni el formulario. Como en HU6, manda el error de la lista (los de la HU) sobre el del encabezado, sin depender de cuál llega primero: si el escenario no existe, el usuario ve ERR-HOR-01 (CA3), y si no es el propietario, ERR-HOR-02 (CA4). ERR-ESC-06 o ERR-ESC-07 solo se ven si falla únicamente el encabezado. Sin `RespuestaError`, ERR-GEN-07 (AG-10).
- **Respuestas del `POST`:**
  - `201`: se limpia el formulario, se vuelve a pedir la lista (así el nuevo horario aparece en su día y en su orden, como lo ordena el backend) y se muestra el `mensaje` (EXI-HOR-01) en un aviso de éxito encima del botón, dentro de la tarjeta, como en la pantalla de canchas de HU6, que es la vecina (`<p class="exito" role="status">`) (CA1, CA7, AG-04). Si falla la recarga de la lista, su error va al aviso de error. Si el usuario cierra la pantalla mientras espera, la respuesta se descarta (`takeUntilDestroyed`).
  - `400` con `campo`: cada `mensaje` junto a su campo (CA2).
  - `422` sin `campo`: ERR-HOR-03 junto a la hora de fin (CA5, tabla `CAMPO_POR_CODIGO`, como en HU5 y HU6). ERR-HOR-04 (CA6), ERR-HOR-13 (CA8, que no se puede provocar desde la pantalla) y cualquier otro van en el aviso de error de arriba del botón, porque tocan al horario completo o a cualquiera de las dos horas.
  - `404` ERR-HOR-01 y `403` ERR-HOR-02 (CA3, CA4): el `mensaje` en el aviso de error.
  - Sin `RespuestaError` (sin conexión o 500): `mensajes.texto('ERR-GEN-07')` (AG-10). El 401 lo atiende el interceptor de HU2.
  - Con cualquier error se conservan el día y las horas elegidos (AG-04).
- **CA en la pantalla:** filas «Pantalla» de la tabla siguiente, con `HttpTestingController` en lugar del backend.

## Criterios de aceptación → pruebas

Las filas de Dominio, Caso de uso, Persistencia, REST y Punta a punta ya existen; las de Pantalla son nuevas.

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| CA1 | El propietario define un horario correcto | `HorarioRecurrenteTest.ca1ElPropietarioDefineUnHorarioCorrecto`, `DefinirHorarioCasoUsoTest.ca1GuardaElHorario`, `RepositorioHorariosJpaTest.ca1GuardaYLeeElHorario` | Dominio, Caso de uso, Persistencia |
| CA1 | 201 con EXI-HOR-01 y el horario; la lista sale en hh:mm y ordenada | `HorarioControllerTest.ca1RespondeExiHor01ConElHorarioGuardado`, `ca1LaListaSaleConLasHorasEnHhMm`, `ListarHorariosCasoUsoTest.ca1ElPropietarioVeSusHorariosOrdenados`, `DefinirHorarioPuntaAPuntaTest.ca1DefineElHorarioYApareceEnLaLista` | REST, Caso de uso, Punta a punta |
| CA1 | `listar` hace `GET /escenarios/{id}/horarios`; `definir` hace `POST` con el cuerpo y devuelve el `mensaje` | `horarios.service.spec.ts` · `it('CA1: …')` | Pantalla |
| CA1 | Al abrir muestra el encabezado y los siete días con sus horarios («16:00 a 23:00»), e INF-HOR-02 en los que no tienen | `horarios-escenario.spec.ts` · `it('CA1: muestra la lista…')` | Pantalla |
| CA1 | Con `201` limpia el formulario, vuelve a pedir la lista y muestra EXI-HOR-01 | `horarios-escenario.spec.ts` · `it('CA1: …')` | Pantalla |
| CA2 | Datos inválidos: 400 con un error por campo | `HorarioControllerTest.ca2SinDatosRespondeErrGen01PorCadaCampo`, `ca2UnFormatoMaloRespondeErrGen02` | REST |
| CA2 | Al salir de un campo vacío se muestra ERR-GEN-01; con errores al pulsar «Agregar horario» se muestran todos y **no** sale la petición | `horarios-escenario.spec.ts` · `it('CA2: …')` con `httpTesting.expectNone` | Pantalla |
| CA2 | Un 400 con `campo` pone cada `mensaje` junto a su campo. ERR-GEN-02 no se puede provocar desde la pantalla (listas) | `horarios-escenario.spec.ts` · `it('CA2: muestra junto a su campo los errores del backend')` | Pantalla |
| CA3 | El escenario no existe: ERR-HOR-01 | `DefinirHorarioCasoUsoTest.ca3ElEscenarioNoExiste`, `ListarHorariosCasoUsoTest.ca3ElEscenarioNoExiste`, `DefinirHorarioPuntaAPuntaTest.ca3ElEscenarioNoExiste`, `HorarioControllerTest.ca3Ca4Ca5Ca8LasReglasIncumplidasRespondenSuMensaje` | Caso de uso, Punta a punta, REST |
| CA3, CA4 | Si el `POST` responde ERR-HOR-01 o ERR-HOR-02, su `mensaje` va en el aviso y se conservan los datos | `horarios-escenario.spec.ts` · `it('CA3, CA4: …')` | Pantalla |
| CA4 | Quien no es el propietario, incluido el encargado: ERR-HOR-02 | `HorarioRecurrenteTest.ca4QuienNoEsElPropietarioNoDefineHorarios`, `ca4SinSolicitanteTambienEsErrHor02`, `DefinirHorarioCasoUsoTest.ca4ElEncargadoDeSedeNoDefineHorarios`, `ListarHorariosCasoUsoTest.ca4QuienNoEsElPropietarioNoVeLosHorarios`, `DefinirHorarioPuntaAPuntaTest.ca4OtroAdministradorNoDefineNiVeLosHorarios` | Dominio, Caso de uso, Punta a punta |
| CA3 | Al abrir, si el escenario no existe, el mensaje de la lista (ERR-HOR-01) manda sobre el del encabezado (ERR-ESC-06) | `horarios-escenario.spec.ts` · `it('CA3: si el escenario no existe…')` | Pantalla |
| — | Si un `GET` al abrir responde con `RespuestaError` (ERR-HOR-02 de la lista, o ERR-ESC-07 solo del encabezado), su `mensaje` va en el aviso y no se muestran ni la lista ni el formulario | `horarios-escenario.spec.ts` · `it('al abrir, un error de la lista…')`, `it('al abrir, si solo falla el encabezado…')` | Pantalla |
| P2 | El encabezado muestra el nombre y el estado del escenario | `horarios-escenario.spec.ts` · `it('P2: …')` | Pantalla |
| CA5 | Fin igual o anterior al inicio: ERR-HOR-03 | `HorarioRecurrenteTest.ca5LaHoraDeFinNoEsMayorQueLaDeInicio`, `DefinirHorarioPuntaAPuntaTest.ca5Ca6Ca8NoSeGuardaNada` | Dominio, Punta a punta |
| CA5 | Con inicio 10:00 y fin 09:00 (o iguales), al salir del campo se muestra ERR-HOR-03 junto a la hora de fin y al guardar no sale la petición | `horarios-escenario.spec.ts` · `it('CA5: …')` | Pantalla |
| CA5 | Si el backend responde ERR-HOR-03, su `mensaje` va junto a la hora de fin | `horarios-escenario.spec.ts` · `it('CA5: …del backend')` | Pantalla |
| CA6 | Se cruza con otro del mismo día: ERR-HOR-04 con el día | `HorarioRecurrenteTest.ca6ElHorarioSeCruzaConOtroDelMismoDia`, `DefinirHorarioCasoUsoTest.ca6SeCruzaConUnHorarioGuardadoDelMismoDia`, `RepositorioHorariosJpaTest.ca6LaBaseRechazaUnCruceYSaleComoErrHor04`, `HorarioControllerTest.ca6RespondeErrHor04ConElDia` | Dominio, Caso de uso, Persistencia, REST |
| CA6 | El `mensaje` de ERR-HOR-04 va en el aviso y se conservan los datos | `horarios-escenario.spec.ts` · `it('CA6: …')` | Pantalla |
| CA7 | Un segundo horario que no se cruza queda vigente | `HorarioRecurrenteTest.ca7UnSegundoHorarioQueNoSeCruzaSeDefine`, `DefinirHorarioCasoUsoTest.ca7DosHorariosQueNoSeCruzanQuedanVigentes`, `RepositorioHorariosJpaTest.ca7LaBaseAceptaHorariosQueNoSeCruzan`, `DefinirHorarioPuntaAPuntaTest.ca7DosHorariosDelMismoDiaQuedanVigentes` | Dominio, Caso de uso, Persistencia, Punta a punta |
| CA7 | Un día con dos horarios muestra las dos pastillas, en el orden en que llegan | `horarios-escenario.spec.ts` · `it('CA7: …')` | Pantalla |
| CA8 | Una hora que no es en punto: ERR-HOR-13. No se puede provocar desde la pantalla (P3), como CA5 de HU3 | `HorarioRecurrenteTest.ca8LasHorasDebenSerEnPunto`, `HorarioControllerTest.ca8UnaHoraQueNoEsEnPuntoLlegaAlCasoDeUso` | Dominio, REST |
| CA8 | La pantalla solo ofrece horas en punto (inicio 00:00 a 22:00, fin 01:00 a 23:00); si aun así llega ERR-HOR-13, su `mensaje` va en el aviso | `horarios-escenario.spec.ts` · `it('CA8: …')` | Pantalla |
| AG-10 | Sin `RespuestaError` (status 0 o 500) muestra ERR-GEN-07, al abrir y al guardar | `horarios-escenario.spec.ts` · `it('AG-10: …')` | Pantalla |
| — | `dia(valor)` devuelve el nombre del día del catálogo, en minúscula | `mensajes.service.spec.ts` · `it('dia: …')` | Pantalla |

## Preguntas abiertas

Ninguna. Todas se resolvieron el 6-dic-2026:

- **P6b · Texto de INF-HOR-02 → «Sin horario de atención.».** Con permiso del desarrollador, se agregó al Excel del catálogo de mensajes (hoja «Mensajes», después de INF-HOR-01; tipo Usuario, objeto HorarioRecurrente, origen «Convención general (AG-09)», HU7) y a la lista de códigos de la hoja HU7 del Tallaje, y se regeneraron `docs/` y el JSON con el script. Es corto porque se repite en cada día vacío; qué hacer lo dice la tarjeta «Nuevo horario», que está al lado.

- **P1 · Ruta → de acuerdo.** `/mis-escenarios/:escenarioId/horarios`, con el mismo id que `GET` y `POST /api/escenarios/{escenarioId}/horarios`, como la de HU6. Va como hija de `mis-escenarios`, con `sesionGuard` en la ruta padre, como en HU5.
- **P2 · Encabezado → B, ordenando las ramas.** HU3 y HU5 ya tienen su pantalla en `main` (#43, #44); falta HU6. Se une HU6 y después esta rama se actualiza sobre `main`, así que el encabezado se reutiliza y no queda como tarea pendiente. HU6 se unió el 6-dic-2026 (#46). Si el escenario no existe, `GET /api/escenarios/{id}` responde ERR-ESC-06; la pantalla muestra ERR-HOR-01 porque manda el error de la lista (ver «Al abrir»), y CA3 se prueba también con el `POST`.
- **P3 · Horas → A, con listas distintas.** Inicio de 00:00 a 22:00 y fin de 01:00 a 23:00. El backend usa `LocalTime` y compara `horaFin.isAfter(horaInicio)`: no puede representar la medianoche (24:00), y HU11 ya lo deja fuera. Un fin en 00:00 siempre fallaría con ERR-HOR-03, y un inicio en 23:00 no tendría ningún fin válido. Ninguna HU pide horarios que terminen a la medianoche. Consecuencias: CA8 no se puede provocar desde la pantalla y se prueba en el backend, como CA5 de HU3; CA5 sí se revisa al salir del campo (ERR-HOR-03), como ERR-CAN-05 en HU6; ERR-GEN-02 no aplica en estos campos y ERR-GEN-01 sí. Las listas se arman con un ciclo, sin parámetro, porque la granularidad es fija.
- **P4 · Días → de acuerdo, sobre el cambio de HU6.** `dias` se agrega en el script después de `estados` (HU6), para no chocar en el mismo bloque. `dia.*` sigue en minúscula porque ERR-HOR-04 lo usa dentro de la frase; la mayúscula de la lista va con CSS.
- **P5 · Íconos de editar y eliminar → no van.** Editar es de HU11 (`PUT /api/horarios/{id}`) y eliminar de HU12 (`DELETE`, con su confirmación CNF por AG-08).
- **P6 · Días sin horario → los siete días, con un INF del catálogo.** Mostrar los siete días deja ver cuáles faltan, y AG-09 pide que un vacío no se muestre en blanco sino con un INF. Por AG-07 no puede ser un texto suelto: va INF-HOR-02 en el Excel (P6b), no una clave hecha a mano en `catalogo-mensajes.properties`, porque es un mensaje que ve el usuario.

**Para el Excel (no bloquean):** CA2 de HU7 cita ERR-GEN-03 y ERR-GEN-04, pero ningún campo tiene longitud ni rango (lo mismo en HU11). Con horas en punto y `LocalTime`, ningún horario puede ir de 23:00 a 00:00; si algún escenario lo necesita, se decide en el requisito de información de HorarioRecurrente.

## Fuera de alcance

- Modificar y eliminar un horario (HU11, HU12), aunque sus servicios ya existen y comparten la pantalla y el prototipo.
- La lista «Mis escenarios», las pestañas del escenario y la barra superior (HU4).
- Revisar en la pantalla que el horario se cruce con otro (política 4, RT-01).
- Horarios que terminan a la medianoche (P3).
- Definir el mismo horario para varios días a la vez: la HU define uno por vez.
- Cambios al backend.
