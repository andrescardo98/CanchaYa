# HU5 · Registrar un escenario (solo la pantalla)

**Estado:** Implementada (backend, antes de `specs/`) · Implementada (pantalla, 3-dic-2026; aprobada el mismo día) · **HU:** [HU5](../../docs/historias/HU5.md) · **Módulo:** Escenarios y canchas (`co.edu.uco.canchaya.escenarios`) y Ubicación (`co.edu.uco.canchaya.ubicacion`) · **Alcance:** solo la pantalla

El backend se implementó antes de que existiera esta carpeta, así que esta especificación cubre **solo la pantalla** y el contrato se copia del código real. Reutiliza lo que dejaron HU1 y HU2: `MensajesService`, `RespuestaError`, `core/validadores.ts` (`sinSoloEspacios`, `formato`, `longitud`, `soloTocados`), `sesionGuard`, el interceptor que agrega el token y el estilo de las tarjetas. Es la primera pantalla con mapa: instala Leaflet (D31) y usa la configuración de mapas que ya está en `environment`.

## Fuentes

- HU: [HU5](../../docs/historias/HU5.md), CA1 a CA11 y la conversación (la ubicación no se digita: se marca en el mapa; la ciudad se elige primero por departamento; descripción, correo de contacto y fotos son opcionales; id, administrador, estado y calificacionPromedio no se muestran).
- Dominio: [Escenario](../../docs/dominio/escenario.md), responsabilidad `registrar` (políticas 1 a 5 y 13), y las hojas Departamento y Ciudad. Ya implementadas en `Escenario.registrar`, `RegistrarEscenarioCasoUso` y `ValidacionFotos`.
- Mensajes ([mensajes.md](../../docs/especificacion/mensajes.md)): EXI-ESC-01, ERR-ESC-01, 02, 03 y 13, ERR-GEN-01 a 04, y ERR-GEN-07 para fallas inesperadas (AG-10). Todos están en `core/catalogo-mensajes.json`. `campos` trae los del formulario menos el departamento y la ubicación (P5); `formatos` trae `telefonoContacto` y `correoContacto`.
- Parámetros ([parametros.md](../../docs/especificacion/parametros.md)): PAR-ESC-01 (5 fotos), PAR-ESC-02 (2 MB) y PAR-ESC-03 (JPG y PNG), todos **Definidos** y leídos por el backend de `application.properties`. La pantalla no lee ninguno (P4).
- Aspectos generales: AG-01 a AG-04 (validar al salir del campo y al registrar; con éxito se limpia el formulario), AG-06 (espacios sobrantes), AG-10, AG-11 (exige sesión), AG-14 (datos no visibles), AG-21 (celular y computador).
- Decisiones: D13 (fotos), D14 (el punto se marca en el mapa), D31 (Leaflet con OpenStreetMap; se muestra su crédito), D39.
- Arquitectura: [plataforma.md](../../docs/arquitectura/plataforma.md) (la dirección de los mapas y su crédito van en la configuración del frontend).
- Prototipo: [05 Registro de escenario](../../docs/prototipos/README.md) ([celular](../../docs/prototipos/celular/05-registro-de-escenario.png), [computador](../../docs/prototipos/computador/05-registro-de-escenario.png)).
- Frontend: [projects/web/AGENTS.md](../../projects/web/AGENTS.md), `core/`, `identidad/registro/` y [HU1-registrar-usuario](../HU1-registrar-usuario/spec.md).

## Qué se construye

La pantalla «Registrar escenario» para el administrador de cancha, con tres tarjetas: los datos del escenario (nombre, descripción, departamento y ciudad, dirección, teléfono y correo de contacto), la ubicación que se marca tocando el mapa y las fotos. Al salir de cada campo guía al usuario con ERR-GEN-01 a 03; al elegir el departamento carga solo sus ciudades (CA6). Al registrar envía los datos y las fotos juntos, muestra cada error del backend junto a su campo o sección y, con éxito, limpia el formulario y muestra EXI-ESC-01 (CA1, AG-04).

## Contrato del servicio

Tomado del código; no cambia.

### `POST /api/escenarios` · exige sesión

No está en las rutas públicas de `identidad/infrastructure/security/ConfiguracionSeguridad.java`: exige token (AG-11). El rol no lo revisa la seguridad sino la política 1 (ERR-ESC-01). Controlador: `escenarios/infrastructure/rest/EscenarioController.java` (`registrar`).

Es `multipart/form-data` con dos partes:

- `datos`: JSON (`application/json`) con el record `escenarios/infrastructure/rest/SolicitudRegistroEscenario.java`.
- `fotos`: cero o más archivos, todos con el nombre de parte `fotos` (opcional).

```json
{
  "nombre": "Sintéticas San Antonio",
  "descripcion": "Dos canchas de fútbol 5 con iluminación y parqueadero.",
  "direccion": "Calle 10 # 20-30, barrio San Antonio",
  "ciudadId": "…",
  "latitud": 6.153421,
  "longitud": -75.374512,
  "telefonoContacto": "+573001234567",
  "correoContacto": "contacto@sinteticas.com"
}
```

| Campo | Validación del backend | Código |
|---|---|---|
| `nombre` | `@NotBlank`; `@Size(1, 100)` | ERR-GEN-01, 03 |
| `descripcion` | Opcional; `@Size(max = 500)` | ERR-GEN-03 |
| `direccion` | `@NotBlank`; `@Size(1, 200)` | ERR-GEN-01, 03 |
| `ciudadId` | `@NotNull` (UUID); que exista en el catálogo (política 2) | ERR-GEN-01, ERR-ESC-02 |
| `latitud`, `longitud` | `@NotNull`; rango -90 a 90 y -180 a 180 en el dominio (política 3). El dominio las redondea a 6 decimales | ERR-GEN-01, ERR-ESC-03 |
| `telefonoContacto` | `@NotBlank`; `@Size(max = 15)`; `@Pattern("^\\+?[0-9]+$")` | ERR-GEN-01, 03, 02 |
| `correoContacto` | Opcional; `@Size(5, 150)`; `@Pattern("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")` | ERR-GEN-03, 02 |
| `fotos` | Opcional; máximo PAR-ESC-01 (dominio), formato PAR-ESC-03 por los primeros bytes y peso PAR-ESC-02 (`ValidacionFotos`). Responde la primera regla que se incumple, con el nombre del archivo | ERR-ESC-13 |

Todos los textos se recortan en los extremos y la descripción y el correo en blanco cuentan como no enviados (AG-06, constructor del record). El administrador, el estado (INACTIVO) y el id los pone el servidor.

Respuesta `201` (`escenarios/infrastructure/rest/RespuestaRegistroEscenario.java`), solo con el id (AG-14):

```json
{ "codigo": "EXI-ESC-01", "mensaje": "El escenario se registró correctamente. Será visible para los jugadores cuando el administrador del sistema lo active.", "id": "…" }
```

Errores, con el formato `RespuestaError` (ya en `core/modelos.ts`):

| HTTP | Código | ¿Trae `campo`? | Cuándo | Origen |
|---|---|---|---|---|
| 400 | ERR-GEN-01 / 02 / 03 | Sí | Datos vacíos, sin formato o fuera de longitud (CA2); un mensaje por campo, todos a la vez | `ManejadorErrores.camposInvalidos` |
| 403 | ERR-ESC-01 | No | El usuario no es administrador de cancha (CA3) | `Escenario.validarSolicitante`, política 1 |
| 422 | ERR-ESC-02 | No | La ciudad no existe (CA4) | `RegistrarEscenarioCasoUso`, política 2 |
| 422 | ERR-ESC-03 | No | Latitud o longitud fuera de rango (CA5) | `Escenario.validarUbicacion`, política 3 |
| 422 | ERR-ESC-13 | No | Más de 5 fotos, una que no es JPG ni PNG o una de más de 2 MB (CA9 a CA11); el `mensaje` dice la regla y el archivo | Política 13 |
| 401 | ERR-GEN-05 | No | Sin sesión o con la sesión vencida; lo atiende el interceptor de HU2 | `RespuestaSinSesion` |
| 400 / 500 | ERR-GEN-07 | No | Partes ilegibles o falla inesperada (AG-10) | `ManejadorErrores` |

Las reglas se revisan antes de subir las fotos y responden un error a la vez, sin `campo` (`ReglaNegocioException`).

### `GET /api/departamentos` y `GET /api/departamentos/{departamentoId}/ciudades` · públicos

`ConfiguracionSeguridad.java`: `.requestMatchers(HttpMethod.GET, "/api/departamentos", "/api/departamentos/*/ciudades").permitAll()`. Controlador: `ubicacion/infrastructure/rest/UbicacionController.java`.

Las dos responden `200` con una lista de `{ "id": "…", "nombre": "…" }` (record `Opcion`). Las ciudades son solo las del departamento, ordenadas por nombre (CA6). Hoy la base solo tiene Antioquia (`V2__datos_iniciales.sql`).

## Diseño por capas

No cambia: el backend ya está ([`EscenarioController`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/infrastructure/rest/EscenarioController.java), [`RegistrarEscenarioCasoUso`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/application/usecase/RegistrarEscenarioCasoUso.java), [`Escenario`](../../projects/api/src/main/java/co/edu/uco/canchaya/escenarios/domain/Escenario.java), [`UbicacionController`](../../projects/api/src/main/java/co/edu/uco/canchaya/ubicacion/infrastructure/rest/UbicacionController.java)), con sus pruebas en `EscenarioControllerTest`, `RegistrarEscenarioCasoUsoTest`, `RegistroEscenarioPersistenciaTest`, `RegistroEscenarioPuntaAPuntaTest`, `UbicacionControllerTest` y `RepositorioUbicacionJpaTest`.

Solo se agregan a `catalogo-mensajes.properties` los textos que la pantalla necesita y no existen (P5): `campo.departamentoId`, `campo.ubicacion` y `formato.fotos`. Después se regenera `catalogo-mensajes.json` con `scripts/exportar_docs.py`. El código de la aplicación no cambia.

## Pantalla

- **Prototipo:** se siguen el de celular y el de computador. Título «Registrar escenario» con el texto de apoyo «El escenario queda inactivo hasta que el administrador del sistema lo revise y lo active.» y tres tarjetas:
  1. «Datos del escenario»: «Nombre *» (muestra «Ej.: Sintéticas San Antonio»), «Descripción» (área de texto con contador «n/500»), «Departamento *» y «Ciudad *», «Dirección *» (muestra «Calle, carrera, número y barrio»), «Teléfono de contacto *» (ayuda «Lo verán los jugadores en el perfil.») y «Correo de contacto».
  2. «Ubicación en el mapa *» con «Toque el mapa en el punto exacto del escenario. La latitud y la longitud se toman de allí.» y el mapa.
  3. «Fotos» con su ayuda (P4) y la casilla «Agregar».
  
  Después, el botón «Registrar escenario». En celular todo va en una columna y el botón ocupa el ancho; en computador, los datos a la izquierda y el mapa y las fotos a la derecha, departamento y ciudad en una fila, teléfono y correo en otra, y el botón a la derecha.
  - Se agrega lo que el prototipo no muestra: el punto marcado en el mapa, las miniaturas de las fotos elegidas con un botón para quitar cada una (P4), el crédito de OpenStreetMap en el mapa (D31) y el aviso de éxito o de error (P6).
  - No se construye: el enlace «‹ Mis escenarios», mientras no exista esa lista (P1); la etiqueta «HU5 · REGISTRO DE ESCENARIO», el pie de página y la barra superior (logo, «Mis escenarios», «Agenda», modo oscuro y menú del usuario; HU4), como en HU1 y HU2.
- **Ruta:** `/mis-escenarios/nuevo` en `app.routes.ts`, con `loadComponent` (P1). Una ruta con `redirectTo` no admite `canActivate`, así que `sesionGuard` (AG-11) va en la ruta padre y la redirección es una hija; así sigue pasando `app.routes.spec.ts` (CA5 de HU2):

  ```ts
  { path: 'mis-escenarios', canActivate: [sesionGuard], children: [
      { path: '', redirectTo: 'nuevo', pathMatch: 'full' },
      { path: 'nuevo', loadComponent: () => import('./escenarios/registro-escenario/registro-escenario').then((m) => m.RegistroEscenario) },
  ]},
  ```
- **Componentes y servicios:**
  - `escenarios/registro-escenario/registro-escenario.ts` (+ `.html`, `.scss`, `.spec.ts`): componente standalone con formulario reactivo. Angular Material `MatFormField`, `MatInput`, `MatSelect`, `MatButton`, `MatIcon` y `MatError`/`MatHint`; las fotos con un `<input type="file" multiple>` oculto que abre la casilla «Agregar».
  - `escenarios/mapa-ubicacion/mapa-ubicacion.ts` (+ `.spec.ts`): componente que dibuja el mapa de Leaflet con `environment.mapas.urlTeselas` y `credito`, y al tocarlo marca el punto y lo entrega al formulario (`output` con `{ latitud, longitud }`). Si se toca de nuevo, el punto se mueve. Se aparta del formulario para que la pantalla de modificar (HU8) lo reutilice y para reemplazarlo en las pruebas del formulario, porque Leaflet necesita un navegador real. El punto se dibuja con `L.circleMarker` (no necesita imágenes) y la longitud se ajusta con `latlng.wrap()` para que un mapa con el mundo repetido no entregue valores fuera de -180 a 180. El centro y el acercamiento iniciales salen de `environment.mapas.centro` (P2). La ciudad no tiene coordenadas en el modelo, así que el mapa no se mueve al elegirla.
  - `escenarios/escenarios.service.ts`: `registrar(datos, fotos)` arma un `FormData` con la parte `datos` (un `Blob` JSON) y una parte `fotos` por archivo, llama a `POST {apiUrl}/escenarios` y devuelve el `mensaje`. El token lo agrega el interceptor de HU2. Como un `@Service` de Spring que envuelve un cliente HTTP.
  - `ubicacion/ubicacion.service.ts`: `departamentos()` y `ciudades(departamentoId)`, que llaman a los dos `GET` de ubicación. Va en `ubicacion/` porque es el módulo del backend que los atiende; HU18 también lo usará.
  - Se borran los `.gitkeep` de `escenarios/` y `ubicacion/`.
  - Dependencias nuevas: `leaflet` y `@types/leaflet` (la versión estable al instalar, D31), y la hoja de estilos `leaflet/dist/leaflet.css` en `angular.json`.
- **Formulario:** validaciones que solo guían (AC-03.1, AG-01) y que repiten las de `SolicitudRegistroEscenario`, sobre el valor recortado. Los textos salen de `MensajesService`:

  | Campo | Al salir del campo (CA7, CA8) | Mensaje |
  |---|---|---|
  | `nombre` | Obligatorio; longitud 1 a 100 | `obligatorio('nombre')`, `longitud('nombre', 1, 100)` |
  | `descripcion` | Opcional; máximo 500 | `longitud('descripcion', 0, 500)` |
  | `departamentoId` | Obligatorio. No se envía: solo filtra las ciudades (CA6) | `obligatorio('departamentoId')` (P5) |
  | `ciudadId` | Obligatorio. Se deshabilita hasta elegir el departamento | `obligatorio('ciudadId')` |
  | `direccion` | Obligatorio; longitud 1 a 200 | `obligatorio`, `longitud('direccion', 1, 200)` |
  | `telefonoContacto` | Obligatorio; máximo 15; `^\+?[0-9]+$` (P3) | `obligatorio`, `longitud('telefonoContacto', 0, 15)`, `formatoInvalido('telefonoContacto')` |
  | `correoContacto` | Opcional; longitud 5 a 150; formato | `longitud`, `formatoInvalido('correoContacto')` |
  | `ubicacion` | Obligatoria: un punto marcado en el mapa. No se revisa el rango (lo decide el backend, CA5) | `obligatorio('ubicacion')` (P5), debajo del mapa |
  | `fotos` | No se validan en la pantalla (P4) | — |

  - Al elegir un departamento se piden sus ciudades y se borra la ciudad elegida (CA6). Si el backend devuelve un solo departamento, queda elegido al abrir y sus ciudades se cargan por el mismo camino que cuando el usuario lo elige (P7, CA6). Si falla la carga de las listas, se muestra ERR-GEN-07 en el aviso.
  - Un campo con solo espacios cuenta como vacío (AG-06), y se envían recortados.
  - Al pulsar «Registrar escenario» con errores, se muestran todos (AG-03) y no sale la petición (CA2).
  - Mientras espera la respuesta, el botón queda deshabilitado para no registrar dos veces.
  - El error de un campo solo se muestra cuando ya se salió de él o se intentó enviar (`soloTocados`).
- **Respuestas del backend:**
  - `201`: se limpian el formulario, el punto del mapa y las fotos, y se muestra el `mensaje` (EXI-ESC-01) en un aviso de éxito arriba del formulario (`<p class="exito" role="alert">`: el mismo patrón del aviso de HU1, con los colores del tema principal y no los de error), al que se lleva la vista (CA1, AG-04, P6). El aviso de error de arriba del botón es otro (`class="aviso"`). El departamento único de P7 queda elegido otra vez.
  - `400` con `campo`: cada `mensaje` junto a su campo (CA2); `latitud` y `longitud` van debajo del mapa.
  - `422` de una regla, sin `campo`: el `mensaje` tal como llega, junto a su campo o sección: ERR-ESC-02 → ciudad (CA4), ERR-ESC-03 → mapa (CA5), ERR-ESC-13 → fotos (CA9 a CA11).
  - `403` ERR-ESC-01 y cualquier otro error sin `campo` cuyo código no esté en la lista anterior: el `mensaje` en el aviso de arriba del botón (CA3, P8). Sin `RespuestaError` (sin conexión o 500): `mensajes.texto('ERR-GEN-07')` (AG-10). El 401 lo atiende el interceptor de HU2.
  - Con cualquier error se conservan los datos, el punto y las fotos (AG-04).
- **CA en la pantalla:** filas «Pantalla» de la tabla siguiente, con `HttpTestingController` en lugar del backend y el mapa reemplazado por un componente de prueba.

## Criterios de aceptación → pruebas

Las filas REST, Caso de uso, Persistencia y Punta a punta ya existen; las de Pantalla son nuevas.

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| CA1 | Registra INACTIVO, con el solicitante como propietario y sus fotos | `RegistrarEscenarioCasoUsoTest.ca1GuardaElEscenarioInactivoDelPropietarioConSusFotos`, `ca1GuardaSinFotos`, `RegistroEscenarioPersistenciaTest.ca1…`, `RegistroEscenarioPuntaAPuntaTest.ca1…` | Caso de uso, Persistencia, Punta a punta |
| CA1 | Responde 201 con EXI-ESC-01, con o sin opcionales | `EscenarioControllerTest.ca1RegistraConLasFotosYElSolicitanteDelTokenYRespondeExiEsc01`, `ca1RegistraSinFotosNiOpcionales` | REST |
| CA1 | `registrar` hace `POST /escenarios` multipart con la parte `datos` (JSON recortado) y una parte `fotos` por archivo, y devuelve el `mensaje` | `escenarios.service.spec.ts` · `it('CA1: …')` | Pantalla |
| CA1 | Con `201` limpia el formulario, el punto y las fotos y muestra EXI-ESC-01 | `registro-escenario.spec.ts` · `it('CA1: …')` | Pantalla |
| CA1 | Tocar el mapa entrega la latitud y la longitud del punto | `mapa-ubicacion.spec.ts` · `it('CA1: …')` | Pantalla |
| CA2 | Datos inválidos: 400 con un error por campo | `EscenarioControllerTest.ca2SinLosObligatoriosRespondeErrGen01PorCadaCampo`, `ca2ConUnDatoIncorrectoRespondeElErrorDelCampo` | REST |
| CA2 | Con errores al pulsar «Registrar escenario» se muestran todos (también el del mapa) y **no** sale la petición | `registro-escenario.spec.ts` · `it('CA2: …')` con `httpTesting.expectNone` | Pantalla |
| CA2 | Un 400 con `campo` pone cada `mensaje` junto a su campo, y `latitud` debajo del mapa | `registro-escenario.spec.ts` · `it('CA2: muestra junto a su campo los errores del backend')` | Pantalla |
| CA3 | Un jugador recibe 403 con ERR-ESC-01 y no se suben fotos | `EscenarioControllerTest.ca3UnJugadorRecibeErrEsc01`, `RegistrarEscenarioCasoUsoTest.ca3RechazaAUnJugadorSinSubirFotos`, `RegistroEscenarioPuntaAPuntaTest.ca3UnJugadorNoPuedeRegistrar` | REST, Caso de uso, Punta a punta |
| CA3 | El `mensaje` de ERR-ESC-01 se muestra en el aviso y se conservan los datos | `registro-escenario.spec.ts` · `it('CA3: …')` | Pantalla |
| CA4 | Ciudad que no existe: ERR-ESC-02 | `RegistrarEscenarioCasoUsoTest.ca4RechazaUnaCiudadQueNoExiste`, `RegistroEscenarioPersistenciaTest.ca4…` | Caso de uso, Persistencia |
| CA4 | El `mensaje` de ERR-ESC-02 va junto a la ciudad | `registro-escenario.spec.ts` · `it('CA4: …')` | Pantalla |
| CA5 | Latitud o longitud fuera de rango: ERR-ESC-03 | `RegistrarEscenarioCasoUsoTest.ca5RechazaUnaLatitudFueraDeRango` | Caso de uso |
| CA5 | El `mensaje` de ERR-ESC-03 va debajo del mapa | `registro-escenario.spec.ts` · `it('CA5: …')` | Pantalla |
| CA5 | Un punto tocado en el mundo repetido del mapa se entrega con la longitud entre -180 y 180 | `mapa-ubicacion.spec.ts` · `it('CA5: …')` | Pantalla |
| CA6 | Solo las ciudades del departamento elegido | `UbicacionControllerTest.ca6ListaLasCiudadesDelDepartamentoElegido`, `RepositorioUbicacionJpaTest.ca6…` | REST, Persistencia |
| CA6 | `ciudades(id)` llama a `GET /departamentos/{id}/ciudades` | `ubicacion.service.spec.ts` · `it('CA6: …')` | Pantalla |
| CA6 | Al elegir un departamento se cargan sus ciudades y se borra la ciudad elegida; con un solo departamento queda elegido al abrir (P7) | `registro-escenario.spec.ts` · `it('CA6: …')` | Pantalla |
| CA7 | Un campo correcto no muestra mensaje al salir de él | `registro-escenario.spec.ts` · `it('CA7: …')` | Pantalla |
| CA8 | Al salir de un campo con error se muestra ERR-GEN-01, 02 o 03 junto a él (un caso por campo) | `registro-escenario.spec.ts` · `it('CA8: …')` | Pantalla |
| CA9 | Más de 5 fotos: ERR-ESC-13 | `RegistrarEscenarioCasoUsoTest.ca9RechazaMasDeCincoFotos` | Caso de uso |
| CA10 | Una foto que no es JPG ni PNG (por sus bytes): ERR-ESC-13 con el archivo | `RegistrarEscenarioCasoUsoTest.ca10…`, `EscenarioControllerTest.ca10ElMensajeDeFotosDiceQueReglaSeIncumplio` | Caso de uso, REST |
| CA11 | Una foto de más de 2 MB: ERR-ESC-13 | `RegistrarEscenarioCasoUsoTest.ca11…`, `RegistroEscenarioPuntaAPuntaTest.ca11UnaFotoDeMasDeDosMbLlegaAlCasoDeUsoYRespondeErrEsc13` | Caso de uso, Punta a punta |
| CA9, CA10, CA11 | La pantalla envía todas las fotos elegidas sin revisarlas y el `mensaje` de ERR-ESC-13 va en la sección de fotos | `registro-escenario.spec.ts` · `it('CA9, CA10, CA11: …')` | Pantalla |
| — | Agregar fotos muestra sus miniaturas y «Quitar» saca una de las que se envían; las direcciones locales se liberan | `registro-escenario.spec.ts` · `it('agregar fotos muestra una miniatura de cada una…')`, `it('«Quitar» saca la foto y libera su dirección local')`, `it('al salir de la pantalla libera…')` | Pantalla |
| AG-10 | Sin `RespuestaError` (status 0 o 500) muestra ERR-GEN-07 | `registro-escenario.spec.ts` · `it('AG-10: …')` | Pantalla |

## Preguntas abiertas

Ninguna. Las ocho se resolvieron el 3-dic-2026:

- **P1 · Ruta → A, con las rutas declaradas como hijas.** La pantalla va en `/mis-escenarios/nuevo` y `/mis-escenarios` redirige ahí mientras no exista la lista. Ninguna HU pide esa lista: la especificación de HU2 ya lo anotó y la de HU8 la deja fuera. El guard queda en la ruta padre, porque una ruta con `redirectTo` no admite `canActivate` (ver «Ruta»). Sin el enlace «‹ Mis escenarios» hasta que exista la lista.
- **P2 · Centro del mapa → en `environment.mapas.centro`, entre Medellín y Rionegro.** `{ latitud: 6.2, longitud: -75.48, acercamiento: 10 }` en los dos archivos de `environment`. D16 dice que la validación se hace con administradores de Rionegro y Marinilla: con ese centro y ese acercamiento se ven Medellín, Rionegro y Marinilla sin mover el mapa. No se pide la ubicación del navegador. Es configuración de la pantalla, como `urlTeselas` (D31), no un `PAR-*`.
- **P3 · Teléfono de contacto → A.** Un campo de texto como el del backend (`^\+?[0-9]+$`, máximo 15) y ERR-GEN-02 con `formato.telefonoContacto`. «+573001234567» va como texto de muestra (`placeholder`), no como valor. En el modelo es «indicativo + número de teléfono», sin regla por país, y puede ser un fijo. La política 17 es solo de Usuario.
- **P4 · Fotos → A.** La pantalla no revisa la cantidad, el formato ni el peso: si los repitiera, quedarían desactualizados cuando cambien PAR-ESC-01 a 03. Muestra miniaturas con «Quitar» y envía todas, y ERR-ESC-13 llega del backend. El selector usa `accept="image/*"`, sin fijar JPG ni PNG. Sin el contador «0/5».
- **P5 · Textos del catálogo → de acuerdo.** `campo.*` y `formato.*` se escriben a mano en `catalogo-mensajes.properties`, y `scripts/exportar_docs.py` genera el JSON a partir de ese archivo. Como el script también exporta todos los Excel, se ejecuta con la carpeta `../Documentos` disponible y en el diff se revisa que solo cambien las claves nuevas.
- **P6 · EXI-ESC-01 → A.** Un aviso arriba del formulario que no se cierra solo, con el mismo patrón de HU1. Así el usuario sí ve que el escenario quedó INACTIVO, que es lo importante del mensaje (AG-04).
- **P7 · Departamento al abrir → A.** Si el backend devuelve un solo departamento, queda elegido. La migración V2 solo carga Antioquia (RNG-07) y «Antioquia» no se escribe en el código. Sus ciudades se cargan igual que si el usuario lo eligiera (CA6).
- **P8 · Pantalla según el rol → A.** El guard solo revisa la sesión. AG-12 dice que ocultar algo en la interfaz no reemplaza la validación del servidor, y CA3 es del backend («se recibe una solicitud»). Un jugador solo llega escribiendo la dirección y, si registra, ve ERR-ESC-01 en el aviso.

**Para reportar en el Excel (no bloquea):** el teléfono de contacto no tiene longitud mínima, así que el backend acepta «+57» o «1». Si se quiere un mínimo, va primero en el requisito de información y luego en `SolicitudRegistroEscenario` y `SolicitudModificarEscenario`.

**Para corregir en el backend, en otro pull request (no bloquea la pantalla, pero rompe CA11 con fotos grandes):** `application.properties` tiene `spring.servlet.multipart.max-file-size=10MB` y no hay manejador de `MaxUploadSizeExceededException`. Una foto de más de 10 MB no llega a la política 13: Spring la rechaza antes y el usuario ve ERR-GEN-07 (AG-10) en lugar de ERR-ESC-13. Pasa lo mismo si todo el envío supera `max-request-size=60MB`. Hay dos formas de corregirlo:
- Atender esa excepción en `ManejadorErrores` y responder ERR-ESC-13 con «la foto {archivo} pesa más de 2 MB». Spring no siempre da el nombre del archivo, así que habría que definir el texto sin él.
- Subir el límite de Spring. Solo corre el problema a fotos más grandes.

La pantalla no cambia con ninguna de las dos: muestra el `mensaje` que llegue.

## Fuera de alcance

- La barra superior del prototipo (logo, «Mis escenarios», «Agenda», modo oscuro y menú del usuario), la etiqueta de la HU y el pie de página: el menú de usuario es HU4.
- La lista «Mis escenarios» y la pantalla de modificar (HU8), aunque esta deja el mapa listo para reutilizarlo.
- Buscar una dirección en el mapa o tomar la ubicación del navegador: la HU pide marcar el punto (D14, P2).
- Revisar la cantidad, el formato o el peso de las fotos en la pantalla (P4), y reducirlas o recortarlas antes de enviarlas.
- Cambios al backend, salvo los textos del catálogo (P5). La corrección de las fotos de más de 10 MB va en su propio pull request.
