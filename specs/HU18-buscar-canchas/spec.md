# HU18 · Buscar canchas cercanas

**Estado:** Implementada (backend, 24-nov-2026) · Implementada (pantalla, 9-dic-2026) · **HU:** [HU18](../../docs/historias/HU18.md) · **Módulos:** Escenarios y canchas (`co.edu.uco.canchaya.escenarios`), que hace la búsqueda, y Reservas (`co.edu.uco.canchaya.reservas`), que solo dice qué canchas tienen una reserva confirmada en la franja pedida

## Fuentes

- Dominio: [Cancha](../../docs/dominio/cancha.md), `publicarEnBusqueda` (políticas 7 y 11, RN-04); [HorarioRecurrente](../../docs/dominio/horariorecurrente.md), `calcularFranjas` (políticas 10 a 12); [Escenario](../../docs/dominio/escenario.md) (latitud, longitud, ciudad y calificación promedio, D05); [Departamento](../../docs/dominio/departamento.md) y [Ciudad](../../docs/dominio/ciudad.md).
- Mensajes ([mensajes.md](../../docs/especificacion/mensajes.md)): `INF-ESC-01`, `INF-ESC-03`, `ERR-HOR-10` y `ERR-GEN-04`. `ERR-GEN-01` y `ERR-GEN-02` para datos incompletos o ilegibles (convención general).
- Parámetros ([parametros.md](../../docs/especificacion/parametros.md)), todos **Definidos**: PAR-ESC-04 (radio por defecto, 5 km), PAR-ESC-05 (radio máximo, 30 km), PAR-ESC-06 (radio mínimo, 1 km) y PAR-RES-01 (ventana de 30 días). También PAR-GEN-01 (America/Bogota) y PAR-HOR-01 (franja de 1 hora).
- Aspectos generales: AG-09 (búsqueda vacía con mensaje INF), AG-11 (buscar no exige sesión), AG-14 (no se muestran identificadores ni estados), AG-17 (hora del servidor), AG-19 (precios) y AG-20 (calificación con un decimal y ausente si no hay reseñas).
- Decisiones: D05 (promedio al consultar), D11 y D26 (radio de 1 a 30 km, 5 por defecto; sin ubicación se busca por ciudad), D08 (patrón del puerto que define Escenarios e implementa Reservas), D16 (solo Antioquia), D27 (zona horaria) y D39 (paquetes).
- Diseño: `Cancha.publicarEnBusqueda(Escenario, boolean escenarioTieneHorarios)` y `HorarioRecurrente.calcularFranjas` en [clases.md](../../docs/diseno/clases.md); en [componentes.md](../../docs/diseno/componentes.md), «Escenarios y canchas … fotos y búsqueda por radio»; en el [modelo entidad-relación](../../docs/diseno/entidad-relacion.md), la columna generada `escenario.ubicacion GEOGRAPHY(POINT, 4326)` con su índice espacial `ix_escenario_ubicacion` (ya está en `V1__estructura_inicial.sql`).
- Especificaciones que se reutilizan: [HU19](../HU19-perfil-escenario/spec.md) (`publicarEnBusqueda`, `ConsultaCalificaciones`) y [HU20](../HU20-consultar-disponibilidad/spec.md) (`calcularFranjas`, `Franja`, `RepositorioBloqueos`, ventana inclusiva hoy ≤ fecha ≤ hoy + 30).

## Qué se construye

Un servicio público, sin sesión, que devuelve las canchas publicables (RN-04) que cumplen los filtros que lleguen: cercanía a un punto (con radio), departamento, ciudad, tipo de cancha y, si se indican fecha y hora, que la franja de esa hora esté libre. Si llega la ubicación del jugador, cada resultado trae su distancia y la lista va de la más cercana a la más lejana. Pedir el permiso de ubicación al navegador, el mapa, el control del radio y la navegación al perfil (CA8) son de la pantalla; el backend le entrega el radio mínimo, máximo y por defecto, y las fechas mínima y máxima, para que no los escriba fijos.

La búsqueda la hace **Escenarios**, como dice `componentes.md`: allí están las canchas, los escenarios, los horarios y los bloqueos. Lo único que no tiene son las reservas. Para no depender de Reservas (tabla de módulos de `AGENTS.md`), Escenarios define un puerto de salida que Reservas implementa, igual que `ConsultaReservasFuturas` (D08). Ver P1.

## Contrato del servicio

`GET /api/canchas/busqueda` · **público** (se agrega a `ConfiguracionSeguridad` con `permitAll`, solo GET, AG-11)

Parámetros de consulta, todos opcionales:

| Parámetro | Formato | Regla |
|---|---|---|
| `latitud`, `longitud` | Decimal | Van juntos: si llega uno sin el otro, `ERR-GEN-01` del que falta. Latitud de -90 a 90 y longitud de -180 a 180 (`ERR-GEN-04`) |
| `radioKm` | Entero (P4) | De PAR-ESC-06 a PAR-ESC-05 (1 a 30), si no `ERR-GEN-04` (CA11). Sin radio se usa PAR-ESC-04, 5 km (CA10). Sin ubicación no filtra (P3) |
| `departamentoId` | UUID | CA3 |
| `ciudadId` | UUID | CA3. Si no es del departamento enviado, no hay resultados (`INF-ESC-01`), sin error |
| `tipoCanchaId` | UUID | CA4 |
| `fecha` | `aaaa-mm-dd` | Hoy ≤ fecha ≤ hoy + PAR-RES-01, si no `ERR-HOR-10` (CA6). Sin `hora`: salen las canchas con al menos una franja libre ese día (P2) |
| `hora` | `hh:mm`, en punto | Exige `fecha` (`ERR-GEN-01` de fecha). Minutos distintos de 00: `ERR-GEN-02` (P5). Con `fecha`: salen las canchas con libre la franja que empieza a esa hora (CA5) |

Respuesta `200`:

```json
{
  "resultados": [
    {
      "escenarioId": "uuid",
      "nombreEscenario": "Canchas La 70",
      "latitud": 6.155123,
      "longitud": -75.374456,
      "canchaId": "uuid",
      "nombreCancha": "Cancha 1",
      "tipoCancha": "Fútbol 5",
      "precioHora": 80000.00,
      "distanciaKm": 2.4,
      "calificacionPromedio": null
    }
  ],
  "radioKm": 5,
  "radioMinimoKm": 1,
  "radioMaximoKm": 30,
  "fechaMinima": "2026-11-22",
  "fechaMaxima": "2026-12-22",
  "codigo": null,
  "mensaje": null
}
```

- Un resultado por cancha. `escenarioId` sirve para ir al perfil del escenario (CA8, HU19); los identificadores no se muestran en la pantalla (AG-14).
- `latitud` y `longitud` del escenario, para el marcador de cada escenario en el mapa del prototipo «11 Búsqueda de canchas» (P9). El círculo del radio lo dibuja la pantalla con el punto del jugador y `radioKm`.
- Con ubicación: ordenados por distancia, y a igual distancia por nombre del escenario y de la cancha (CA1). `distanciaKm` va con un decimal y `radioKm` es el radio aplicado.
- Sin ubicación: `distanciaKm` y `radioKm` son `null` y el orden es por nombre del escenario y de la cancha (CA2).
- `calificacionPromedio` sale de `ConsultaCalificaciones` (HU19): por ahora siempre `null`, nunca `0` (AG-20, D05).
- Nunca se devuelven estados, el administrador ni el celular.
- Códigos informativos (P6): sin resultados → `INF-ESC-01` (CA7); con resultados y sin ubicación → `INF-ESC-03` (CA2); con resultados y con ubicación → `null`.

| HTTP | Código | Cuándo |
|---|---|---|
| 200 | —, `INF-ESC-01` o `INF-ESC-03` | La búsqueda se ejecutó |
| 400 | `ERR-GEN-04` | Radio fuera de 1 a 30 km (CA11), o latitud o longitud fuera de rango. Se agrega `ERR-GEN-04 → 400` en `ManejadorErrores` (también `ERR-GEN-01` y `ERR-GEN-02`), igual que los de la validación de datos |
| 400 | `ERR-GEN-01` | Llega `latitud` sin `longitud` (o al revés), o `hora` sin `fecha` |
| 400 | `ERR-GEN-02` | `hora` no está en punto (P5) |
| 400 | `ERR-GEN-07` | Un UUID, una fecha o una hora que no se pueden leer (ya lo maneja `ManejadorErrores`) |
| 422 | `ERR-HOR-10` | Fecha anterior a hoy o posterior a hoy + 30 (CA6; por defecto en `ManejadorErrores`) |

Orden de las validaciones, todas **antes** de consultar la base (CA6 y CA11: «no se ejecuta la búsqueda»): datos completos y legibles → radio y coordenadas → fecha.

## Diseño por capas

### Dominio (`escenarios.domain`)

| Pieza | Cambio | Política |
|---|---|---|
| `Cancha.publicarEnBusqueda` | Ya existe (HU19). Se reutiliza sin cambios | Política 11 (RN-04) |
| `HorarioRecurrente.validarFechaConsultable(fecha, ahora, ventanaReservaDias)` | **Nuevo**, estático. Sale de `calcularFranjas`, que lo sigue llamando. Hace falta porque CA6 exige rechazar la fecha aunque no haya ninguna cancha candidata, y sin candidatas `calcularFranjas` nunca se llamaría | Política 10 (RN-11) |
| `HorarioRecurrente.calcularFranjas` | Ya existe (HU20). Se usa por escenario para saber qué franjas del día están dentro del horario y no han empezado | Políticas 11 y 12 |
| `Franja.seCruzaCon` | Ya existe (HU20). Dice si una reserva o un bloqueo ocupa la franja | Política 11 de HorarioRecurrente |

No se crea un objeto de dominio «Búsqueda»: el modelo enriquecido no lo tiene. El radio y las coordenadas del jugador son validaciones de datos de entrada (ERR-GEN), no políticas de un objeto.

### Puertos de Escenarios

| Pieza | Paquete | Qué hace |
|---|---|---|
| `BuscarCanchas` (nuevo), con los records `CriteriosBusqueda` y `ResultadoBusqueda` (lista de `CanchaEncontrada`, radio aplicado y límites) | `application.port.in` | Contrato del caso de uso |
| `RepositorioBusquedaCanchas` (nuevo) | `application.port.out` | `List<Candidata> buscar(FiltroBusqueda)`: canchas con su escenario, filtradas por punto y radio (`ST_DWithin`), departamento, ciudad y tipo, con la distancia en metros (`ST_Distance`) si hay punto. `Candidata` trae lo necesario para reconstruir `Cancha` y `Escenario` (sin fotos) y el nombre del tipo (P7) |
| `ConsultaFranjasOcupadas` (nuevo, P1) | `application.port.out` | `Map<UUID, List<RangoOcupado>> confirmadasDelDia(Collection<UUID> canchaIds, LocalDate fecha)`: las horas de las reservas CONFIRMADAS de esas canchas en la fecha, por cancha, sin el jugador. La define Escenarios y la implementa Reservas. Devuelve las horas y no solo «ocupada sí o no» porque con fecha sin hora hay que revisar todas las franjas del día (P2) |
| `RepositorioBloqueos.rangosDelDia(Collection<UUID> canchaIds, LocalDate fecha)` | `application.port.out` (ya existe) | Sobrecarga nueva del método de HU20: los bloqueos de varias canchas en una sola consulta, por cancha |
| `RepositorioHorarios.buscarPorEscenarios(Collection<UUID> escenarioIds)` | `application.port.out` (ya existe) | Método nuevo: los horarios de varios escenarios en una sola consulta, para no hacer una por escenario |
| `ConsultaCalificaciones` | `application.port.out` (ya existe, HU19) | Se reutiliza por escenario |

### Caso de uso: `escenarios.application.usecase.BuscarCanchasCasoUso`

Solo lee, sin transacción de escritura. Pasos de `ejecutar(criterios)`:

1. Radio: si no llega, PAR-ESC-04; si está fuera de PAR-ESC-06 a PAR-ESC-05 → `ERR-GEN-04` con `radio de búsqueda`, 1 y 30 (CA10, CA11). Coordenadas fuera de rango → `ERR-GEN-04`.
2. Si hay `fecha`: `HorarioRecurrente.validarFechaConsultable(fecha, ahora, PAR-RES-01)` → `ERR-HOR-10` (CA6).
3. `repositorioBusqueda.buscar(...)`: candidatas por ubicación, radio, departamento, ciudad y tipo (CA1, CA3, CA4).
4. `repositorioHorarios.buscarPorEscenarios` y, para cada candidata, `cancha.publicarEnBusqueda(escenario, escenarioTieneHorarios)`; las que no cumplen se quitan (RN-04, P7). Aquí se usan todos los horarios del escenario, no solo los del día: RN-04 pide «al menos un horario».
5. Si hay `fecha` (CA5, P2): `consultaFranjasOcupadas.confirmadasDelDia(...)` y `repositorioBloqueos.rangosDelDia(...)`, cada una en una sola llamada con todas las canchas que quedan. Para cada cancha, sus franjas son `HorarioRecurrente.calcularFranjas(horariosDelEscenario, fecha, ahora, PAR-RES-01)`; si hay `hora`, solo la que empieza a esa hora. Una franja está libre si ninguna reserva ni bloqueo de la cancha se cruza con ella (`Franja.seCruzaCon`). La cancha se queda si tiene al menos una franja libre.
6. `calificacionPromedio` por escenario con `ConsultaCalificaciones` y `Escenario.calcularCalificacionPromedio` (HU19).
7. El orden ya viene de la base (paso 3). El controlador agrega `INF-ESC-01` o `INF-ESC-03` (P6), igual que `INF-HOR-01` en HU20.

### Persistencia

| Pieza | Módulo | Qué hace |
|---|---|---|
| `RepositorioBusquedaCanchasJdbc` | Escenarios (`infrastructure.persistence`) | SQL con PostGIS: `ST_DWithin(e.ubicacion, ST_MakePoint(:lng, :lat)::geography, :radioMetros)` (usa `ix_escenario_ubicacion`) y `ST_Distance` para ordenar. Join con `ciudad` para el departamento y con `tipo_cancha` para el nombre. JDBC, como `RepositorioBloqueosJdbc`, porque es una consulta de lectura con funciones de PostGIS que JPA no mapea |
| `RepositorioBloqueosJdbc.rangosDelDia(canchaIds, fecha)` | Escenarios | `select cancha_id, hora_inicio, hora_fin from bloqueo where cancha_id in (:ids) and fecha = :fecha`, solo las horas (P5 de HU20) |
| `RepositorioHorariosJpa.buscarPorEscenarios(escenarioIds)` | Escenarios | Todos los horarios de varios escenarios en una consulta. Sirven para RN-04 («al menos un horario») y, filtrados por día dentro de `calcularFranjas`, para las franjas. |
| `ConsultaFranjasOcupadasCasoUso` (implementa el puerto de Escenarios) y `RepositorioReservas.confirmadasDeCanchasEnFecha(canchaIds, fecha)` | Reservas (`application.usecase` y `infrastructure.persistence`) | Solo reservas CONFIRMADAS, usando `ix_reserva_cancha_fecha`. Mismo patrón que `ConsultaReservasFuturasCasoUso` (D08) |

Sin migraciones: `escenario.ubicacion` y su índice ya existen en V1.

### Configuración y REST

| Pieza | Qué hace |
|---|---|
| `application.properties` | PAR-ESC-04 a PAR-ESC-06: `canchaya.escenario.radio-busqueda-defecto-km=${PAR_ESC_04:5}`, `…-maximo-km=${PAR_ESC_05:30}` y `…-minimo-km=${PAR_ESC_06:1}`. PAR-RES-01 ya existe (`canchaya.reserva.ventana-dias`). Las variables se agregan a la tabla de `projects/api/AGENTS.md` |
| `escenarios.infrastructure.rest.BusquedaCanchasController` y `RespuestaBusquedaCanchas` | `GET /api/canchas/busqueda`. Un controlador propio para no mezclar lo público con `CanchaController`, que es del propietario |
| `ConfiguracionSeguridad` | `GET /api/canchas/busqueda` público. También `GET /api/departamentos/**` y `GET /api/tipos-cancha`, que hoy exigen sesión y sin ellos un visitante no puede llenar los filtros (CA9, P8) |
| `ManejadorErrores` | `ERR-GEN-01`, `ERR-GEN-02` y `ERR-GEN-04 → 400`, para que respondan igual que los de la validación de datos. Ningún otro caso de uso los lanza, así que no cambia otras HU. El texto de `ERR-GEN-04` ya recibe `{minimo}` y `{maximo}` como parámetros de la `ReglaNegocioException` |
| `catalogo-mensajes.properties` | `INF-ESC-01`, `INF-ESC-03`, los nombres de campo `campo.radioKm` y `campo.hora` y el formato esperado `formato.hora` para `ERR-GEN-02`. `campo.fecha`, `campo.latitud`, `campo.longitud`, `ERR-GEN-04` y `ERR-HOR-10` ya estaban |

### Arquitectura

`ArquitecturaTest` ya permite que Reservas implemente un puerto de Escenarios (lo hace con `ConsultaReservasFuturas`) y prohíbe que Escenarios use Reservas, así que **no hay que cambiarla**.

## Spike de PostGIS

La HU pide un spike antes de implementar. Va como T1: una prueba con Testcontainers (`postgis/postgis:16-3.4`, la misma imagen de las demás pruebas) que guarda escenarios con coordenadas conocidas de Antioquia y confirma que:

1. `ST_DWithin` con `geography` mide en metros sobre la Tierra (no en grados) y respeta el borde del radio.
2. `ST_Distance` ordena bien y da una distancia razonable contra un valor calculado aparte (por ejemplo, Medellín – Rionegro).
3. La columna generada `ubicacion` se llena sola al guardar latitud y longitud.

Si el spike muestra algo distinto, se corrige esta especificación antes de seguir.

## Pantalla

El backend no cambia: el contrato es el del código real, [BusquedaCanchasController.java](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/BusquedaCanchasController.java) y [RespuestaBusquedaCanchas.java](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/RespuestaBusquedaCanchas.java), y coincide con la sección «Contrato del servicio». Los selectores usan `GET /api/departamentos`, `GET /api/departamentos/{id}/ciudades` y `GET /api/tipos-cancha`, públicos desde P8.

- **Prototipo:** «11 Búsqueda de canchas». Título «Buscar canchas» y el apoyo «Canchas disponibles de escenarios activos, con horario y precio publicados.».
  - **Computador:** tres columnas. A la izquierda, la tarjeta de filtros: «Ubicación» con dos botones («Cerca de mí» y «Por ciudad»), «Radio de búsqueda» (deslizador con el valor en km y la ayuda «Entre {mínimo} y {máximo} km.»), «Departamento», «Ciudad», «Tipo de cancha», «Fecha» y «Hora», la ayuda «Si no indica fecha y hora, no se filtra por disponibilidad.» y el botón «Buscar» (P-P1, que el prototipo no tiene). En el centro, el conteo («6 canchas encontradas a 5 km o menos») y una tarjeta por resultado. A la derecha, el mapa.
  - **Celular:** una columna. Los filtros quedan ocultos detrás del botón «Mostrar filtros» (al abrirlos dice «Ocultar filtros»; «Buscar» también los cierra, P-P1), luego el conteo y las tarjetas. El mapa no se muestra, como en el prototipo.
  - **Tarjeta de resultado:** nombre del escenario, la calificación con estrella (solo si llega, P-P5; no se muestra INF-RSE-01, que es del perfil de HU19), «{cancha} · {tipo}», la distancia «a 1,2 km» (solo si llega, CA1), el precio «$ 80.000 / hora» y el botón «Ver escenario» (CA8).
  - Los rótulos, las ayudas y el conteo son textos de la interfaz, no mensajes del catálogo, y van en la plantilla, como en HU5 a HU7. Los números del conteo y de las ayudas salen de la respuesta.
  - **No se construye:** la foto y la ciudad de cada tarjeta, porque la respuesta no las trae (P-P2); la etiqueta «HU18 · BÚSQUEDA DE CANCHAS», el pie de página y la barra superior con «Buscar canchas», «Iniciar sesión» y «Crear cuenta» (HU4).
- **Ruta:** `/canchas`, que ya existe con `PaginaPendiente` y es la página de inicio del jugador (HU2). Pasa a `loadComponent` con la pantalla nueva y **sin** `sesionGuard` (CA9, AG-11). Para CA8 se agrega `/escenarios/:escenarioId`, también pública, con `PaginaPendiente` hasta que exista la pantalla de HU19 (P-P3). Es la misma ruta, con el mismo parámetro, que crea la rama `feat/HU19-pantalla-perfil-escenario` (P7 de HU19): la rama que se una de segunda tendrá un conflicto en `app.routes.ts`, y al resolverlo debe quedar el componente real de HU19, no `PaginaPendiente`. HU19 se unió primero (#49): al unir `main` en esta rama (9-dic-2026), `/escenarios/:escenarioId` quedó con `PerfilEscenario`, y la prueba de CA8 en `app.routes.spec.ts` ahora lo verifica.
- **Componentes y servicios:**
  - `escenarios/busqueda-canchas/busqueda-canchas.ts` (+ `.html`, `.scss`, `.spec.ts`): componente standalone con el formulario reactivo de filtros, el conteo y las tarjetas. Angular Material `MatButtonToggle`, `MatSlider`, `MatFormField`, `MatSelect`, `MatButton` y `MatIcon`.
  - `escenarios/busqueda-canchas.service.ts`: `buscar(filtros)` arma los `HttpParams` solo con los filtros que tienen valor y devuelve `RespuestaBusquedaCanchas` tipada. Como un `@Service` de Spring que envuelve un cliente HTTP.
  - `escenarios/mapa-busqueda/mapa-busqueda.ts` (+ `.scss`, `.spec.ts`): mapa de Leaflet con OpenStreetMap (D31), igual que `mapa-ubicacion` de HU5. Recibe el punto del jugador, el radio aplicado y los resultados; dibuja el punto, el círculo del radio (si llegó `radioKm`) y un marcador por escenario (no por cancha) con su nombre, y encuadra todo. El nombre va como texto (`textContent`) y no como HTML, porque Leaflet pondría un texto suelto con `innerHTML` y el nombre lo escribe el administrador del escenario. Se crea solo desde 960 px de ancho (`BreakpointObserver` del CDK): de 960 a 1199 px va encima de los resultados y desde 1200 px a la derecha, como en el prototipo. Solo muestra: no decide nada. La dirección de las teselas sale de `environment.mapas` (regla 6). Se reutiliza el ícono de círculo de `mapa-ubicacion`, sin imágenes de Leaflet.
  - Se reutilizan `ubicacion/ubicacion.service.ts` (departamentos y ciudades, que ya decía que lo usaría HU18), `CanchasService.tiposCancha()` (HU6), `MensajesService` y `mensajeDeError` de `core/errores-formulario.ts` (el `mensaje` del backend tal como llega, o ERR-GEN-07).
  - La ubicación del navegador se pide con `navigator.geolocation.getCurrentPosition` dentro de un servicio pequeño, `escenarios/ubicacion-jugador.service.ts`, para poder reemplazarlo en las pruebas (como un `@Bean` que se cambia por un doble).
- **Al abrir:**
  1. Se piden los departamentos y los tipos de cancha. Si alguno falla, su `mensaje` (o ERR-GEN-07) va en el aviso, pero la búsqueda funciona igual con los demás filtros.
  2. El modo «Cerca de mí» queda elegido y se pide la ubicación al navegador (restricción de diseño de la HU).
     - Si la da: se busca con `latitud` y `longitud` y **sin** `radioKm`, para que el backend use su radio por defecto (CA10, PAR-ESC-04). El deslizador toma el `radioKm` que responde.
     - Si la niega, el navegador no la tiene o no responde: el modo pasa a «Por ciudad», el deslizador se deshabilita y se busca sin ubicación (CA2). El backend responde INF-ESC-03 si hay resultados (P6).
  3. La primera respuesta trae `radioMinimoKm`, `radioMaximoKm`, `fechaMinima` y `fechaMaxima`, que fijan los límites del deslizador y las fechas de la lista: la pantalla no escribe 1, 30, 5 ni 30 días (regla 7). Mientras no llegue la primera respuesta (o su error), los filtros quedan deshabilitados, y «Buscar» también mientras se espera la ubicación o una respuesta. El deslizador y las fechas solo aparecen con los límites: si la primera búsqueda falla, se puede buscar con los demás filtros. El deslizador se dibuja cuando llegan los límites, porque antes recortaría el radio a un máximo provisional.
- **Filtros** (todos opcionales, se combinan). Elegir un filtro no busca: la búsqueda sale al pulsar «Buscar» (P-P1), además de la automática al abrir:

  | Filtro | Control | Opciones y reglas que solo guían (AC-03.1) |
  |---|---|---|
  | Ubicación | «Cerca de mí» / «Por ciudad» | «Cerca de mí» vuelve a pedir la ubicación al navegador; si la niega, vuelve a «Por ciudad». «Por ciudad» no envía `latitud`, `longitud` ni `radioKm` |
  | Radio de búsqueda | Deslizador de `radioMinimoKm` a `radioMaximoKm`, de 1 en 1, con el valor al lado, que no se puede editar (P-P4) | Solo con «Cerca de mí». No se puede elegir un valor fuera del rango ni con decimales (P-P4), así que la pantalla no muestra ERR-GEN-04: si el backend lo responde, va en el aviso (CA11) |
  | Departamento | Lista con «Todos los departamentos» | Al cambiarlo se piden sus ciudades y se limpia la ciudad (CA3) |
  | Ciudad | Lista con «Cualquier ciudad» | Deshabilitada hasta elegir un departamento (CA3) |
  | Tipo de cancha | Lista con «Todos los tipos» | El `nombre` de cada tipo; se envía su `id` (CA4) |
  | Fecha | Lista con «Cualquiera» y los días de `fechaMinima` a `fechaMaxima` («mié 10 dic») | Los días salen de la respuesta, no del reloj del dispositivo (AG-17, D27). Son días del calendario, no instantes: la etiqueta se arma desde el texto `aaaa-mm-dd` con la zona `'UTC'` fija en esa llamada, y al backend se envía el mismo texto que llegó, sin pasarlo por `Date` (P-P6). Al quitar la fecha se quita la hora (CA5) |
  | Hora | Lista con «Cualquiera» y las horas en punto de 00:00 a 23:00 | Deshabilitada hasta elegir una fecha, como en el prototipo, porque `hora` exige `fecha`. Las horas se arman con un ciclo de horas en punto, como en HU7 (P3 de HU7). La pantalla no decide qué horas están libres: lo decide el backend (CA5, RT-01) |

- **Respuestas de `GET /api/canchas/busqueda`:**
  - `200`: se reemplazan los resultados, en el orden en que llegan (el orden lo decide el backend, CA1 y CA2). El conteo dice «{n} canchas encontradas» (o «1 cancha encontrada») y, si llegó `radioKm`, agrega «a {radioKm} km o menos». Si llega `mensaje` (INF-ESC-01 o INF-ESC-03) se muestra tal como llega en un aviso informativo encima de los resultados (CA2, CA7, AG-09). Precio con el mismo formato de HU6 (`currency: 'COP' : 'symbol-narrow' : '1.0-0'`), distancia y calificación con un decimal (`number: '1.1-1'`, «1,2» por `LOCALE_ID` es-CO, AG-20).
  - `400` (ERR-GEN-01, 02, 04 o 07) y `422` (ERR-HOR-10): el `mensaje` en el aviso de error, y los resultados anteriores se quitan para no mostrar unos que no corresponden a los filtros (CA6, CA11). Los filtros elegidos se conservan (AG-04).
  - Sin `RespuestaError` (sin conexión o 500): `mensajes.texto('ERR-GEN-07')` (AG-10).
  - Mientras espera, el botón «Buscar» queda deshabilitado; si se lanza otra búsqueda antes de que llegue la anterior, la anterior se descarta (`switchMap`), para que no la pise una respuesta vieja.
- **CA8:** «Ver escenario» es un enlace (`routerLink`) a `/escenarios/{escenarioId}`. El `escenarioId` va en la dirección, pero no se muestra en la pantalla (AG-14).
- **CA en la pantalla:** filas «Pantalla» de la tabla siguiente, con `HttpTestingController` en lugar del backend y un doble de `UbicacionJugadorService`.

## Criterios de aceptación → pruebas

Clases de prueba: **Dom** = `HorarioRecurrenteValidarFechaConsultableTest`; **CU** = `BuscarCanchasCasoUsoTest` (dobles en memoria); **Spike** = `BusquedaPostgisSpikeTest`; **Per** = `BusquedaCanchasPersistenciaTest` (`@DataJpaTest` con PostGIS real); **Res** = `ConsultaFranjasOcupadasPersistenciaTest` (Reservas); **REST** = `BusquedaCanchasControllerTest`; **P2P** = `BusquedaCanchasPuntaAPuntaTest` (aplicación completa, sin token, reloj real); **Conf** = `ParametrosBusquedaTest`; **Cat** = `CatalogoMensajesTest`.

| CA | Qué se verifica | Pruebas | Clase |
|---|---|---|---|
| CA1 | Spike: columna generada, `ST_Distance` en metros (Rionegro – Medellín, unos 24 km), borde del radio y radio en metros y no en grados | `spike_columnaGenerada_seLlenaYSeRecalcula`, `spike_distancia_enMetrosSobreLaTierra`, `spike_radio_respetaElBordeEnMetros`, `spike_radio_noEsEnGrados` | Spike |
| CA1 | Dentro del radio, de la más cercana a la más lejana (nombres al revés de la distancia), con su distancia; borde del radio | `ca1ConUbicacion_dentroDelRadioYOrdenadasPorDistancia`, `ca1ElRadioRespetaElBorde` | Per |
| CA1 | Distancia en km con un decimal, radio aplicado y filtro en metros | `ca1ConUbicacion_dentroDelRadioYOrdenadasPorDistancia` | CU |
| CA1, CA8, P9 | Cada resultado trae `escenarioId` (para ir al perfil, HU19), nombre, coordenadas del escenario, cancha, tipo, precio, distancia y calificación | `ca1CadaResultadoTraeLoQueMuestraLaPantalla` (CU), `CA1_conUbicacion_devuelveResultadosConDistancia` (REST) | CU + REST |
| CA1 (RN-04, P7) | No salen la cancha INACTIVA, el escenario INACTIVO ni el escenario sin horarios; un horario de cualquier día basta; la base no filtra por estado | `ca1SoloCanchasQueCumplenRN04`, `ca1UnHorarioDeOtroDiaBastaParaPublicar` (CU), `p7NoFiltraPorEstado_reconstruyeCanchaYEscenario` (Per) | CU + Per |
| CA1 (D05) | Calificación vacía sin reseñas, nunca cero; con reseñas, un decimal | `ca1CalificacionPromedioDelEscenario` | CU |
| CA1, CA9, CA10 | Sin token, con ubicación y sin radio: 5 km, orden por distancia; con 10 km salen los dos | `CA1_CA9_CA10_sinSesionConUbicacionOrdenadasPorDistanciaYRadioPorDefecto` | P2P |
| CA2 | Sin ubicación: sin radio ni distancia, orden por nombre | `ca2SinUbicacion_sinDistanciaYOrdenadasPorNombre` (CU y Per) | CU + Per |
| CA2 (P6) | Sin ubicación y con resultados: `INF-ESC-03` | `CA2_sinUbicacion_INF_ESC_03_sinOrdenarPorDistancia` (REST), `CA2_CA3_sinUbicacionPorDepartamento_INF_ESC_03` (P2P) | REST + P2P |
| CA2 | `latitud` sin `longitud` (o al revés) → 400 con `ERR-GEN-01`; coordenadas fuera de rango → `ERR-GEN-04` | `ca2LatitudSinLongitud_ERR_GEN_01`, `coordenadasFueraDeRango_ERR_GEN_04` (CU), `CA2_latitudSinLongitud_ERR_GEN_01` (REST) | CU + REST |
| CA3, CA4 | Departamento, ciudad (también de otro departamento) y tipo; los filtros se combinan | `ca3PorDepartamentoYCiudad_soloLosDeAhi`, `ca4PorTipo_soloLasDeEseTipo`, `losFiltrosSeCombinan` (Per); `ca3Ca4LosFiltrosLleganAlRepositorio` y las de CA3 y CA4 (CU) | Per + CU |
| CA5 | Fecha y hora: no salen la cancha con reserva CONFIRMADA ni la bloqueada ni la de un escenario que no atiende a esa hora; la de la CANCELADA sí | `ca5FechaYHora_soloConLaFranjaLibre` (CU), `CA5_fechaYHora_soloConLaFranjaLibre` (P2P) | CU + P2P |
| CA5 (P2) | Solo fecha: sale la cancha con al menos una franja libre; no la que está llena ni la de un escenario que no atiende ese día | `ca5SoloFecha_alMenosUnaFranjaLibre` (CU), `CA5_fechaYHora_soloConLaFranjaLibre` (P2P) | CU + P2P |
| CA5 (pol. 12) | Hoy, una franja que ya empezó no sale | `ca5HoyHoraQueYaEmpezo_noSale` | CU |
| CA5 | Sin fecha ni hora no se filtra ni se consultan reservas | `ca5SinFechaNiHora_noFiltraPorDisponibilidad` | CU |
| CA5 (P5) | `hora` sin `fecha` → `ERR-GEN-01`; `14:30` → `ERR-GEN-02` con el formato esperado; ambos 400 | `ca5HoraSinFecha_ERR_GEN_01`, `ca5HoraNoEnPunto_ERR_GEN_02` (CU), `CA5_horaSinFecha_ERR_GEN_01`, `CA5_horaNoEnPunto_ERR_GEN_02` (REST) | CU + REST |
| CA5 | Bloqueos de varias canchas por cancha y fecha; horarios de varios escenarios | `ca5LosBloqueosDeVariasCanchasPorCancha`, `losHorariosDeVariosEscenarios` | Per |
| CA5 (P1) | Reservas: solo las CONFIRMADAS de esas canchas en esa fecha, por cancha; sin canchas no consulta | `ca5SoloConfirmadasDeLaFecha`, `sinCanchas_mapaVacio` | Res |
| CA6 | Ayer y hoy + 31 → `ERR-HOR-10`; hoy y hoy + 30 se aceptan; la ventana sale de PAR-RES-01; `calcularFranjas` usa la misma validación | `ca6FechaFueraDeLaVentana_ErrHor10`, `ca6BordesDeLaVentana_seAceptan`, `ca6LaVentanaSaleDelParametro`, `ca6CalcularFranjasUsaLaMismaValidacion` | Dom |
| CA6 | Se rechaza antes de buscar, aunque no haya canchas; la respuesta trae `fechaMinima` y `fechaMaxima` | `ca6FechaFueraDeVentana_ERR_HOR_10`, `ca6LaRespuestaTraeLasFechasMinimaYMaxima` | CU |
| CA6 | 422 con `ERR-HOR-10` | `CA6_fechaFueraDeVentana_422_ERR_HOR_10` (REST y P2P) | REST + P2P |
| CA7 | Sin resultados → `[]` e `INF-ESC-01`, que gana sobre `INF-ESC-03` (P6) | `ca7SinResultados_listaVacia` (CU), `CA7_sinResultados_INF_ESC_01` (REST y P2P) | CU + REST + P2P |
| CA9 | Sin token → 200; solo el GET es público | `CA9_sinSesion_200_soloElGet` (REST) y la de CA1, CA9 y CA10 (P2P) | REST + P2P |
| CA9 (P8) | `GET /api/departamentos`, sus ciudades y `GET /api/tipos-cancha` responden sin token (sin las rutas públicas, 401) | `CA9_filtrosSinSesion_200` | P2P |
| CA10 | Con ubicación y sin radio: 5 km; el escenario a 7 km no sale | `ca10SinRadio_usaElRadioPorDefecto` | CU |
| CA11 | Radio 0, 31, 100 y -5 → `ERR-GEN-04` con 1 y 30, también sin ubicación (P3); 1 y 30 se aceptan | `ca11RadioFueraDeRango_ERR_GEN_04`, `ca11BordesDelRadio_seAceptan`, `p3RadioSinUbicacion_noFiltra` | CU |
| CA11 | 400 con «El valor de radio de búsqueda debe estar entre 1 y 30.» | `CA11_radioFueraDeRango_ERR_GEN_04` (REST y P2P), `hu18ArmaErrGen04ConElCampoYLosLimitesDelRadio` (Cat) | REST + P2P + Cat |
| P4 | Radio `2.5`, UUID, fecha u hora ilegibles → 400 con `ERR-GEN-07`, sin buscar | `datosIlegibles_400_ERR_GEN_07` | REST |
| Regla 7 | PAR-ESC-04 a 06 salen de `application.properties` (5, 30 y 1) y sus variables los cambian; un máximo de 50 llega al caso de uso | `losValoresPorDefectoSonLosDelCatalogoDeParametros`, `lasVariablesDeEntornoCambianLosRadios` (Conf), `parametrosDeRadio_seLeenDeLaConfiguracion` (CU) | Conf + CU |
| Regla 6 | `INF-ESC-01`, `INF-ESC-03`, `ERR-HOR-10` y `ERR-GEN-04` están en el catálogo | `tieneLosCodigosQueCitaLaHu18` | Cat |
| AG-14 | La respuesta no expone estados ni datos del administrador | `respuesta_noExponeEstadosNiAdministrador` | REST |
| — | Los parámetros de la URL llegan completos al caso de uso | `losParametrosLleganAlCasoDeUso` | REST |

Pruebas de la pantalla (Vitest): **Svc** = `busqueda-canchas.service.spec.ts`; **Pant** = `busqueda-canchas.spec.ts`; **Mapa** = `mapa-busqueda.spec.ts`; **Rutas** = `app.routes.spec.ts`.

| CA | Qué se verifica en la pantalla | Prueba | Clase |
|---|---|---|---|
| CA1, CA10 | Solo envía los filtros con valor; con ubicación y sin radio no envía `radioKm` | `it('CA1 y CA10: envía la ubicación sin radio para que el backend use el de por defecto')` | Svc |
| CA1 | Con la ubicación permitida: busca con `latitud` y `longitud`, muestra las tarjetas en el orden de la respuesta, con «a 1,2 km», el precio y el conteo «a 5 km o menos» | `it('CA1 y CA10: con ubicación busca sin radio y muestra las canchas en el orden del backend con su distancia')` | Pant |
| CA1 | Al mover el radio y buscar, envía `radioKm` con el valor elegido; los límites del deslizador son los de la respuesta | `it('CA1: el radio elegido se envía y sus límites salen de la respuesta')` | Pant |
| CA1, P9 | Un marcador por escenario (aunque tenga varias canchas), el punto del jugador y el círculo del radio | `it('CA1: dibuja un marcador por escenario y el círculo del radio')` | Mapa |
| CA1 | El nombre del escenario va como texto, sin interpretar HTML | `it('CA1: el nombre del escenario va como texto, sin interpretar HTML')` | Mapa |
| CA2 | Sin ubicación, solo los escenarios: sin punto ni círculo | `it('CA2: sin la ubicación del jugador no hay punto ni círculo, solo los escenarios')` | Mapa |
| D31 | Sin resultados, el centro de `environment.mapas` y el crédito de OpenStreetMap; una búsqueda nueva reemplaza los marcadores | `it('D31: sin resultados abre en el centro de la configuración, con el crédito de OpenStreetMap')`, `it('una búsqueda nueva reemplaza los marcadores de la anterior')` | Mapa |
| CA1, CA2, AG-21 | En el computador el mapa recibe el punto, el radio y los resultados (con «Por ciudad», sin punto ni radio); en el celular no se crea | `it('CA1: en el computador el mapa recibe…')`, `it('CA2: «Por ciudad» no le pasa al mapa el punto del jugador')`, `it('AG-21: en el celular no se muestra el mapa, como en el prototipo')` | Pant |
| CA2 | Ubicación negada: modo «Por ciudad», radio deshabilitado, busca sin coordenadas y muestra INF-ESC-03 tal como llega, sin distancia | `it('CA2: sin permiso de ubicación busca sin coordenadas y muestra INF-ESC-03')` | Pant |
| CA3 | Al elegir departamento pide sus ciudades y la ciudad se habilita; envía `departamentoId` y `ciudadId`; al cambiar el departamento se limpia la ciudad | `it('CA3: filtra por departamento y ciudad')` | Pant |
| CA4 | Envía `tipoCanchaId` del tipo elegido | `it('CA4: filtra por tipo de cancha')` | Pant |
| CA5 | La hora está deshabilitada sin fecha; con las dos envía `fecha` y `hora` (la fecha, el mismo texto que llegó); las fechas de la lista van de `fechaMinima` a `fechaMaxima` | `it('CA5: envía la fecha y la hora elegidas')` | Pant |
| CA5, CA6 (P-P6) | `2026-12-10` se muestra como «jue 10 dic» y se envía igual con cualquier zona del dispositivo: una prueba con `TZ=America/Bogota` y otra con `TZ=Asia/Tokyo` (sin la zona `'UTC'` fija, en Bogotá sale «mié 9 dic») | `it('P-P6: el día del calendario no cambia con la zona horaria del dispositivo (<zona>)')` | Pant |
| CA6 | 422 con ERR-HOR-10: el mensaje tal como llega y sin resultados | `it('CA6: muestra ERR-HOR-10 del backend y quita los resultados')` | Pant |
| CA7 | Lista vacía con INF-ESC-01: el mensaje tal como llega y el conteo en 0 | `it('CA7: sin resultados muestra INF-ESC-01')` | Pant |
| CA8 | «Ver escenario» lleva a `/escenarios/{escenarioId}` sin mostrar el id | `it('CA8: Ver escenario lleva al perfil del escenario')` | Pant |
| CA8 | `/escenarios/:escenarioId` existe y no exige sesión | `it('CA8 de HU18: el perfil del escenario es público')` | Rutas |
| CA9 | `/canchas` no lleva `sesionGuard` y carga la búsqueda | `it('CA9 de HU18: la búsqueda de canchas no exige sesión')` | Rutas |
| CA11 | 400 con ERR-GEN-04: el mensaje tal como llega | `it('CA11: muestra ERR-GEN-04 del backend')` | Pant |
| AG-20 | Sin `calificacionPromedio` no se muestra la estrella; con ella, un decimal | `it('AG-20: la calificación solo se muestra si llega')` | Pant |
| AG-10 | Sin `RespuestaError`: ERR-GEN-07 del catálogo | `it('AG-10: sin respuesta del backend muestra ERR-GEN-07')` | Pant |
| P-P1 | Elegir un filtro no busca; solo «Buscar» | `it('P-P1: elegir un filtro no busca; solo «Buscar»')` | Pant |
| CA2 | «Por ciudad» no envía la ubicación ni el radio; «Cerca de mí» vuelve a pedirla y, si se niega, queda «Por ciudad» | `it('CA2: «Por ciudad» no envía la ubicación ni el radio, y «Cerca de mí» vuelve a pedirla')`, `it('CA2: sin permiso de ubicación queda «Por ciudad», con el radio deshabilitado')` | Pant |
| AG-21 | En el celular, «Mostrar filtros» abre el panel y «Buscar» lo cierra | `it('AG-21: en el celular «Mostrar filtros» abre el panel y «Buscar» lo cierra')` | Pant |
| — | Si no cargan los tipos de cancha, ERR-GEN-07 en los filtros y la búsqueda funciona igual | `it('si no se pueden cargar los tipos de cancha, avisa y la búsqueda funciona igual')` | Pant |

## Decisiones tomadas (24-nov-2026)

**P1 · La búsqueda queda en Escenarios.** Escenarios define el puerto de salida `ConsultaFranjasOcupadas`, que implementa Reservas, con el mismo patrón de `ConsultaReservasFuturas` (D08). La tabla de módulos no cambia y `ArquitecturaTest` ya lo permite. Conviene registrarlo en el Excel de decisiones y en `componentes.md`.

**P2 · Fecha sin hora.** Salen las canchas que tienen al menos una franja libre ese día. La fecha se valida igual con `ERR-HOR-10` (CA6). Por eso `ConsultaFranjasOcupadas` y `RepositorioBloqueos` devuelven las horas ocupadas del día por cancha, y no solo si una franja está ocupada.

**P3 · Radio sin ubicación.** Se valida igual (CA11) pero no filtra, y `radioKm` sale `null`.

**P4 · Radio entero** en km, de 1 a 30. Un valor como `2.5` responde `ERR-GEN-07`.

**P5 · Hora que no está en punto.** `14:30` responde `ERR-GEN-02` con el formato esperado «hh:00».

**P6 · Un solo código informativo.** Sin resultados gana `INF-ESC-01`; con resultados y sin ubicación, `INF-ESC-03`.

**P7 · RN-04 en el dominio.** El SQL filtra solo por ubicación, radio, departamento, ciudad y tipo, y la política 11 la decide `Cancha.publicarEnBusqueda` en el caso de uso, como en HU19.

**P8 · Selectores públicos.** `GET /api/departamentos`, `GET /api/departamentos/{id}/ciudades` y `GET /api/tipos-cancha` pasan a ser públicos (solo GET).

**P9 · Coordenadas en el resultado.** El prototipo «11 Búsqueda de canchas» muestra un mapa al lado de los resultados, con un marcador por escenario y el círculo del radio. Cada resultado trae la `latitud` y la `longitud` de su escenario.

## Preguntas abiertas

Ninguna.

## Decisiones de la pantalla (9-dic-2026)

**P-P1 · Botón «Buscar».** Los CA dicen «cuando… ejecute la búsqueda», que es una acción del jugador. Se busca sola solo al abrir; después, al pulsar «Buscar», que en el celular también cierra el panel de filtros. Así sale una petición por intención y no una por cada filtro que se toque. El prototipo no tiene el botón: se reporta.

**P-P2 · Sin foto ni ciudad en la tarjeta.** La HU no las pide y el servicio no las devuelve; agregarlas sería cambiar el backend sin un CA que lo exija (regla 5). Es la misma situación de P8 de HU19: las dos diferencias del prototipo se reportan juntas.

**P-P3 · «Ver escenario» lleva a `/escenarios/:escenarioId`**, pública, con `PaginaPendiente`. Coincide con P7 de HU19, que crea la misma ruta con la pantalla real: al resolver el conflicto de `app.routes.ts` queda el componente de HU19.

**P-P4 · Radio solo con el deslizador**, con el valor al lado sin poder editarlo. CA11 («Dado que se recibe una búsqueda») lo valida el backend y ya lo prueba con ERR-GEN-04; la pantalla muestra ese error en el aviso si llega. El prototipo muestra una caja que parece editable: se reporta.

**P-P5 · La estrella solo aparece si llega la calificación** (AG-20). Hoy el adaptador temporal de HU19 siempre la entrega vacía. En las tarjetas no se muestra INF-RSE-01, que es del perfil (CA2 de HU19).

**P-P6 · Días del calendario sin convertir de zona.** `fechaMinima` y `fechaMaxima` son días (`2026-12-10`), no instantes: `new Date('2026-12-10')` es la medianoche en UTC y, mostrada en Bogotá (UTC-5), sale el 9 de diciembre. Configurar `America/Bogota` en el `DatePipe` es justo lo que lo daña. Las etiquetas se arman desde el texto con la zona `'UTC'` fija en esa llamada, al backend se envía el mismo texto, y una prueba lo demuestra con dos zonas del dispositivo. El pendiente de `projects/web/AGENTS.md` se aclara: los días `aaaa-mm-dd` no se convierten de zona; `America/Bogota` aplica solo a fechas con hora.

## Pendientes en los Excel de origen

| Excel | Cambio | Estado |
|---|---|---|
| Diagrama de clases, hoja HorarioRecurrente | Agregar `validarFechaConsultable(fecha, ahora, ventanaReservaDias)` (política 10), que ahora usan `calcularFranjas` y la búsqueda | Pendiente |
| Decisiones y componentes | Puerto `ConsultaFranjasOcupadas`, que define Escenarios e implementa Reservas (P1) | Pendiente |
| Catálogo de mensajes, columna de las HU que usan cada código | Agregar HU18 a `ERR-GEN-01` (latitud sin longitud, hora sin fecha) y a `ERR-GEN-02` (hora que no está en punto, P5) | Pendiente |
| Tallaje, hoja HU18, «Catálogo de mensajes» | Agregar `ERR-GEN-01` y `ERR-GEN-02` a los códigos usados en esta HU | Pendiente |
| Aspectos generales, AG-11 | Aclarar que los selectores de departamento, ciudad y tipo de cancha tampoco exigen sesión, porque son parte de buscar canchas (P8) | Pendiente |
| Prototipos, «11 Búsqueda de canchas» | Tres diferencias con la pantalla: falta el botón «Buscar» (P-P1); la tarjeta muestra foto y ciudad, que HU18 no pide (P-P2, reportar junto con P8 de HU19); la caja del radio parece editable y solo muestra el valor del deslizador (P-P4) | Pendiente |

## Fuera de alcance

- En el backend, la pantalla: se especificó después, en la sección «Pantalla».
- En la pantalla: la foto y la ciudad de cada tarjeta (P-P2), la pantalla del perfil del escenario (HU19, P-P3), la barra superior con sus enlaces (HU4) y guardar los filtros entre visitas.
- Paginar los resultados: la HU no lo pide y el volumen es pequeño (D16).
- La disponibilidad completa de una cancha (HU20) y la reserva (HU21).
- La calificación real: llega con Reputación en el Release 3 (P1 de HU19); por ahora siempre `null`.
