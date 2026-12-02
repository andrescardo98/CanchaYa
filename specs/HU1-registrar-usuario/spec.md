# HU1 · Registrarse en la plataforma (solo la pantalla)

**Estado:** Implementada (backend, antes de `specs/`) · Implementada (pantalla, 1-dic-2026; aprobada el mismo día) · **HU:** [HU1](../../docs/historias/HU1.md) · **Módulo:** Identidad y acceso (`co.edu.uco.canchaya.identidad`) · **Alcance:** solo la pantalla

El backend se implementó antes de que existiera esta carpeta, así que esta especificación cubre **solo la pantalla** y el contrato se copia del código real. Reutiliza lo que dejó HU2: `MensajesService`, `RespuestaError`, el aviso que recibe la pantalla de inicio de sesión por el `state` de la navegación y el estilo de la tarjeta.

## Fuentes

- HU: [HU1](../../docs/historias/HU1.md), CA1 a CA13 y la conversación (rol Jugador o Administrador de cancha; TI solo para jugador, con la declaración del acudiente; contraseña en campo oculto que nunca se muestra; correo sin distinguir mayúsculas).
- Dominio: [Usuario](../../docs/dominio/usuario.md), responsabilidad `registrarse` (políticas 1, 2, 3, 5 y 12 a 15). Ya implementadas en `Usuario.registrar` y `RegistrarUsuarioCasoUso`.
- Mensajes ([mensajes.md](../../docs/especificacion/mensajes.md)): EXI-USU-01, ERR-GEN-01 a 04, ERR-USU-01, 02, 03, 12, 13, 14 y 15, y ERR-GEN-07 para fallas inesperadas (AG-10). Todos están en `core/catalogo-mensajes.json`. `campos` trae los siete campos del formulario; `formatos` trae `nombre`, `correoElectronico` y `numeroCelular`, pero **no** el formato de cada tipo de documento (P1).
- Parámetros ([parametros.md](../../docs/especificacion/parametros.md)): PAR-USU-01 (8 caracteres, configurable) y PAR-USU-02 a 08 (reglas fijas). Todos **Definidos**. La pantalla no lee ninguno (P2).
- Aspectos generales: AG-01 y AG-02 (validar en el cliente al salir del campo), AG-03 (todos los errores a la vez), AG-04 (con error se conserva lo escrito menos la contraseña), AG-06 (espacios sobrantes), AG-10, AG-11 (ruta pública), AG-13 (campo oculto), AG-21 (celular y computador).
- Decisiones: D12 (contraseña, tipos de documento, TI y Ley 1581).
- Prototipo: [01 Registro de usuario](../../docs/prototipos/README.md) ([celular](../../docs/prototipos/celular/01-registro-de-usuario.png), [computador](../../docs/prototipos/computador/01-registro-de-usuario.png)).
- Frontend: [projects/web/AGENTS.md](../../projects/web/AGENTS.md), `core/mensajes.service.ts`, `core/modelos.ts`, `identidad/inicio-sesion/` y [HU2-iniciar-sesion](../HU2-iniciar-sesion/spec.md).

## Qué se construye

La pantalla «Crear cuenta» con el rol, el nombre, el correo, la contraseña, el tipo y el número de documento, el celular y, si se elige TI, la declaración del acudiente. Al salir de cada campo guía al usuario con ERR-GEN-01 a 04, y al salir del correo pregunta al backend si ya está registrado (CA8). Al enviar, muestra cada error del backend junto a su campo. Con éxito lleva a «Iniciar sesión» con el mensaje EXI-USU-01.

Además, los enlaces entre las dos pantallas: «¿No tiene cuenta? Regístrese» en inicio de sesión (P3 de HU2) y «¿Ya tiene cuenta? Inicie sesión» en el registro.

## Contrato del servicio

Tomado del código; no cambia.

### `POST /api/usuarios` · público

`ConfiguracionSeguridad.java`: `.requestMatchers(HttpMethod.POST, "/api/usuarios").permitAll()`. Controlador: `identidad/infrastructure/rest/UsuarioController.java` (`registrar`).

Entrada (`identidad/infrastructure/rest/SolicitudRegistro.java`):

```json
{
  "nombre": "Santiago Ramírez",
  "correoElectronico": "santiago.ramirez@correo.com",
  "contrasena": "********",
  "tipoDocumento": "CC",
  "numeroDocumento": "1036123456",
  "numeroCelular": "+573001234567",
  "rol": "JUGADOR",
  "autorizacionAcudiente": false
}
```

| Campo | Validación del backend | Código |
|---|---|---|
| `nombre` | `@NotBlank`; `@Size(1, 100)`; `@Pattern("^[\\p{L} ]+$")` (solo letras y espacios) | ERR-GEN-01, 03, 02 |
| `correoElectronico` | `@NotBlank`; `@Size(5, 150)`; `@Pattern("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")` | ERR-GEN-01, 03, 02 |
| `contrasena` | `@NotBlank`; longitud y composición en el dominio (política 12, PAR-USU-01 y 02); no se recorta | ERR-GEN-01, ERR-USU-12 |
| `tipoDocumento` | `@NotBlank`; `CC`, `CE`, `TI`, `PASAPORTE` o `NIT` (`domain/TipoDocumento.java`); otro valor llega como `null` | ERR-GEN-01, ERR-USU-13 |
| `numeroDocumento` | `@NotBlank`; `@Size(5, 20)`; formato según el tipo en el dominio (política 13) | ERR-GEN-01, 03, ERR-USU-13 |
| `numeroCelular` | `@NotBlank`; `@Size(max = 15)`; `@Pattern("^\\+?[0-9]+$")` (sin espacios) | ERR-GEN-01, 03, 02 |
| `rol` | `@NotBlank`; `JUGADOR` o `ADMINISTRADOR_CANCHA` (`Rol.sePuedeElegirAlRegistrarse`) | ERR-GEN-01, ERR-USU-03 |
| `autorizacionAcudiente` | Opcional; si no llega cuenta como `false` | ERR-USU-15 |

Todos menos la contraseña se recortan en los extremos (AG-06, constructor del record).

Respuesta `201` (`identidad/infrastructure/rest/RespuestaRegistro.java`):

```json
{
  "codigo": "EXI-USU-01",
  "mensaje": "Su cuenta se creó correctamente. Inicie sesión para continuar.",
  "usuario": { "id": "…", "nombre": "…", "correoElectronico": "…", "rol": "JUGADOR", "fechaRegistro": "…" }
}
```

Errores, con el formato `RespuestaError` (ya en `core/modelos.ts`):

| HTTP | Código | ¿Trae `campo`? | Cuándo | Origen |
|---|---|---|---|---|
| 400 | ERR-GEN-01 / 02 / 03 | Sí | Datos vacíos, sin formato o fuera de longitud (CA2); un mensaje por campo, todos a la vez | `ManejadorErrores.camposInvalidos` |
| 422 | ERR-USU-01 | **No** | Correo ya registrado (CA3) | `RegistrarUsuarioCasoUso`, política 1 |
| 422 | ERR-USU-02 | **No** | Tipo y número de documento ya registrados (CA4) | Política 2 |
| 422 | ERR-USU-03 | **No** | Rol no válido (CA5) | `Usuario.registrar`, política 3 |
| 422 | ERR-USU-12 | **No** | Contraseña débil (CA9) | Política 12 |
| 422 | ERR-USU-13 | **No** | Tipo desconocido o número sin el formato del tipo (CA10); el `mensaje` trae el tipo y el formato | Política 13 |
| 422 | ERR-USU-14 | **No** | TI con rol Administrador de cancha (CA12) | Política 14 |
| 422 | ERR-USU-15 | **No** | TI sin la declaración del acudiente (CA13) | Política 15 |
| 400 / 500 | ERR-GEN-07 | No | JSON ilegible o falla inesperada (AG-10) | `ManejadorErrores` |

Las reglas del dominio responden un error a la vez y sin `campo` (`ReglaNegocioException`). Cómo se ubican junto a su campo: P4.

### `GET /api/usuarios/correo-disponible?correoElectronico=…` · público

`ConfiguracionSeguridad.java`: `.requestMatchers(HttpMethod.GET, "/api/usuarios/correo-disponible").permitAll()`. Controlador: `UsuarioController.correoDisponible`; records en `identidad/infrastructure/rest/CorreoDisponible.java`.

| Caso | Respuesta |
|---|---|
| Correo libre | `200` `{ "disponible": true }` |
| Correo registrado (sin distinguir mayúsculas) | `200` `{ "disponible": false, "codigo": "ERR-USU-01", "mensaje": "Ya existe una cuenta registrada con este correo electrónico." }` |
| Sin correo | `400` con ERR-GEN-01 y `campo` |

## Diseño por capas

No cambia: el backend ya está ([`UsuarioController`](../../projects/api/src/main/java/co/edu/uco/canchaya/identidad/infrastructure/rest/UsuarioController.java), [`RegistrarUsuarioCasoUso`](../../projects/api/src/main/java/co/edu/uco/canchaya/identidad/application/usecase/RegistrarUsuarioCasoUso.java), [`Usuario`](../../projects/api/src/main/java/co/edu/uco/canchaya/identidad/domain/Usuario.java)), con sus pruebas en `UsuarioControllerTest`, `RegistrarUsuarioCasoUsoTest`, `ConsultarCorreoDisponibleCasoUsoTest`, `UsuarioTest`, `RegistroUsuarioPersistenciaTest` y `RegistroUsuarioPuntaAPuntaTest`.

Solo se agregan los textos del formato de cada tipo de documento a `catalogo-mensajes.properties`, con una prueba que los compara con el enum `TipoDocumento` (P1). El código de la aplicación no cambia.

## Pantalla

- **Prototipo:** se siguen el de celular y el de computador. Título «Crear cuenta» con su texto de apoyo y una tarjeta con, en orden: «¿Cómo usará CanchaYa? *» (dos tarjetas de opción: «Jugador · Busco y reservo canchas» y «Administrador de cancha · Publico mi escenario»), «Nombre completo *», «Correo electrónico *» (ayuda: «Con este correo iniciará sesión y recibirá las confirmaciones.»), «Contraseña *» (con su ayuda, P2), «Tipo de documento *» y «Número de documento *» (con la ayuda del formato del tipo elegido, P1), «Número de celular *» (P5), el botón «Crear cuenta» a todo el ancho y el enlace «¿Ya tiene cuenta? Inicie sesión». En celular las opciones de rol van una debajo de la otra y la tarjeta ocupa el ancho; en computador la tarjeta queda centrada con ancho máximo, las dos opciones de rol en una fila y el tipo y el número de documento en otra.
  - Se agrega lo que el prototipo no muestra: la casilla de la declaración del acudiente cuando se elige TI (CA13, P6).
  - No se construye: la etiqueta «HU1 · REGISTRO DE USUARIO», el pie de página, la barra superior con «Buscar canchas», «Iniciar sesión», «Crear cuenta» y modo oscuro (HU4, como en HU2), y el botón para ver la contraseña (P7).
- **Ruta:** `/registro` en `app.routes.ts`, **pública** (AG-11), con `loadComponent`.
- **Componentes y servicios:**
  - `identidad/registro/registro.ts` (+ `.html`, `.scss`, `.spec.ts`): componente standalone con formulario reactivo. Angular Material `MatFormField`, `MatInput`, `MatSelect`, `MatRadioGroup` (las dos tarjetas de rol), `MatCheckbox`, `MatButton` y `MatError`/`MatHint`.
  - `identidad/usuarios.service.ts`: `registrar(datos)` llama a `POST {apiUrl}/usuarios` y devuelve el `mensaje` de la respuesta; `correoDisponible(correo)` llama a `GET {apiUrl}/usuarios/correo-disponible` y devuelve `null` si está libre o el `mensaje` de ERR-USU-01 si no. Como un `@Service` de Spring que envuelve un cliente HTTP.
  - `identidad/tipos-documento.ts`: la lista fija de tipos para el `mat-select` (código y nombre visible: «Cédula de ciudadanía (CC)», «Cédula de extranjería (CE)», «Tarjeta de identidad (TI)», «Pasaporte», «NIT»). PAR-USU-03 es una regla fija (P8).
  - `core/validadores.ts`: las validaciones que repiten las anotaciones del backend sobre el valor recortado (`sinSoloEspacios`, `formato`, `longitud`) y el `ErrorStateMatcher` `soloTocados`. Salen del componente de inicio de sesión de HU2, que ahora las importa de aquí, para no copiarlas en cada formulario.
  - `identidad/inicio-sesion/`: el enlace «¿No tiene cuenta? Regístrese» a `/registro`. El aviso con EXI-USU-01 ya lo muestra la pantalla (`avisoSesion`, el mismo que usa ERR-GEN-05).
- **Formulario:** validaciones que solo guían (AC-03.1, AG-01) y que repiten las de `SolicitudRegistro`. Los textos salen de `MensajesService`:

  | Campo | Al salir del campo (CA6, CA7) | Mensaje |
  |---|---|---|
  | `rol` | Obligatorio (P9) | `obligatorio('rol')` |
  | `nombre` | Obligatorio; longitud 1 a 100; solo letras y espacios (`^[\p{L} ]+$`, sobre el valor recortado) | `obligatorio`, `longitud('nombre', 1, 100)`, `formatoInvalido('nombre')` |
  | `correoElectronico` | Obligatorio; longitud 5 a 150; formato, sobre el valor recortado. Si es válido, pregunta a `correo-disponible` (CA8). Si la consulta falla no se muestra nada (al registrarse el backend vuelve a revisar, CA3), y si la respuesta llega cuando el correo ya cambió, se descarta | `obligatorio`, `longitud`, `formatoInvalido`, y el `mensaje` de ERR-USU-01 tal como llega |
  | `contrasena` | `type="password"` (AG-13). Solo obligatorio; la longitud y la composición las decide el backend (P2) | `obligatorio('contrasena')` |
  | `tipoDocumento` | Obligatorio | `obligatorio('tipoDocumento')` |
  | `numeroDocumento` | Obligatorio; longitud 5 a 20. El formato del tipo lo decide el backend (CA10, P1) | `obligatorio`, `longitud('numeroDocumento', 5, 20)` |
  | `numeroCelular` | Obligatorio; máximo 15; `^\+?[0-9]+$` | `obligatorio`, `longitud('numeroCelular', 0, 15)`, `formatoInvalido('numeroCelular')` |
  | `autorizacionAcudiente` | Solo se muestra con TI; no se valida en la pantalla (P6) | — |

  - Un campo con solo espacios cuenta como vacío (AG-06), y se envían recortados todos menos la contraseña.
  - Al pulsar «Crear cuenta» con errores, se muestran todos (AG-03) y no sale la petición (CA2).
  - Mientras espera la respuesta, el botón queda deshabilitado para no enviar dos veces.
  - El error de un campo solo se muestra cuando ya se salió de él o se intentó enviar (`ErrorStateMatcher` como en HU2).
- **Respuestas del backend:**
  - `201`: navega a `/iniciar-sesion` con el `mensaje` (EXI-USU-01) en el `state` (CA1, CA11). El formulario se descarta al salir de la pantalla.
  - `400` con `campo`: cada `mensaje` junto a su campo (CA2).
  - `422` de una regla del dominio: el `mensaje` tal como llega, junto al campo del código (P4): ERR-USU-01 → correo, 02 y 13 → número de documento, 12 → contraseña, 14 → tipo de documento, 15 → declaración del acudiente, 03 → rol.
  - Un error sin `campo` cuyo código no está en la tabla de P4: el `mensaje` en un aviso arriba del botón, como en HU2. Sin `RespuestaError` (sin conexión o 500): `mensajes.texto('ERR-GEN-07')` (AG-10).
  - Con cualquier error se conservan los datos y se borra la contraseña (CA3, CA4, AG-04).
- **CA en la pantalla:** filas «Pantalla» de la tabla siguiente, con `HttpTestingController` en lugar del backend y un `Router` de prueba.

## Criterios de aceptación → pruebas

Las filas REST, Caso de uso, Dominio y Punta a punta ya existen; las de Pantalla son nuevas.

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| CA1 | Registra y responde 201 con EXI-USU-01, sin datos sensibles | `UsuarioControllerTest.ca1RegistraYRespondeConElMensajeDeExito`, `RegistroUsuarioPuntaAPuntaTest.ca1_…` | REST, Punta a punta |
| CA1 | `registrar` hace `POST /usuarios` con los datos recortados (menos la contraseña) y devuelve el `mensaje` | `usuarios.service.spec.ts` · `it('CA1: …')` | Pantalla |
| CA1, CA11 | Con `201` navega a `/iniciar-sesion` y esa pantalla muestra EXI-USU-01 | `registro.spec.ts` · `it('CA1: …')` e `inicio-sesion.spec.ts` (ya prueba el aviso del `state`) | Pantalla |
| CA2 | Datos inválidos: 400 con todos los errores | `UsuarioControllerTest.ca2…`, `RegistroUsuarioPuntaAPuntaTest.ca2_…` | REST, Punta a punta |
| CA2 | Con errores al pulsar «Crear cuenta» se muestran todos y **no** sale la petición | `registro.spec.ts` · `it('CA2: …')` con `httpTesting.expectNone` | Pantalla |
| CA2 | Un 400 con `campo` pone cada `mensaje` junto a su campo | `registro.spec.ts` · `it('CA2: muestra junto a su campo los errores del backend')` | Pantalla |
| CA3 | Correo repetido: 422 con ERR-USU-01 | `UsuarioControllerTest.ca3…`, `RegistrarUsuarioCasoUsoTest.ca3…` | REST, Caso de uso |
| CA3, CA4 | Con ERR-USU-01 / 02 el `mensaje` va junto al correo / al número de documento, se conservan los datos y se borra la contraseña | `registro.spec.ts` · `it('CA3: …')`, `it('CA4: …')` | Pantalla |
| CA4 | Documento repetido: 422 con ERR-USU-02 | `RegistrarUsuarioCasoUsoTest.ca4…`, `RegistroUsuarioPersistenciaTest.ca4_…` | Caso de uso, Persistencia |
| CA5 | Un rol que no es Jugador ni Administrador de cancha: ERR-USU-03 | `UsuarioControllerTest.ca5…`, `UsuarioTest` | REST, Dominio |
| CA5 | La pantalla solo ofrece Jugador y Administrador de cancha | `registro.spec.ts` · `it('CA5: …')` | Pantalla |
| CA6 | Un campo correcto no muestra mensaje al salir de él | `registro.spec.ts` · `it('CA6: …')` | Pantalla |
| CA7 | Al salir de un campo con error se muestra ERR-GEN-01, 02 o 03 junto a él (un caso por campo) | `registro.spec.ts` · `it('CA7: …')` | Pantalla |
| CA8 | `correo-disponible` responde disponible o ERR-USU-01 | `UsuarioControllerTest.ca8…`, `RegistroUsuarioPuntaAPuntaTest.ca8_…` | REST, Punta a punta |
| CA8 | Al salir del correo válido consulta `correo-disponible` y, si no está libre, muestra el `mensaje` junto al campo; con un correo sin formato no consulta | `registro.spec.ts` · `it('CA8: …')` | Pantalla |
| CA9 | Contraseña débil: ERR-USU-12 | `RegistrarUsuarioCasoUsoTest.ca9…` | Caso de uso |
| CA9 | El `mensaje` de ERR-USU-12 va junto a la contraseña | `registro.spec.ts` · `it('CA9: …')` | Pantalla |
| CA10 | ERR-USU-13 con el tipo y el formato | `UsuarioControllerTest.ca10…` | REST |
| CA10 | El `mensaje` de ERR-USU-13 va junto al número de documento | `registro.spec.ts` · `it('CA10: …')` | Pantalla |
| CA11 | Quien se acaba de registrar puede iniciar sesión sin verificar el correo | `InicioSesionPuntaAPuntaTest.ca1_…` (se registra por `POST /api/usuarios` y luego inicia sesión) | Punta a punta |
| CA12 | TI con Administrador de cancha: ERR-USU-14 | `UsuarioTest.ca12…` | Dominio |
| CA12 | El `mensaje` de ERR-USU-14 va junto al tipo de documento | `registro.spec.ts` · `it('CA12: …')` | Pantalla |
| CA13 | TI sin la declaración: ERR-USU-15; si no llega, cuenta como no aceptada | `UsuarioTest.ca13…`, `UsuarioControllerTest.ca13…` | Dominio, REST |
| CA13 | La casilla aparece solo con TI, su valor se envía en `autorizacionAcudiente` y ERR-USU-15 se muestra junto a ella | `registro.spec.ts` · `it('CA13: …')` | Pantalla |
| AG-10 | Sin `RespuestaError` (status 0 o 500) muestra ERR-GEN-07 | `registro.spec.ts` · `it('AG-10: …')` | Pantalla |

## Preguntas abiertas

Ninguna. Las nueve se resolvieron el 1-dic-2026 con la recomendación:

- **P1 · Ayuda del formato de cada tipo de documento → opción A.** Se agregan `formato.numeroDocumento.CC`, `.CE`, `.TI`, `.PASAPORTE` y `.NIT` a `catalogo-mensajes.properties` y se regenera `catalogo-mensajes.json` con `scripts/exportar_docs.py`. La pantalla muestra la ayuda del tipo elegido. Una prueba del backend compara esos textos con `TipoDocumento.getFormatoEsperado()` para que no digan cosas distintas. El dominio no cambia. Es el único cambio al backend.
- **P2 · Contraseña: solo obligatoria en la pantalla.** La ayuda debajo del campo es `mensajes.texto('ERR-USU-12')`, así la pantalla no repite el 8 de PAR-USU-01. Si cambia el parámetro, solo hay que actualizar ese texto del catálogo. ERR-USU-12 lo responde el backend al enviar (CA9).
- **P3 · No se valida el formato del documento según el tipo en la pantalla.** Solo obligatorio y de 5 a 20 caracteres. Así lo piden CA7 y CA10, y RT-01 no deja duplicar en la pantalla las expresiones del dominio. Con la ayuda de P1 el usuario ve el formato antes de enviar.
- **P4 · Errores del dominio sin `campo` → opción A.** Una tabla de presentación asigna cada código a su campo (ERR-USU-01 → correo; 02 y 13 → número de documento; 03 → rol; 12 → contraseña; 14 → tipo de documento; 15 → declaración del acudiente) y el `mensaje` se muestra junto a él. Un código que no esté en la tabla se muestra en el aviso de arriba del botón, como en HU2, para que ningún error se pierda.
- **P5 · Celular.** La ayuda es `formatoEsperado('numeroCelular')` del catálogo y «+57» va como texto de muestra (`placeholder`), no como valor. Si fuera un valor ya escrito, el campo nunca estaría vacío y el backend aceptaría «+57» solo (ver «Para reportar»). **Reemplazada (1-dic-2026)** por [HU1-formato-celular](../HU1-formato-celular/spec.md): el celular se pide con un selector de indicativo con banderas y el número aparte, y el backend exige el formato del país (política 17, ERR-USU-17).
- **P6 · Declaración del acudiente.** La casilla aparece solo cuando el tipo es TI, sin importar el rol, y se oculta y se desmarca si se cambia el tipo. La pantalla no la exige ni bloquea TI para el administrador: ERR-USU-14 y 15 los responde el backend (RT-01) y salen junto al tipo de documento y junto a la casilla (P4). Rótulo: «Declaro que cuento con la autorización de mi padre, madre o acudiente para registrarme.»
- **P7 · Sin botón para ver la contraseña.** La HU dice «nunca se muestra», AG-13 pide un campo oculto y en HU2 tampoco está.
- **P8 · Lista de tipos fija en `identidad/tipos-documento.ts`**, solo con el código y el nombre visible. PAR-USU-03 es una regla fija y el backend no tiene un servicio que la entregue. Los formatos no van ahí: salen del catálogo (P1).
- **P9 · Jugador marcado al abrir la pantalla**, como en el prototipo. Con un rol siempre marcado ERR-USU-03 casi nunca saldrá en la pantalla, pero igual queda en la tabla de P4.

**Para reportar (no bloquea HU1):** el `@Pattern("^\\+?[0-9]+$")` de `numeroCelular` en `SolicitudRegistro` acepta un número muy corto (por ejemplo «+57» o «1»), porque el campo solo tiene longitud máxima. Si se quiere una longitud mínima, hay que definirla en el requisito de información (Excel) y luego en el backend.

## Fuera de alcance

- La barra superior del prototipo (logo, «Buscar canchas», «Iniciar sesión», «Crear cuenta» y modo oscuro): el menú de usuario es HU4.
- El botón para ver la contraseña (P7).
- Validar en la pantalla la composición de la contraseña o el formato del documento según el tipo (P2, P3).
- Iniciar sesión automáticamente después de registrarse: CA1 lleva a la pantalla de inicio de sesión.
- Cambios al backend, salvo los textos del catálogo y su prueba (P1).
