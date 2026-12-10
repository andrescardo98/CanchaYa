# HU15 · Registrar un tipo de cancha

**Estado:** Implementada (9-dic-2026) · **HU:** [HU15](../../docs/historias/HU15.md) · **Módulo:** Escenarios y canchas (`co.edu.uco.canchaya.escenarios`) · **Alcance:** backend y pantalla

## Fuentes

- Dominio: [TipoCancha](../../docs/dominio/TipoCancha.md), atributos, combinación única `CodigoUnico` y responsabilidad `registrar` (políticas 1 a 4).
- Mensajes: `EXI-TCA-01`, `ERR-TCA-01`, `ERR-TCA-02`, `ERR-TCA-03`, `ERR-TCA-04` (solo log, política 4) y `ERR-GEN-01` a `ERR-GEN-04` ([mensajes.md](../../docs/especificacion/mensajes.md)).
- Parámetros: `PAR-TCA-01` (capacidad de 2 a 22 jugadores, «Definido») ([parametros.md](../../docs/especificacion/parametros.md)).
- Aspectos generales: AG-02 y AG-03 (validar al perder el foco y mostrar todos los errores a la vez), AG-06 (espacios sobrantes), AG-11 (rutas con sesión), AG-14 (el `id` no se muestra) y AG-21 (celular y computador).
- Decisiones: D04 (la gestión del catálogo es del Release 2; el Release 1 lo carga la V2) y D39 (paquetes). RN-16: solo el administrador del sistema gestiona el catálogo.
- Prototipo: «10 Tipos de cancha» ([celular](../../docs/prototipos/celular/10-tipos-de-cancha.png), [computador](../../docs/prototipos/computador/10-tipos-de-cancha.png)), compartido con HU14, HU16 y HU17.
- Código que se reutiliza: `TipoCancha` (hoy solo `reconstruir`), `RepositorioTiposCancha` y `RepositorioTiposCanchaJpa`, `GET /api/tipos-cancha` (lista pública ordenada por código, HU6), la tabla `tipo_cancha` de la V1 (`uq_tipo_cancha_codigo`, `ck_tipo_cancha_codigo` `^[A-Z0-9]{2,5}$` y `ck_tipo_cancha_capacidad` 2 a 22), el patrón de registro y de nombre disponible de HU6 (`RegistrarCanchaCasoUso`, `NombreCanchaDisponible`, la traducción de la restricción única en `RepositorioCanchasJpa`) y, en la pantalla, `canchas-escenario` (HU6) como modelo de formulario con validación al perder el foco.

## Qué se construye

El administrador del sistema registra una modalidad de fútbol nueva con su código (que se pasa a mayúsculas), su nombre y su capacidad de jugadores. El backend revisa el rol, que el código no exista y que la capacidad esté en el rango de `PAR-TCA-01`, y guarda el tipo. La pantalla `/administracion/tipos-cancha` muestra el catálogo y, al lado, el formulario «Nuevo tipo de cancha»: avisa al perder el foco si un dato está mal o si el código ya existe, y después de registrar limpia el formulario y vuelve a cargar la lista.

## Contrato del servicio

### Registrar

`POST /api/tipos-cancha` · con sesión · solo `ADMINISTRADOR_SISTEMA` · `application/json`

```json
{ "codigo": "f8", "nombre": "Fútbol 8", "capacidadJugadores": 16 }
```

| Campo | Reglas (en `SolicitudRegistroTipoCancha`) | Código |
|---|---|---|
| `codigo` | Obligatorio; se recortan los espacios (AG-06); de 2 a 5 caracteres; solo letras y dígitos `^[A-Za-z0-9]+$` (las minúsculas las convierte el dominio, P4) | ERR-GEN-01, ERR-GEN-03, ERR-GEN-02 |
| `nombre` | Obligatorio; se recortan los espacios; de 1 a 50 caracteres | ERR-GEN-01, ERR-GEN-03 |
| `capacidadJugadores` | Obligatorio (`Integer`). El rango lo revisa el dominio (P2) | ERR-GEN-01 |

Respuesta `201`:

```json
{ "codigo": "EXI-TCA-01", "mensaje": "El tipo de cancha se registró correctamente.", "id": "uuid" }
```

| HTTP | Código | Cuándo |
|---|---|---|
| 201 | `EXI-TCA-01` | Se guardó |
| 400 | `ERR-GEN-01` a `ERR-GEN-03` | Datos inválidos, todos a la vez (`ManejadorErrores`, AG-03) |
| 400 | `ERR-GEN-07` | El JSON no se puede leer (por ejemplo, capacidad con texto) |
| 401 | `ERR-GEN-05` | Sin sesión |
| 403 | `ERR-TCA-01` | El solicitante no es administrador del sistema (**entrada nueva** en `ManejadorErrores`) |
| 422 | `ERR-TCA-02` | Ya existe un tipo con ese código (después de pasarlo a mayúsculas), también si otra solicitud lo guardó al mismo tiempo |
| 422 | `ERR-TCA-03` | Capacidad menor que 2 o mayor que 22 (`PAR-TCA-01`) |

Nota: como en las demás HU, la validación de los datos (`@Valid`) corre antes que el caso de uso, así que un usuario sin el rol que envía datos inválidos recibe 400 y no 403. Con datos válidos recibe 403 y no se guarda nada (CA3).

### Código disponible (CA8)

`GET /api/tipos-cancha/codigo-disponible?codigo=f8` · con sesión · solo `ADMINISTRADOR_SISTEMA` (P5)

- Libre: `200 { "disponible": true }`.
- Ocupado: `200 { "disponible": false, "codigo": "ERR-TCA-02", "mensaje": "Ya existe un tipo de cancha con el código F8." }` (el código va en mayúsculas en el mensaje).
- `400 ERR-GEN-01` si `codigo` viene vacío; `403 ERR-TCA-01` si no es administrador del sistema.

### Lista

`GET /api/tipos-cancha` ya existe (HU6) y no cambia: pública, ordenada por código. La pantalla la usa para «se actualiza la lista del catálogo» (CA1). Protegerla para la vista de gestión es de HU14 (P1).

## Diseño por capas

| Capa | Pieza | Qué hace |
|---|---|---|
| Dominio | `TipoCancha.registrar(String codigo, String nombre, int capacidadJugadores, Solicitante, int capacidadMinima, int capacidadMaxima)` | Política 1 (`validarAdministrador`, ERR-TCA-01) y política 3 (ERR-TCA-03). Pasa el código a mayúsculas (`Locale.ROOT`) y recorta código y nombre. Genera el `id` (UUID) |
| Dominio | `TipoCancha.validarAdministrador(Solicitante)` y `TipoCancha.normalizarCodigo(String)` (estáticos) | Los reutiliza la consulta de código disponible, para que revise el rol y compare el código igual que el registro |
| Dominio | `TipoCancha.conNuevoId()` | Política 4: el mismo tipo con otro identificador |
| Puerto de entrada | `RegistrarTipoCancha` con el record `DatosRegistroTipoCancha(codigo, nombre, capacidadJugadores)` | Contrato del caso de uso |
| Puerto de entrada | `ConsultarCodigoTipoCanchaDisponible` | `boolean ejecutar(String codigo, Solicitante)` (CA8) |
| Caso de uso | `RegistrarTipoCanchaCasoUso` | `TipoCancha.registrar(...)` (1 y 3) → política 2 (`existeCodigo`, ERR-TCA-02 con el código en mayúsculas) → política 4 (mientras `existePorId`, registra ERR-TCA-04 en el log y usa `conNuevoId`) → `guardar`. Lee `PAR-TCA-01` de `canchaya.tipo-cancha.capacidad-minima` y `capacidad-maxima` (P3) |
| Caso de uso | `ConsultarCodigoTipoCanchaDisponibleCasoUso` | `validarAdministrador` → `!existeCodigo(normalizarCodigo(codigo))` |
| Puerto de salida | `RepositorioTiposCancha.existeCodigo(String)` y `guardar(TipoCancha)` | Nuevos. `existePorId` y `listar` ya existen |
| Persistencia | `RepositorioTiposCanchaJpa`, `TipoCanchaJpa` y `TipoCanchaEntidad` | `existsByCodigo`; `guardar` con `saveAndFlush` de `TipoCanchaEntidad.desde(tipo)`; si la base rechaza `uq_tipo_cancha_codigo` (otra solicitud guardó el mismo código al mismo tiempo), se traduce a ERR-TCA-02, como en `RepositorioCanchasJpa`. Se quitan los comentarios de «solo lectura» |
| REST | `TipoCanchaController` (nuevo, saca `GET /api/tipos-cancha` de `CanchaController` sin cambiar su contrato), `SolicitudRegistroTipoCancha`, `RespuestaRegistroTipoCancha(codigo, mensaje, id)` y `CodigoTipoCanchaDisponible` (`Solicitud` y `Respuesta`, como `NombreCanchaDisponible`) | `ERR-TCA-01 → 403` en `ManejadorErrores` |
| Configuración | `application.properties` | `canchaya.tipo-cancha.capacidad-minima=${PAR_TCA_01_MIN:2}` y `canchaya.tipo-cancha.capacidad-maxima=${PAR_TCA_01_MAX:22}` |
| Transversal | `catalogo-mensajes.properties` | `EXI-TCA-01`, `ERR-TCA-01` a `ERR-TCA-04`, `campo.codigo=código`, `campo.capacidadJugadores=capacidad de jugadores`, `formato.codigo` y `formato.capacidadJugadores`. Hoy no están |

Sin migraciones: la tabla `tipo_cancha` de la V1 ya tiene la restricción única del código y las de formato y rango. Sin concurrencia especial: dos registros con el mismo código al mismo tiempo los resuelve la restricción única de la base (el segundo recibe ERR-TCA-02). No envía correos.

## Pantalla

- **Prototipo:** «10 Tipos de cancha» en [celular](../../docs/prototipos/celular/10-tipos-de-cancha.png) y [computador](../../docs/prototipos/computador/10-tipos-de-cancha.png). En computador, la tarjeta «Catálogo» a la izquierda y «Nuevo tipo de cancha» a la derecha; en celular, una debajo de la otra. Diferencias con lo que construye esta HU (P1): la columna «Canchas» y los botones «Editar» y «Eliminar» no se muestran (son de HU14, HU16 y HU17); la barra superior con el menú «Escenarios · Tipos de cancha» es de HU4 (P6).
- **Ruta:** `/administracion/tipos-cancha`, hija de `/administracion`, que ya lleva `sesionGuard` (HU13, P6). Exige sesión (AG-11).
- **Componentes y servicio:** `escenarios/tipos-cancha/tipos-cancha.ts` (componente `TiposCancha`, con su `.html`, `.scss` y `.spec.ts`) y `escenarios/tipos-cancha.service.ts` (`TiposCanchaService`: `listar()`, `registrar(datos)` que devuelve el `mensaje` de EXI-TCA-01, y `codigoDisponible(codigo)` que devuelve `null` o el mensaje de ERR-TCA-02). Reutiliza la interfaz `TipoCancha` de `canchas.service.ts`. Angular Material: `mat-table`, `mat-form-field`, `matInput` y `mat-flat-button`; las tarjetas, los avisos y el mensaje de éxito son los estilos compartidos de `_pantalla-escenario.scss`, como en `canchas-escenario`.
- **Formulario** (solo guía al usuario, AC-03.1; los textos salen de `MensajesService`):
  - Código: obligatorio (ERR-GEN-01), de 2 a 5 caracteres (ERR-GEN-03), solo letras y dígitos (ERR-GEN-02 con `formato.codigo`). Se muestra en mayúsculas mientras se escribe (P4). Ayuda «De 2 a 5 caracteres: letras mayúsculas y dígitos.» (`formato.codigo`).
  - Nombre: obligatorio y sin solo espacios (ERR-GEN-01), de 1 a 50 caracteres (ERR-GEN-03).
  - Capacidad de jugadores: obligatoria (ERR-GEN-01), número entero (ERR-GEN-02 con `formato.capacidadJugadores`), entre 2 y 22 (ERR-TCA-03, P2 y P3). Ayuda «Entre 2 y 22.».
  - Los errores aparecen al perder el foco o al intentar enviar (`soloTocados`, AG-02); con datos correctos no se muestra nada (CA6).
  - Al perder el foco del código, si es válido, se consulta `codigo-disponible` y, si está ocupado, se muestra junto al campo el mensaje de ERR-TCA-02 tal como llega (CA8).
- **Respuestas del backend:** con 201 se muestra el `mensaje` (EXI-TCA-01) como texto de éxito dentro del formulario, encima del botón (`role="status"`, como en HU6; P8), se limpia el formulario y se vuelve a cargar la lista (CA1). Con 400 o 422 cada error se muestra en su campo si trae `campo` (ERR-TCA-02 en código, ERR-TCA-03 en capacidad, según el mapa código → campo como en HU6), o en el aviso encima del botón si no. Con 403 (ERR-TCA-01) se muestra el mensaje tal como llega (CA3). Si no llega una `RespuestaError`, ERR-GEN-07 (AG-10).
- **CA en la pantalla:** CA1, CA2, CA3, CA6, CA7 y CA8, con pruebas de Vitest en `tipos-cancha.spec.ts` (`it('CAn: …')`, con `HttpTestingController`). CA4 y CA5 se ven como un error del backend mostrado en su campo.

## Criterios de aceptación → pruebas

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| CA1 | Crea el tipo con id, código en mayúsculas y recortado, nombre recortado y capacidad | `ca1Registrar_creaElTipoConCodigoEnMayusculas` | Dominio |
| CA1 | Se guarda y se devuelve con su id | `ca1Registrar_guardaElTipo` | Caso de uso |
| CA1 | `guardar` inserta la fila y `existeCodigo` la encuentra; aparece en `listar` ordenada por código | `ca1Guardar_insertaYListaOrdenada` | Persistencia |
| CA1 | 201 con `EXI-TCA-01` y el id; `GET /api/tipos-cancha` lo incluye | `ca1RegistrarTipo_201_EXI_TCA_01_yListaActualizada` | REST + punta a punta |
| CA1 | Muestra EXI-TCA-01, limpia el formulario y vuelve a pedir la lista | `it('CA1: …')` | Pantalla |
| CA2 | Código vacío, de 1 o 6 caracteres o con símbolos; nombre vacío o de 51; capacidad ausente: 400 con todos los ERR-GEN y no se llama al caso de uso | `ca2DatosInvalidos_400_conTodosLosErrores` | REST |
| CA2 | Con datos inválidos no envía nada y marca todos los campos | `it('CA2: …')` | Pantalla |
| CA3 | Jugador y administrador de cancha: ERR-TCA-01 | `ca3SinRolAdministradorSistema_ERR_TCA_01` | Dominio |
| CA3 | No se guarda nada | `ca3SinRol_noGuarda` | Caso de uso |
| CA3 | 403 `ERR-TCA-01` por HTTP, también en `codigo-disponible` | `ca3SinRol_403_ERR_TCA_01` | Punta a punta |
| CA3 | Muestra el mensaje de ERR-TCA-01 tal como llega | `it('CA3: …')` | Pantalla |
| CA4 | Código existente, también escrito en minúsculas («f5»): ERR-TCA-02 con el código en mayúsculas, no se guarda | `ca4CodigoRepetido_ERR_TCA_02` | Caso de uso |
| CA4 | Dos solicitudes al mismo tiempo: la base rechaza el repetido y se responde ERR-TCA-02 | `ca4Guardar_codigoRepetido_ERR_TCA_02` | Persistencia |
| CA4 | 422 `ERR-TCA-02` por HTTP | `ca4CodigoRepetido_422_ERR_TCA_02` | Punta a punta |
| CA5 | Capacidad 1 y 23: ERR-TCA-03; 2 y 22 sí se pueden | `ca5CapacidadFueraDeRango_ERR_TCA_03` y `ca5CapacidadEnLosLimites_seRegistra` | Dominio |
| CA5 | El rango sale de la configuración (otro mínimo y máximo cambian el resultado) | `ca5RangoSaleDeLaConfiguracion` | Caso de uso |
| CA5 | 422 `ERR-TCA-03` por HTTP | `ca5Capacidad23_422_ERR_TCA_03` | Punta a punta |
| CA6 | Datos correctos al perder el foco: no se muestra ningún error | `it('CA6: …')` | Pantalla |
| CA7 | Al perder el foco: ERR-GEN-01, 02 y 03 en código; ERR-GEN-01 y 03 en nombre; ERR-GEN-01, 02 y ERR-TCA-03 en capacidad | `it('CA7: …')` (uno por campo) | Pantalla |
| CA8 | `codigo-disponible`: libre → `disponible: true`; ocupado (también en minúsculas) → `false` con ERR-TCA-02 | `ca8CodigoDisponible_libreYOcupado` | Caso de uso + REST |
| CA8 | Al perder el foco con un código ocupado, muestra ERR-TCA-02 junto al campo; con uno libre, nada | `it('CA8: …')` | Pantalla |
| Política 4 | Si el id ya existe, se genera otro y se registra ERR-TCA-04 en el log | `politica4IdOcupado_reintentaConOtroId` | Caso de uso |

Las pruebas siguen el estilo del módulo: `ca1Xxx`, con el criterio al principio del nombre.

## Decisiones tomadas

**P1 · Qué parte de la pantalla «Tipos de cancha» construye HU15 (aprobada el 9-dic-2026: opción A)**
HU15 crea la pantalla `/administracion/tipos-cancha` con la lista básica (código, nombre y capacidad, del `GET /api/tipos-cancha` público que ya existe) y el formulario. HU14 la completa después (ERR-TCA-01 en la lista, INF-TCA-01 y la columna «Canchas»); HU16 y HU17 agregan «Editar» y «Eliminar». Se descartaron hacer solo el backend (B) y hacer HU14 completa en esta rama (C).

**P2 · Capacidad fuera de rango: ERR-TCA-03 (aprobada el 9-dic-2026: opción A)**
ERR-TCA-03 en el backend (dominio, política 3) y en la pantalla al perder el foco, como ERR-CAN-05 del precio en HU6. ERR-GEN-04 no se usa en esta HU: la capacidad es su único campo con rango. **Contradicción reportada:** CA2 y CA7 de HU15 (y de HU16) nombran ERR-GEN-04 para la capacidad; se corrige en el Excel del Tallaje.

**P3 · El 2 y el 22 salen de la configuración (aprobada el 9-dic-2026: opción A)**
El backend lee `PAR-TCA-01` de `canchaya.tipo-cancha.capacidad-minima` y `capacidad-maxima` en `application.properties` (regla 7). El texto de ERR-TCA-03 queda como en el catálogo, y la pantalla repite 2 y 22 en una constante comentada que dice que copia `PAR-TCA-01`, como `formato.fotos` copia `PAR-ESC-01` a `03`.

**P4 · Las minúsculas se pasan a mayúsculas en el dominio (aprobada el 9-dic-2026: opción A)**
`TipoCancha.registrar` y `TipoCancha.normalizarCodigo`, que también usa `codigo-disponible`. El record acepta `^[A-Za-z0-9]+$`. La pantalla muestra el código en mayúsculas mientras se escribe (solo presentación).

**P5 · Solo el administrador del sistema consulta si un código está libre (aprobada el 9-dic-2026: opción A)**
Los demás reciben 403 con ERR-TCA-01.

**P6 · A la pantalla se llega solo por la dirección (aprobada el 9-dic-2026: opción A)**
Hasta que HU4 agregue el menú de la barra superior.

**P7 · `GET /api/tipos-cancha` pasa a `TipoCanchaController` (aprobada el 9-dic-2026)**
Agrupa los servicios del recurso. No cambia ni la entrada ni la respuesta, ni sigue siendo pública, así que la pantalla de HU6 y el filtro de HU18 no se enteran. La garantía son las pruebas que ya existen: `ca10ListaLosTiposDeCancha` se mueve tal cual de `CanchaControllerTest` a `TipoCanchaControllerTest` (es un `@WebMvcTest` del controlador, así que tiene que ir con él), y `RegistroCanchaPuntaAPuntaTest.ca10LosTiposSalenDelCatalogoCargado` y `BusquedaCanchasPuntaAPuntaTest.CA9_filtrosSinSesion_200` siguen pasando sin cambios. Por eso las pruebas punta a punta de HU15 borran los tipos que crean: `ca10LosTiposSalenDelCatalogoCargado` espera exactamente los 3 de la V2.

**P8 · El mensaje de éxito va dentro del formulario (aprobada el 9-dic-2026)**
La especificación decía `MatSnackBar` «como `canchas-escenario`», pero ninguna pantalla lo usa: HU6 muestra EXI-CAN-01 como texto encima del botón. HU15 hace lo mismo con EXI-TCA-01, para que todas las pantallas se vean igual.

## Fuera de alcance

- Lo que es de HU14: proteger la lista con ERR-TCA-01, INF-TCA-01 con el catálogo vacío y la columna «Canchas».
- Modificar y eliminar tipos (HU16 y HU17) y sus botones.
- La barra superior y su menú (HU4).
