# HU19 · Consultar el perfil de un escenario

**Estado:** Implementada (backend, 17-nov-2026) · Implementada (pantalla, 9-dic-2026) · **HU:** [HU19](../../docs/historias/HU19.md) · **Módulo:** Escenarios y canchas (`co.edu.uco.canchaya.escenarios`) · **Alcance:** backend y pantalla

## Fuentes

- Dominio: [Escenario](../../docs/dominio/escenario.md), con sus atributos y `calcularCalificacionPromedio` (políticas 6, 11 y 12), y [Cancha](../../docs/dominio/cancha.md), con `publicarEnBusqueda` (política 11, RN-04).
- Mensajes: `ERR-ESC-06` y `INF-RSE-01` ([mensajes.md](../../docs/especificacion/mensajes.md)). No aplican parámetros.
- Aspectos generales: AG-11 (ver la ficha no exige sesión) y AG-09 (una consulta sin datos muestra un mensaje INF).
- Decisiones: D05 (la calificación promedio se calcula al consultar), D13 (fotos) y D39 (paquetes).
- Prototipo (pantalla): «12 Perfil del escenario», [celular](../../docs/prototipos/celular/12-perfil-del-escenario.png) y [computador](../../docs/prototipos/computador/12-perfil-del-escenario.png). AG-21 (celular y computador) y RT-01 (la pantalla no decide reglas).
- Diseño: `Escenario.estaActivo()`, `Escenario.calcularCalificacionPromedio(List<Short>)` y `Cancha.publicarEnBusqueda(Escenario, boolean escenarioTieneHorarios)` en [clases.md](../../docs/diseno/clases.md), y la nota «Datos de otros módulos» del mismo archivo.

## Qué se construye

Un servicio público, sin sesión, que entrega lo que muestra la ficha del escenario: fotos, nombre, descripción, dirección, ciudad y departamento, coordenadas para el mapa, contacto, las canchas publicables con su tipo y su precio, y la calificación promedio. La imagen por defecto (CA3) y la navegación (CA1 «desde la búsqueda» y CA5) son de la pantalla: el backend entrega los datos que las hacen posibles.

**Pantalla (segunda parte):** la ficha pública `/escenarios/{id}`, que cualquiera abre sin iniciar sesión, con las fotos (o la imagen por defecto), el nombre, la calificación (o INF-RSE-01), la descripción, las canchas con su botón «Ver disponibilidad», el contacto y el mapa. Solo muestra lo que responde `GET /api/escenarios/{id}/perfil`; si responde ERR-ESC-06, muestra ese mensaje y nada más.

## Contrato del servicio

`GET /api/escenarios/{id}/perfil` · **público** (se agrega a `ConfiguracionSeguridad` con `permitAll`, AG-11)

Respuesta `200`:

```json
{
  "id": "uuid",
  "nombre": "Canchas La 70",
  "descripcion": "texto o null",
  "direccion": "Cra 70 # 10-20",
  "ciudad": "Rionegro",
  "departamento": "Antioquia",
  "latitud": 6.155123,
  "longitud": -75.374456,
  "telefonoContacto": "+576045551234",
  "correoContacto": "contacto@la70.com o null",
  "fotos": ["https://.../1.jpg"],
  "canchas": [
    { "id": "uuid", "nombre": "Cancha 1", "tipoCancha": "Fútbol 5", "precioHora": 80000.00 }
  ],
  "calificacionPromedio": 4.3,
  "codigo": null,
  "mensaje": null
}
```

- Sin calificaciones: `calificacionPromedio` es `null` (nunca `0` ni un valor inventado), `codigo` es `"INF-RSE-01"` y `mensaje` trae su texto (CA2). Por ahora siempre es así (decisión de P1).
- Sin fotos: `fotos` es `[]` y la pantalla pone la imagen por defecto (CA3).
- Nunca se devuelve el administrador, su celular personal ni el `estado` (HU19: «solo el teléfono de contacto del escenario»).
- Canchas ordenadas por nombre, como en `RepositorioCanchas.listarPorEscenario`.

| HTTP | Código | Cuándo |
|---|---|---|
| 200 | — o `INF-RSE-01` | El escenario está ACTIVO |
| 404 | `ERR-ESC-06` | El escenario no existe o está INACTIVO (ya está en `ManejadorErrores`) |
| 400 | `ERR-GEN-07` | El `id` no es un UUID (ya lo maneja `ManejadorErrores`) |

## Revisión contra `clases.md` y el código

| Pieza | En `clases.md` | En el código | Qué se hace |
|---|---|---|---|
| `Escenario.estaActivo()` | Sí (RN-04) | Ya existe | Se usa para CA4. **Corrección:** el borrador anterior proponía `esVisibleParaJugadores()`, que era inventado y queda descartado |
| `Escenario.calcularCalificacionPromedio(List<Short>) → Optional<BigDecimal>`, estático | Sí (políticas 11 y 12, D05) | No existe | Se agrega con la firma exacta de `clases.md` |
| `Cancha.publicarEnBusqueda(Escenario, boolean escenarioTieneHorarios) → boolean` | Sí, con los dos parámetros | Agregado en T1 | Ver P5 |
| `Cancha.estaDisponible()` | Sí | Ya existe | Lo usa `publicarEnBusqueda` |
| ¿El escenario tiene horarios? | — | `RepositorioHorarios.buscarPorEscenario` ya existe | Se usa `!isEmpty()`; **no** se agrega un método nuevo (el borrador anterior proponía uno) |
| Nombre del departamento | — | `ConsultaUbicacion.listarDepartamentos()` ya existe | Se busca por `departamentoId`; no se agrega un método a Ubicación |
| Nombre del tipo de cancha | — | `RepositorioTiposCancha.listar()` ya existe | Se busca por `tipoCanchaId` |
| Identificadores de las canchas para las calificaciones | — | `RepositorioEscenarios.idsCanchas` ya existe | Incluye las canchas INACTIVAS: sus reseñas pasadas también cuentan |
| Modelo de datos | — | — | **Sin migraciones** ni cambios de tablas |

`clases.md` solo cubre el dominio (lo dice su nota «Alcance»). Los casos de uso, los puertos y los adaptadores siguen el patrón de las HU ya hechas (uno por caso de uso, D39). Las piezas de fuera del dominio que se crean son estas:

| Capa | Pieza | Por qué |
|---|---|---|
| Puerto de entrada | `ConsultarPerfilEscenario`, con los records anidados `PerfilEscenario` y `CanchaPerfil` | Mismo patrón que `ListarEscenariosAdministracion` con su record anidado |
| Puerto de salida | `ConsultaCalificaciones` (aprobado en P1) | Escenarios pide las calificaciones sin depender de Reputación |
| Adaptador temporal | `escenarios.infrastructure.calificaciones.ConsultaCalificacionesSinResenas`, que implementa `ConsultaCalificaciones` y devuelve una lista vacía | Aprobado en P1 y P6. Es un `@Component`, así que Spring lo conecta solo (lo encuentra en el escaneo de componentes) |
| Caso de uso | `ConsultarPerfilEscenarioCasoUso` | Arma el perfil |
| REST | `GET /{id}/perfil` en `EscenarioController` y `RespuestaPerfilEscenario` | Mismo patrón que las otras respuestas (`codigo` y `mensaje`) |
| Transversal | `INF-RSE-01` en `catalogo-mensajes.properties` | Hoy no está |

Firma propuesta del puerto, igual que `ConsultaReservasFuturas` (D08): Escenarios entrega los identificadores de sus canchas para que el otro módulo no lea la tabla `cancha`.

```java
/** Escenarios la define y Reputación la implementará en el Release 3 (decisión de P1). */
public interface ConsultaCalificaciones {
	/** Calificaciones (1 a 5) de las reseñas de reservas jugadas en esas canchas; vacía si no hay. */
	List<Short> calificacionesDeCanchas(Collection<UUID> canchaIds);
}
```

## Pruebas de arquitectura

`ArquitecturaTest` ya protege lo que pide la decisión de P1, así que **no hay que cambiarla**:

- `escenariosSoloUsaIdentidadYUbicacion` falla si Escenarios importa cualquier clase de `co.edu.uco.canchaya.reputacion..`.
- `reputacionSoloUsaIdentidadReservasYEscenarios` ya permite que, en el Release 3, Reputación implemente el puerto de Escenarios y llegue a las reservas por `ConsultaReservas` (punto 6 de P1).
- `sinDependenciasEnCirculo` revisa que no haya ciclos entre módulos.

T7 confirma con `./mvnw verify` que las tres siguen en verde.

## Pantalla

El backend ya está implementado: el contrato de arriba es el del código real ([`EscenarioController.perfil`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/EscenarioController.java), [`RespuestaPerfilEscenario`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/RespuestaPerfilEscenario.java), la ruta pública en `ConfiguracionSeguridad` y ERR-ESC-06 → 404 en `ManejadorErrores`). La pantalla no cambia nada del backend.

- **Prototipo:** se siguen el de celular y el de computador con lo que devuelve el servicio (P8):
  - Arriba: el enlace «‹ Volver a la búsqueda», el nombre como título, la calificación con una estrella y un decimal (`4,3`, con `DecimalPipe` `'1.1-1'` y el `LOCALE_ID` `es-CO` que ya existe) o, sin calificaciones, el `mensaje` que llega (INF-RSE-01), y la línea con el ícono de ubicación: «dirección, ciudad».
  - Galería: la foto grande y debajo las miniaturas; al tocar una miniatura pasa a ser la grande, y la elegida lleva el borde verde. Con una sola foto no hay miniaturas. Sin fotos (`fotos: []`), la imagen por defecto ocupa el lugar de la foto grande (CA3, P10). Cada `<img>` lleva `alt` con el nombre del escenario.
  - «Sobre el escenario» con la `descripcion`; si llega `null`, la sección no se muestra.
  - «Canchas»: una tarjeta por cancha, en el orden en que llegan (por nombre), con su nombre, su tipo, el precio con `CurrencyPipe` como en HU6 (`$ 80.000`) y «/ hora», y el botón «Ver disponibilidad» (CA5, P7). Sin canchas, la sección no se muestra (P9).
  - «Contacto»: teléfono, correo (si llega) y «dirección, ciudad, departamento», tal como llegan, como texto (sin enlaces `tel:` ni `mailto:`, que la HU no pide).
  - Mapa con el punto del escenario (P11).
  - En celular, todo va en una columna en el orden del prototipo (galería, sobre el escenario, canchas, contacto, mapa). En computador (desde 960px, como el resto de pantallas), dos columnas: a la izquierda la galería, la descripción y las canchas, y a la derecha el contacto y el mapa; las tarjetas de cancha ponen el precio y el botón a la derecha.
  - No se construye (P8): el número de reseñas «(3 reseñas)» y la pestaña «Reseñas (3)» (HU38), la capacidad «10 jugadores» (el servicio no la devuelve), la etiqueta con el nombre sobre el punto del mapa, la etiqueta «HU19 · PERFIL DEL ESCENARIO», el pie de página y la barra superior con «Buscar canchas», «Iniciar sesión», «Crear cuenta» y el modo oscuro (HU4), como en las pantallas anteriores.
- **Ruta:** `/escenarios/:escenarioId` en `app.routes.ts`, con `loadComponent` y **sin** `sesionGuard` (CA6, AG-11), junto a `/canchas` (P7). Para el botón de CA5 se agrega también `/canchas/:canchaId/disponibilidad` con `PaginaPendiente`, hasta que llegue la pantalla de HU20 (P7); se corrige el comentario de `PaginaPendiente`.
- **Componentes y servicios:**
  - `escenarios/perfil-escenario/perfil-escenario.ts` (+ `.html`, `.scss`, `.spec.ts`): componente standalone `PerfilEscenario`. Como la interfaz del servicio se llama igual, el componente la importa como `PerfilEscenario as DatosPerfil`. El perfil, el error y la foto elegida van en signals. Angular Material: `MatButton` (`matButton="filled"`) para «Ver disponibilidad» con `routerLink`. Los estilos usan las variables del tema y `_pantalla-escenario.scss` si sirve.
  - `escenarios/escenarios.service.ts` (ya existe): se agrega `consultarPerfil(id)`, que llama a `GET {apiUrl}/escenarios/{id}/perfil` y devuelve la respuesta completa. Las interfaces `PerfilEscenario` y `CanchaPerfil` van en el mismo archivo, con los campos de `RespuestaPerfilEscenario` (`latitud`, `longitud`, `precioHora` y `calificacionPromedio` como `number`; `descripcion`, `correoContacto`, `calificacionPromedio`, `codigo` y `mensaje` pueden ser `null`).
  - `escenarios/mapa-ubicacion/mapa-ubicacion.ts` (ya existe, HU5): se le agrega la entrada `soloLectura` (falsa por defecto, así HU5 no cambia). Con `soloLectura`, el mapa no escucha los clics y se centra en el `punto` al dibujarlo (P11), con el acercamiento `mapas.acercamientoEscenario` (16) que se agrega a `environment.ts` y `environment.development.ts`, junto al `centro` de HU5.
  - `public/escenario-por-defecto.svg`: la imagen por defecto (P10), en `public/` como las banderas, servida con la aplicación.
  - `src/styles.scss`: la variable del tema `--canchaya-calificacion`, con el amarillo de la estrella del prototipo, junto a las de advertencia de HU13; la pantalla no lleva colores fijos. Los íconos (estrella, ubicación, teléfono y correo) son SVG en la plantilla, como el logo de la barra: la fuente `material-symbols` no se carga en la aplicación.
- **Comportamiento:** al abrir, toma el `escenarioId` de la ruta y pide el perfil una vez. Mientras llega no se muestra nada (como HU6). No calcula ni filtra nada (RT-01): ni el promedio, ni qué canchas se muestran, ni si el escenario está activo.
- **Respuestas del backend:**
  - `200`: la ficha completa. Si `calificacionPromedio` es `null`, en su lugar va el `mensaje` que llega (INF-RSE-01, CA2); la pantalla no escribe el texto ni pone un cero.
  - `404` ERR-ESC-06, `400` ERR-GEN-07 (id que no es UUID) y cualquier otro error con `RespuestaError`: solo el `mensaje` tal como llega en el aviso de error (`<p class="aviso" role="alert">`), sin nada de la ficha (CA4), y el enlace «Volver a la búsqueda». Sin `RespuestaError` (sin conexión o 500): `mensajes.texto('ERR-GEN-07')` (AG-10). Se usa `mensajeDeError` de `core/errores-formulario.ts`, como en HU6.
  - Al ser una ruta pública, el interceptor de HU2 no interviene: sin token, la petición va sin `Authorization` (CA6).
- **CA en la pantalla:** filas «Pantalla» de la tabla siguiente, con `HttpTestingController` en lugar del backend.

## Criterios de aceptación → pruebas

Las filas Dominio, Caso de uso, REST y Punta a punta ya existen; las de Pantalla son nuevas.

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| CA1 | Escenario ACTIVO: la respuesta trae fotos, nombre, descripción, dirección, ciudad, departamento, coordenadas, contacto, y canchas con tipo y precio | `CA1_escenarioActivo_devuelveElPerfilCompleto` | Caso de uso + punta a punta |
| CA1 | Solo salen las canchas publicables (DISPONIBLE, escenario ACTIVO y con horario); las INACTIVAS no | `CA1_canchaInactiva_noApareceEnElPerfil` y `CA1_escenarioSinHorarios_sinCanchas` | Dominio + caso de uso |
| CA1 | La respuesta no expone el administrador ni su celular | `CA1_perfil_noExponeDatosDelAdministrador` | REST |
| CA1 | Promedio con un decimal (4, 5, 4 → 4.3) | `CA1_calificaciones_promedioConUnDecimal` | Dominio |
| CA2 | Sin calificaciones: vacío, nunca cero | `CA2_sinCalificaciones_promedioVacio` | Dominio |
| CA2 | Sin calificaciones: `calificacionPromedio` null e `INF-RSE-01` | `CA2_sinResenas_sinPromedioYConMensajeINF_RSE_01` | REST |
| CA3 | Sin fotos: `fotos` es `[]` (la imagen por defecto la pone la pantalla) | `CA3_sinFotos_devuelveListaVacia` | REST |
| CA4 | No existe: 404 con `ERR-ESC-06` | `CA4_escenarioInexistente_404_ERR_ESC_06` | Caso de uso + REST |
| CA4 | INACTIVO: 404 con `ERR-ESC-06`, igual que si no existiera | `CA4_escenarioInactivo_404_ERR_ESC_06` | Caso de uso + REST |
| CA5 | Cada cancha trae su `id`, para que la pantalla lleve a su disponibilidad (HU20) | Se cubre con la prueba de CA1; la navegación se prueba en el frontend | REST |
| CA6 | Sin token: 200 | `CA6_sinSesion_escenarioActivo_200` | Punta a punta |
| CA1 | `consultarPerfil(id)` hace `GET /escenarios/{id}/perfil` y devuelve la respuesta tal como llega | `escenarios.service.spec.ts` · `it('CA1: …')` | Pantalla |
| CA1 | Muestra nombre, calificación con un decimal, descripción, dirección con ciudad y departamento, teléfono, correo, la foto grande con sus miniaturas y el mapa | `perfil-escenario.spec.ts` · `it('CA1: muestra la ficha completa del escenario')` | Pantalla |
| CA1 | Sin descripción ni correo, esas partes no se muestran | `perfil-escenario.spec.ts` · `it('CA1: sin descripción ni correo no muestra esas partes')` | Pantalla |
| CA1 | Con una sola foto no hay miniaturas | `perfil-escenario.spec.ts` · `it('CA1: con una sola foto no hay miniaturas')` | Pantalla |
| CA1 | Al tocar una miniatura, pasa a ser la foto grande | `perfil-escenario.spec.ts` · `it('CA1: la miniatura elegida pasa a ser la foto grande')` | Pantalla |
| CA1 | Cada cancha con su nombre, tipo y precio por hora, en el orden en que llegan | `perfil-escenario.spec.ts` · `it('CA1: muestra las canchas con su tipo y su precio por hora')` | Pantalla |
| CA1 | Sin canchas para mostrar, la sección «Canchas» no aparece y el resto de la ficha sí (P9) | `perfil-escenario.spec.ts` · `it('P9: …')` | Pantalla |
| CA1 | Con `soloLectura`, el mapa se centra en el punto y un clic no entrega nada; sin ella, sigue como en HU5 | `mapa-ubicacion.spec.ts` · `it('CA1 (HU19): …')` | Pantalla |
| CA2 | Sin calificación: no hay estrella ni número, y se muestra el `mensaje` que llega (INF-RSE-01) | `perfil-escenario.spec.ts` · `it('CA2: sin reseñas muestra INF-RSE-01 y ninguna calificación')` | Pantalla |
| CA3 | Con `fotos: []`, se muestra la imagen por defecto y no hay miniaturas | `perfil-escenario.spec.ts` · `it('CA3: sin fotos muestra la imagen por defecto')` | Pantalla |
| CA4 | `consultarPerfil` deja pasar el 404 de ERR-ESC-06 para que la pantalla lo muestre | `escenarios.service.spec.ts` · `it('CA4: …')` | Pantalla |
| CA4 | 404 ERR-ESC-06: solo el mensaje tal como llega, sin la ficha | `perfil-escenario.spec.ts` · `it('CA4: si el escenario no existe o está inactivo muestra ERR-ESC-06 sin la ficha')` | Pantalla |
| CA4 | Sin `RespuestaError`: ERR-GEN-07 del catálogo (AG-10) | `perfil-escenario.spec.ts` · `it('AG-10: …')` | Pantalla |
| — | Mientras llega la respuesta no se muestra la ficha ni un error | `perfil-escenario.spec.ts` · `it('mientras llega la respuesta …')` | Pantalla |
| CA5 | «Ver disponibilidad» lleva a `/canchas/{canchaId}/disponibilidad` de esa cancha | `perfil-escenario.spec.ts` · `it('CA5: Ver disponibilidad lleva a la disponibilidad de esa cancha')` | Pantalla |
| CA6 | `/escenarios/:escenarioId` no lleva `sesionGuard` y carga el perfil; `/canchas/:canchaId/disponibilidad` existe | `app.routes.spec.ts` · `it('CA6 de HU19: …')` y `it('CA5 de HU19 (P7): …')` | Pantalla |

## Decisiones tomadas

**P1 · Quién entrega las calificaciones (aprobada el 17-nov-2026)**
1. Escenarios define el puerto de salida `ConsultaCalificaciones` en `application/port/out`.
2. Escenarios no depende de Reputación.
3. Mientras Reputación no exista, un adaptador temporal en la infraestructura de Escenarios devuelve un resultado vacío, nunca un promedio ficticio ni cero.
4. No se crea un módulo Reputación mínimo.
5. En el Release 3, Reputación implementa el puerto, respetando la dirección de dependencias de `AGENTS.md`, y el adaptador temporal se elimina.
6. Como `resena` solo tiene `reserva_id`, Reputación llega a las canchas por medio del módulo Reservas.
7. HU19 cubre el caso sin calificaciones con `INF-RSE-01`.

Conviene registrarla como una decisión nueva (D40) en el Excel de decisiones, como se hizo con D08.

**P2 · Qué canchas se muestran (aprobada el 17-nov-2026)**
Se aplica la política 11 completa: DISPONIBLE, escenario ACTIVO y con al menos un horario. Un escenario ACTIVO sin horarios muestra su ficha sin canchas.

**P5 · Firma de `Cancha.publicarEnBusqueda` (aprobada el 17-nov-2026)**
La firma recibe el `Escenario` y un booleano con los horarios. El caso de uso consulta antes los horarios y le pasa el resultado; el método no consulta otros módulos ni la base de datos.

*Corrección:* al revisar el Excel se vio que `clases.md` y `clases.mmd` **ya** tenían el segundo parámetro, con el nombre `escenarioTieneHorarios`. El borrador lo había pasado por alto, así que no había una firma anterior que corregir. El código usa el nombre documentado, `escenarioTieneHorarios`, y no `tieneHorarios`. En la hoja Cancha del Excel de clases solo se corrigió la descripción del parámetro `escenario` (celda K62): decía «para revisar quién es el propietario», copiada de `validarPropietario`, y ahora dice «para revisar que esté ACTIVO».

*Qué significa «tiene horarios»:* `HorarioRecurrente` no tiene estado ni vigencia. Un horario solo se guarda si pasó las validaciones de `definir` (horas en punto, fin mayor que inicio, sin cruces; la base también rechaza los cruces). Por eso todo horario guardado está publicado y es válido, y `escenarioTieneHorarios` es `!RepositorioHorarios.buscarPorEscenario(id).isEmpty()`.

**P6 · Paquete del adaptador temporal (aprobada el 17-nov-2026)**
Se crea el paquete `escenarios.infrastructure.calificaciones` con `ConsultaCalificacionesSinResenas`, que implementa el puerto `ConsultaCalificaciones` de Escenarios. Representa la ausencia de calificaciones con una lista vacía, nunca con un promedio de cero. No se crea el paquete `reputacion`. En el Release 3 se sustituye por la implementación real de Reputación y se elimina este paquete.

**P7 · Rutas de la ficha y de la disponibilidad (pantalla, aprobada el 9-dic-2026)**
La ficha va en `/escenarios/:escenarioId`, pública. «Volver a la búsqueda» lleva a `/canchas`, que ya es la ruta de HU18 y hoy usa `PaginaPendiente`. «Ver disponibilidad» lleva a `/canchas/:canchaId/disponibilidad`, con la misma forma que `GET /api/canchas/{canchaId}/disponibilidad`; por ahora usa `PaginaPendiente` y HU20 la reemplaza por su pantalla. Así CA5 se prueba desde ya. Enlazar cada resultado de la búsqueda a esta ficha («desde la búsqueda», en CA1) es trabajo de HU18.

**P8 · Lo que el prototipo muestra y la HU no pide (pantalla, aprobada el 9-dic-2026)**
No se muestran la capacidad, el número de reseñas ni la pestaña «Reseñas». CA1 pide las canchas «con su tipo y precio por hora», sin capacidad; además, la capacidad es un dato del tipo de cancha (`TipoCancha.capacidadJugadores`), no de la cancha. CA1 y CA2 solo piden la calificación promedio, no cuántas reseñas hay, y la lista de reseñas es de HU38 (Release 3). Se reporta para el Excel de prototipos (ver «Pendientes en los Excel de origen»).

**P9 · Escenario ACTIVO sin canchas para mostrar (pantalla, aprobada el 9-dic-2026)**
Por ahora la sección «Canchas» no se muestra. INF-HOR-02 no sirve, porque no explica el caso de un escenario con horario y todas sus canchas INACTIVAS. Ocultar la sección no cumple del todo AG-09, pero es mejor que escribir un texto que no está en el catálogo (regla 6). Se reporta un INF nuevo para el Excel de mensajes, en el mismo cambio que INF-ESC-04 de HU13, que tampoco está todavía en `docs/especificacion/mensajes.md`. Cuando estén, se regenera el catálogo y la sección muestra el mensaje.

**P10 · Imagen por defecto (pantalla, aprobada el 9-dic-2026)**
Un SVG propio, `public/escenario-por-defecto.svg`, con el verde del tema y la silueta de una cancha, sin texto: sin derechos de terceros, liviano y nítido en celular y computador. Si más adelante hay una imagen de marca, se reemplaza el archivo sin tocar el código.

**P11 · Mapa de solo lectura (pantalla, aprobada el 9-dic-2026)**
Se agrega la entrada `soloLectura` a `MapaUbicacion` (sin clic y centrado en el punto) en lugar de duplicar el componente. Es falsa por defecto, así HU5 no cambia; la prueba `CA1 (HU19)` revisa las dos formas.

## Preguntas abiertas

**P3 · Inconsistencia entre documentos (no bloquea, se reporta)**
En `componentes.md`, Escenarios depende solo de Identidad y Reputación solo de Identidad. En `arquetipo.md` (y en `AGENTS.md`), Escenarios usa Identidad y Ubicación, y Reputación usa Identidad, Reservas y Escenarios. El código y `ArquitecturaTest` siguen a `arquetipo.md`, así que el error parece estar en el Excel de componentes.

**P4 · Ruta (no bloquea)**
Se propone `/api/escenarios/{id}/perfil` en lugar de `/api/escenarios/{id}`, para dejar `/{id}` libre al formulario de modificación del propietario (HU8), que sí exige sesión y devuelve otros datos.


## Pendientes en los Excel de origen

`docs/` no se edita a mano (regla 8): estos cambios los hace el desarrollador en el Excel y luego se regenera con `scripts/exportar_docs.py`.

| Excel | Cambio | Estado |
|---|---|---|
| Diagrama de clases, hoja Cancha, celda K62 | Descripción del parámetro `escenario` de `publicarEnBusqueda`: «para revisar que esté ACTIVO» (P5) | Hecho el 17-nov-2026 y exportado a `docs/diseno/clases.md` |
| Decisiones | Registrar la D40 con la decisión de P1 (puerto `ConsultaCalificaciones` definido por Escenarios, adaptador temporal sin reseñas y su reemplazo en el Release 3) | Pendiente |
| Componentes | Corregir de qué módulos depende Escenarios (Identidad y Ubicación) y Reputación (Identidad, Reservas y Escenarios), como en `arquetipo.md` (P3) | Pendiente |
| Prototipos, «12 Perfil del escenario» | Muestra más de lo que pide HU19: la capacidad («10 jugadores»), el número de reseñas («3 reseñas») y la pestaña «Reseñas». Decidir si se quitan o se marcan como del Release 3 (HU38) (P8) | Pendiente |
| Mensajes | Agregar un INF para el escenario sin canchas para mostrar (por ejemplo, «Este escenario aún no tiene canchas disponibles.», P9), en el mismo cambio que INF-ESC-04 de HU13, que tampoco está todavía | Pendiente |

Además, el Excel del Tallaje tiene un cambio en HU13 («fecha de registro» se quitó de la lista de administración) que nunca se exportó. No es de esta HU: va en su propio commit `docs: actualizar la documentación exportada`.

## Fuera de alcance

- La lista de reseñas (HU38), publicar reseñas (HU37) y la implementación real de `ConsultaCalificaciones` (Release 3).
- La disponibilidad de cada cancha (HU20).
- El número de reseñas, la pestaña «Reseñas» y la capacidad de la cancha que muestra el prototipo (P8).
- Los enlaces `tel:` y `mailto:` del contacto, y la etiqueta con el nombre sobre el punto del mapa.
- Enlazar cada resultado de la búsqueda a esta ficha (HU18) y la pantalla de disponibilidad (HU20).
