# HU3 · Actualizar mi perfil (solo la pantalla)

**Estado:** Implementada (backend, antes de `specs/`, #10) · Implementada (pantalla, 3-dic-2026; aprobada el mismo día) · **HU:** [HU3](../../docs/historias/HU3.md) · **Módulo:** Identidad y acceso (`co.edu.uco.canchaya.identidad`) · **Alcance:** solo la pantalla

El backend se implementó antes de que existiera esta carpeta (#10, y la política 17 con [HU1-formato-celular](../HU1-formato-celular/spec.md)), así que esta especificación cubre **solo la pantalla** y el contrato se copia del código real. Reutiliza lo que dejaron HU1 y HU2: `MensajesService`, `RespuestaError`, `core/validadores.ts`, `SesionService`, `sesionGuard`, el interceptor que agrega el token, la lista de indicativos con banderas y el estilo de la tarjeta.

## Fuentes

- HU: [HU3](../../docs/historias/HU3.md), CA1 a CA9 y la conversación (el documento y el rol se muestran solo para leer; la contraseña vacía conserva la actual; el usuario sale del token).
- Dominio: [Usuario](../../docs/dominio/usuario.md), responsabilidad `actualizarPerfil` (políticas 5, 8, 9, 10, 11, 12 y 17). Ya implementadas en `Usuario.actualizarPerfil`, `ActualizarPerfilCasoUso` y `ConsultarPerfilCasoUso`.
- Mensajes ([mensajes.md](../../docs/especificacion/mensajes.md)): EXI-USU-02, ERR-GEN-01 a 04, ERR-USU-08, 09, 10, 11, 12 y 17, y ERR-GEN-07 para fallas inesperadas (AG-10). Todos están en `core/catalogo-mensajes.json`, con los `campos` y `formatos` que usa el formulario (`nombre`, `correoElectronico`, `numeroCelular`, `numeroCelularSinIndicativo`, `numeroCelular.<ISO>`).
- Parámetros ([parametros.md](../../docs/especificacion/parametros.md)): PAR-USU-01, PAR-USU-02 y PAR-USU-13, todos **Definidos**. La pantalla no lee ninguno: la contraseña la valida el backend y los indicativos salen de `identidad/indicativos-celular.ts`.
- Aspectos generales: AG-01 y AG-02 (validar al salir del campo), AG-03, AG-04, AG-06, AG-10, AG-11 (ruta con sesión), AG-13 (campo oculto), **AG-14** (la fecha de registro no se muestra, P2), AG-15 (documento y celular solo para su dueño), AG-21.
- Decisiones: D12 (contraseña), D37 (sesión en el dispositivo).
- Prototipo: [03 Mi perfil](../../docs/prototipos/README.md) ([celular](../../docs/prototipos/celular/03-mi-perfil.png), [computador](../../docs/prototipos/computador/03-mi-perfil.png)).
- Frontend: [projects/web/AGENTS.md](../../projects/web/AGENTS.md), `identidad/registro/` (formulario y selector de indicativo), `identidad/sesion.service.ts`, `core/sesion.guard.ts`, `core/sesion.interceptor.ts`, [HU1-registrar-usuario](../HU1-registrar-usuario/spec.md) y [HU2-iniciar-sesion](../HU2-iniciar-sesion/spec.md).

## Qué se construye

La pantalla «Mi perfil» (`/mi-perfil`, con sesión). Al abrir, pide al backend los datos del usuario de la sesión y llena el formulario: nombre, correo, celular (indicativo con bandera y número, como en el registro) y la nueva contraseña vacía. Debajo, el documento y el rol como texto, no como campos. Al salir de cada campo guía con ERR-GEN-01 a 03. Al guardar, muestra EXI-USU-02 y el formulario con los datos que devolvió el backend, o cada error junto a su campo.

## Contrato del servicio

Tomado del código; no cambia. Las dos rutas exigen sesión (`ConfiguracionSeguridad.java`: no están en la lista de `permitAll`, caen en `.anyRequest().authenticated()`). Controlador: `identidad/infrastructure/rest/UsuarioController.java`.

### `GET /api/usuarios/{id}` · con sesión

`consultarPerfil`: el solicitante sale del token (`sub` y `rol`), el `id` de la ruta. Respuesta `200` (`identidad/infrastructure/rest/RespuestaPerfil.java`, sin `codigo` ni `mensaje` por `@JsonInclude(NON_NULL)`):

```json
{
  "perfil": {
    "id": "…",
    "nombre": "Santiago Ramírez",
    "correoElectronico": "santiago.ramirez@correo.com",
    "numeroCelular": "+573004567812",
    "tipoDocumento": "CC",
    "numeroDocumento": "1036654321",
    "rol": "JUGADOR"
  }
}
```

No trae la contraseña (AG-13) ni la fecha de registro (AG-14).

### `PUT /api/usuarios/{id}` · con sesión

`actualizarPerfil`. Entrada (`identidad/infrastructure/rest/SolicitudActualizarPerfil.java`):

```json
{
  "nombre": "Santiago Ramírez",
  "correoElectronico": "santiago.ramirez@correo.com",
  "numeroCelular": "+573004567812",
  "nuevaContrasena": "clave2026"
}
```

| Campo | Validación del backend | Código |
|---|---|---|
| `nombre` | `@NotBlank`; `@Size(1, 100)`; `@Pattern("^[\\p{L} ]+$")` | ERR-GEN-01, 03, 02 |
| `correoElectronico` | `@NotBlank`; `@Size(5, 150)`; `@Pattern("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")`; otro usuario con ese correo, sin distinguir mayúsculas (política 10) | ERR-GEN-01, 03, 02, ERR-USU-10 |
| `numeroCelular` | `@NotBlank`; `@Size(max = 15)`; `@Pattern("^\\+?[0-9]+$")`; formato del país (política 17, se revisa aunque no cambie) | ERR-GEN-01, 03, 02, ERR-USU-17 |
| `nuevaContrasena` | Opcional: `null` o vacía conserva la actual (CA4). Si trae algo, política 12; no se recorta | ERR-USU-12 |
| `tipoDocumento`, `numeroDocumento`, `rol` | Opcionales. Si llegan y son distintos a los guardados (política 11) | ERR-USU-11 |

Todos menos la contraseña se recortan en los extremos (AG-06, constructor del record).

Respuesta `200`: el mismo `RespuestaPerfil` con `"codigo": "EXI-USU-02"` y `"mensaje": "Su perfil se actualizó correctamente."` además de `perfil` con los datos guardados.

Errores, con el formato `RespuestaError` (`core/modelos.ts`). Códigos HTTP de `transversal/infrastructure/rest/ManejadorErrores.java`:

| HTTP | Código | ¿Trae `campo`? | Cuándo | Origen |
|---|---|---|---|---|
| 400 | ERR-GEN-01 / 02 / 03 | Sí | Datos vacíos, sin formato o fuera de longitud (CA2); todos a la vez | `ManejadorErrores.camposInvalidos` |
| 404 | ERR-USU-08 | No | El `id` no existe o no es un UUID (GET y PUT) | Política 8 |
| 403 | ERR-USU-09 | No | El `id` no es el del usuario de la sesión (GET y PUT, CA6) | Política 9 |
| 422 | ERR-USU-10 | No | Correo de otro usuario (CA3) | Política 10 |
| 422 | ERR-USU-11 | No | Documento o rol distinto al guardado (CA5) | Política 11 |
| 422 | ERR-USU-12 | No | Contraseña nueva débil (CA8) | Política 12 |
| 422 | ERR-USU-17 | No | Celular sin indicativo admitido o sin el formato de su país (CA9) | Política 17 |
| 401 | ERR-GEN-05 | No | Sin sesión o con el token vencido: lo atiende `sesion.interceptor.ts` (lleva a iniciar sesión) | `RespuestaSinSesion` |
| 400 / 500 | ERR-GEN-07 | No | JSON ilegible o falla inesperada (AG-10) | `ManejadorErrores` |

## Diseño por capas

No cambia: el backend ya está ([`UsuarioController`](../../projects/api/src/main/java/co/edu/uco/canchaya/identidad/infrastructure/rest/UsuarioController.java), [`ActualizarPerfilCasoUso`](../../projects/api/src/main/java/co/edu/uco/canchaya/identidad/application/usecase/ActualizarPerfilCasoUso.java), [`ConsultarPerfilCasoUso`](../../projects/api/src/main/java/co/edu/uco/canchaya/identidad/application/usecase/ConsultarPerfilCasoUso.java), [`Usuario`](../../projects/api/src/main/java/co/edu/uco/canchaya/identidad/domain/Usuario.java)), con sus pruebas en `UsuarioActualizarPerfilTest`, `ActualizarPerfilCasoUsoTest`, `ConsultarPerfilCasoUsoTest`, `PerfilUsuarioPersistenciaTest`, `PerfilControllerTest` y `PerfilPuntaAPuntaTest`.

## Pantalla

- **Prototipo:** se siguen el de celular y el de computador. Título «Mi perfil» y una tarjeta con, en orden: «Nombre completo *», «Correo electrónico *», «Número de celular *», «Nueva contraseña» (con la ayuda «Déjela vacía si no quiere cambiarla.» seguida de `mensajes.texto('ERR-USU-12')`, como en el registro), «Documento» (`CC 1036654321`) y «Rol» (`Jugador`) como texto, y el botón «Guardar cambios». En celular todo va en una columna y el botón a todo el ancho; en computador la tarjeta queda centrada con ancho máximo, el documento y el rol en una fila y el botón a la izquierda con su ancho.
  - Diferencias: el celular se pide con el selector de indicativo con bandera y el número aparte, como en el registro ([HU1-formato-celular](../HU1-formato-celular/spec.md)); el prototipo muestra un solo campo. **No** se muestra «Registrado el» (P2). El correo y el celular van cada uno en su fila también en el computador, como en el registro: juntos no caben sin cortar el número de celular. El documento y el rol van sin el recuadro con fondo ni el título «No se pueden modificar» del prototipo (pedido del desarrollador al revisar la pantalla, 3-dic-2026).
  - No se construye: la etiqueta «HU3 · MI PERFIL», el pie de página y la barra superior con el menú de usuario y el modo oscuro (HU4, como en HU1 y HU2).
- **Ruta:** `/mi-perfil` en `app.routes.ts`, **con sesión** (`canActivate: [sesionGuard]`, AG-11) y `loadComponent`. Por ahora solo se llega escribiendo la dirección: el enlace va en el menú de usuario de HU4 (P3).
- **Componentes y servicios:**
  - `identidad/sesion.service.ts`: `idUsuario()` devuelve el `sub` del token guardado (P1). No valida el token: eso lo hace el backend.
  - `identidad/usuarios.service.ts`: `consultarPerfil(id)` llama a `GET {apiUrl}/usuarios/{id}` y devuelve `perfil`; `actualizarPerfil(id, datos)` llama a `PUT {apiUrl}/usuarios/{id}` con los datos recortados (menos la contraseña) y devuelve `{ mensaje, perfil }`. Si la nueva contraseña está vacía, no se envía (CA4). No envía documento ni rol (P4).
  - `identidad/indicativos-celular.ts`: `unirCelular(codigo, numero)` (lo que hoy hace el registro: `+57` + número) y `separarCelular(numeroCelular)` (el país cuyo indicativo es el comienzo del número y el resto; ningún indicativo es el comienzo de otro). También `paisDe(codigo)` (el país con su indicativo y su bandera), que antes era un mapa privado del registro. El registro pasa a usar `unirCelular` y `paisDe` (P5).
  - `identidad/roles.ts`: el nombre visible de cada rol («Jugador», «Administrador de cancha», «Administrador del sistema»), como `tipos-documento.ts`.
  - `identidad/perfil/perfil.ts` (+ `.html`, `.scss`, `.spec.ts`): componente standalone con formulario reactivo. Angular Material `MatFormField`, `MatInput`, `MatSelect` (indicativo), `MatButton` y `MatError`/`MatHint`.
- **Carga:** al abrir, `consultarPerfil(sesion.idUsuario())`. Mientras llega no se muestra el formulario. Con el `200` se llena: nombre, correo, `separarCelular` en indicativo y número (P6), contraseña vacía; documento y rol como texto. Si falla: el `mensaje` de la `RespuestaError` en el aviso (ERR-USU-08 o 09), o ERR-GEN-07 sin `RespuestaError`, y no se muestra el formulario. El 401 lo atiende el interceptor. Si `idUsuario()` devuelve `null` (hay un token guardado pero no se puede leer), no se hace la petición y se muestra ERR-GEN-07.
- **Formulario:** validaciones que solo guían (AC-03.1, AG-01) y repiten las de `SolicitudActualizarPerfil`, sobre el valor recortado. Los textos salen de `MensajesService`:

  | Campo | Al salir del campo (CA7) | Mensaje |
  |---|---|---|
  | `nombre` | Obligatorio; longitud 1 a 100; `^[\p{L} ]+$` | `obligatorio`, `longitud('nombre', 1, 100)`, `formatoInvalido('nombre')` |
  | `correoElectronico` | Obligatorio; longitud 5 a 150; formato. **No** consulta `correo-disponible` (P7) | `obligatorio`, `longitud`, `formatoInvalido` |
  | `indicativo` | Siempre tiene valor | — |
  | `numeroCelular` | Obligatorio; `^[0-9]+$`. La cantidad de dígitos y el primer dígito los decide el backend (ERR-USU-17), como en el registro | `obligatorio('numeroCelular')`; `texto('ERR-GEN-02', nombreCampo('numeroCelular'), formatoEsperado('numeroCelularSinIndicativo'))` |
  | `nuevaContrasena` | `type="password"` (AG-13), `autocomplete="new-password"`. Sin validación en la pantalla: es opcional y la longitud y la composición las decide el backend (CA8) | — |

  - Ayuda del celular: «Formato: » + `formatoEsperado('numeroCelular.<ISO>')` del país elegido, como en el registro.
  - Al pulsar «Guardar cambios» con errores se muestran todos (AG-03) y no sale la petición (CA2).
  - Mientras espera la respuesta, el botón queda deshabilitado.
  - El error de un campo solo se muestra cuando ya se salió de él o se intentó enviar (`soloTocados`).
- **Respuestas del backend al guardar:**
  - `200`: se llena el formulario con el `perfil` que respondió el backend (no con lo escrito), se vacía la nueva contraseña, se marca como no tocado y se muestra el `mensaje` (EXI-USU-02) en un aviso de éxito (`<output>`, que tiene el rol `status`) arriba del botón (CA1, CA4). El aviso se quita al volver a guardar.
  - `400` con `campo`: cada `mensaje` junto a su campo; `numeroCelular` va junto al número (CA2).
  - `422` de una regla del dominio, junto a su campo (tabla de presentación, como P4 de HU1): ERR-USU-10 → correo (CA3), ERR-USU-12 → nueva contraseña (CA8), ERR-USU-17 → número de celular (CA9).
  - Un error sin `campo` que no está en esa tabla (ERR-USU-08, 09, 11): el `mensaje` en el aviso de error arriba del botón (CA5, CA6). Sin `RespuestaError` (sin conexión o 500): `mensajes.texto('ERR-GEN-07')` (AG-10).
  - Con cualquier error se conservan los datos escritos y se borra la nueva contraseña (AG-04).
- **CA en la pantalla:** filas «Pantalla» de la tabla siguiente, con `HttpTestingController` en lugar del backend.

## Criterios de aceptación → pruebas

Las filas Dominio, Caso de uso, Persistencia, REST y Punta a punta ya existen; las de Pantalla son nuevas.

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| CA1 | Guarda los cambios y responde 200 con EXI-USU-02 y los datos actualizados | `UsuarioActualizarPerfilTest.ca1CambiaLosDatosDelPerfil`, `ActualizarPerfilCasoUsoTest.ca1GuardaLosCambios`, `PerfilUsuarioPersistenciaTest.ca1_…`, `PerfilControllerTest.ca1GuardaYRespondeConElMensajeDeExitoYLosDatosActualizados`, `PerfilPuntaAPuntaTest.ca1_…` | Dominio, Caso de uso, Persistencia, REST, Punta a punta |
| CA1 | `idUsuario()` devuelve el `sub` del token guardado, y `null` sin sesión | `sesion.service.spec.ts` · `it('CA1: …')` | Pantalla |
| CA1 | `consultarPerfil` hace `GET /usuarios/{id}`; `actualizarPerfil` hace `PUT /usuarios/{id}` con los datos recortados, sin documento ni rol, y devuelve `mensaje` y `perfil` | `usuarios.service.spec.ts` · `it('CA1: …')` | Pantalla |
| CA1 | Al abrir llena el formulario con el perfil (celular separado en indicativo y número) y muestra el documento y el rol solo para leer | `perfil.spec.ts` · `it('CA1: llena el formulario…')` | Pantalla |
| CA1 | Con `200` muestra EXI-USU-02 y el formulario con el `perfil` que respondió el backend | `perfil.spec.ts` · `it('CA1: muestra el mensaje de éxito…')` | Pantalla |
| CA1 | `unirCelular` y `separarCelular` con cada país | `indicativos-celular.spec.ts` · `it('CA1: …')` | Pantalla |
| CA2 | Datos inválidos: 400 con todos los errores | `PerfilControllerTest.ca2…` | REST |
| CA2 | Con errores al pulsar «Guardar cambios» se muestran todos y **no** sale la petición | `perfil.spec.ts` · `it('CA2: …')` con `httpTesting.expectNone` | Pantalla |
| CA2 | Un 400 con `campo` pone cada `mensaje` junto a su campo | `perfil.spec.ts` · `it('CA2: muestra junto a su campo los errores del backend')` | Pantalla |
| CA3 | Correo de otro usuario: ERR-USU-10; su propio correo no cuenta | `ActualizarPerfilCasoUsoTest.ca3…`, `PerfilUsuarioPersistenciaTest.ca3_…`, `PerfilControllerTest.ca3…`, `PerfilPuntaAPuntaTest.ca3_…` | Caso de uso, Persistencia, REST, Punta a punta |
| CA3 | El `mensaje` de ERR-USU-10 va junto al correo, se conservan los datos y se borra la nueva contraseña | `perfil.spec.ts` · `it('CA3: …')` | Pantalla |
| CA4 | Sin nueva contraseña se conserva la actual | `UsuarioActualizarPerfilTest.ca4…`, `ActualizarPerfilCasoUsoTest.ca4…`, `PerfilUsuarioPersistenciaTest.ca4_…`, `PerfilControllerTest.ca4…`, `PerfilPuntaAPuntaTest.ca4_…` | Dominio, Caso de uso, Persistencia, REST, Punta a punta |
| CA4 | Con la nueva contraseña vacía no se envía `nuevaContrasena`; con algo escrito, se envía tal cual | `perfil.spec.ts` · `it('CA4: …')` | Pantalla |
| CA5 | Documento o rol distinto: ERR-USU-11 | `ActualizarPerfilCasoUsoTest.ca5…`, `PerfilControllerTest.ca5…`, `PerfilPuntaAPuntaTest.ca5_…` | Caso de uso, REST, Punta a punta |
| CA5 | El documento y el rol se muestran como texto (no son campos del formulario); si llega ERR-USU-11, el `mensaje` va en el aviso | `perfil.spec.ts` · `it('CA5: …')` | Pantalla |
| CA6 | Otro usuario: 403 con ERR-USU-09 (GET y PUT) | `ConsultarPerfilCasoUsoTest.ca6…`, `ActualizarPerfilCasoUsoTest.ca6…`, `PerfilControllerTest.ca6…`, `PerfilPuntaAPuntaTest.ca6_…` | Caso de uso, REST, Punta a punta |
| CA6 | La pantalla pide el perfil del `id` de la sesión; un 403 al abrir o al guardar muestra el `mensaje` en el aviso | `perfil.spec.ts` · `it('CA6: …')` | Pantalla |
| CA7 | Al salir de un campo con error se muestra ERR-GEN-01, 02 o 03 junto a él (un caso por campo); un campo correcto no muestra nada | `perfil.spec.ts` · `it('CA7: …')` | Pantalla |
| CA8 | Contraseña débil: ERR-USU-12 | `ActualizarPerfilCasoUsoTest.ca8…`, `PerfilControllerTest.ca8…`, `PerfilPuntaAPuntaTest.ca8_…` | Caso de uso, REST, Punta a punta |
| CA8 | El `mensaje` de ERR-USU-12 va junto a la nueva contraseña | `perfil.spec.ts` · `it('CA8: …')` | Pantalla |
| CA9 | Celular sin el formato de su país: ERR-USU-17 | `UsuarioActualizarPerfilTest.hu3Ca9CelularInvalidoDaErrUsu17YNadaCambia` | Dominio |
| CA9 | El selector ofrece los indicativos admitidos, se envía `+<indicativo><número>` y el `mensaje` de ERR-USU-17 va junto al número | `perfil.spec.ts` · `it('CA9: …')` | Pantalla |
| AG-10 | Sin `RespuestaError` (status 0 o 500) muestra ERR-GEN-07, al abrir y al guardar | `perfil.spec.ts` · `it('AG-10: …')` | Pantalla |

## Preguntas abiertas

Ninguna. Las siete se resolvieron el 3-dic-2026 con la recomendación:

- **P1 · El `id` del usuario sale del token → opción A.** `SesionService.idUsuario()` lee el `sub` del token guardado (la parte del medio del JWT, en base64). No es una regla de negocio: el backend igual revisa que el `id` sea el del token (política 9, CA6). El backend no cambia.
- **P2 · «Registrado el» no se muestra.** AG-14 dice que la fecha de registro no se muestra en pantalla y `RespuestaPerfil` no la devuelve. La diferencia del prototipo se reporta («Para reportar»).
- **P3 · Solo la ruta `/mi-perfil`, con sesión.** El enlace se agrega con el menú de usuario de HU4. Para probar se escribe la dirección.
- **P4 · El `PUT` no envía documento ni rol.** La pantalla los muestra como texto y no como campos, así que el usuario no puede cambiarlos; CA5 solo se ve si alguien manipula la petición (lo prueba el backend). Si llegara ERR-USU-11, va en el aviso.
- **P5 · Selector de indicativo → opción A.** `unirCelular` y `separarCelular` van en `indicativos-celular.ts` y las usan el registro y el perfil; el HTML y el SCSS del selector se repiten en `perfil.html`. No se hace un componente propio con `ControlValueAccessor`.
- **P6 · Celular guardado sin indicativo admitido** (por ejemplo `+3005697411`): el selector queda en Colombia y el campo con los dígitos sin el `+`. Si se guarda sin corregir, el backend responde ERR-USU-17 junto al número.
- **P7 · No se consulta `correo-disponible` al salir del correo.** HU3 no lo pide y esa ruta no excluye al propio usuario; ERR-USU-10 llega al guardar (CA3).
- **P8 · Código compartido con el registro (3-dic-2026, después de P5).** El análisis de SonarQube Cloud del PR marcó 56 líneas repetidas entre `perfil.ts` y `registro.ts` (el mensaje de cada error del formulario y la ubicación de los errores del backend). Esas dos funciones pasan a `core/errores-formulario.ts` (`mensajeDeCampo`, `erroresDe` y `mostrarErroresDelBackend`) y las usan las dos pantallas; cada una conserva su tabla de qué código va junto a qué campo. El formato del correo pasa a `core/validadores.ts` (`formatoCorreo`), escrito sin expresión regular para que un texto largo no lo demore (S8786), con el mismo criterio que el `@Pattern` del backend. El HTML del selector de indicativo sigue repetido (P5): Sonar no lo cuenta como duplicado. Con las demás incidencias de ese análisis: el número de celular es `type="text"` con `inputmode="numeric"`, porque `autocomplete="tel-national"` no es válido con `type="tel"` (S6840); también en el registro.

**Para reportar (no bloquea HU3):** el prototipo «03 Mi perfil» muestra «Registrado el 16/09/2026», pero AG-14 dice que las fechas de registro no se muestran en pantalla (P2). Se corrige en el prototipo o se aclara en AG-14.

## Fuera de alcance

- La barra superior del prototipo (menú de usuario, «Buscar canchas», «Mis reservas», modo oscuro) y el enlace a «Mi perfil»: HU4 (P3).
- «Registrado el» (P2, AG-14).
- Pedir la contraseña actual para cambiarla, o un botón para ver la contraseña: la HU no lo pide.
- Validar en la pantalla la composición de la contraseña o la cantidad de dígitos del celular: lo decide el backend (CA8, CA9, RT-01).
- Consultar `correo-disponible` al salir del correo (P7).
- Cambios al backend.
