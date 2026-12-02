# HU1 · Formato del celular según el país (política 17)

**Estado:** Implementada (1-dic-2026) · **HU:** [HU1](../../docs/historias/HU1.md) (CA14) y [HU3](../../docs/historias/HU3.md) (CA9, solo el backend) · **Módulo:** Identidad y acceso (`co.edu.uco.canchaya.identidad`) · **Alcance:** backend y pantalla (la de registro; la de HU3 aún no existe)

La regla nueva salió de probar la pantalla de registro ([HU1-registrar-usuario](../HU1-registrar-usuario/spec.md)): el backend aceptaba `+3005697411` o `+57` solo. Se definió en los Excel y se publicó en `docs/` con el #41. Esta especificación la lleva al código y cambia el campo del celular de la pantalla por un selector de indicativo con banderas.

## Fuentes

- HU: [HU1](../../docs/historias/HU1.md) CA14; [HU3](../../docs/historias/HU3.md) CA9.
- Dominio: [Usuario](../../docs/dominio/usuario.md), atributo `numeroCelular` y **política 17** en `registrarse` y en `actualizarPerfil`.
- Mensajes ([mensajes.md](../../docs/especificacion/mensajes.md)): **ERR-USU-17** «El número de celular no es válido para {pais}: {formatoEsperado}.». Ya está en `core/catalogo-mensajes.json`; falta en `catalogo-mensajes.properties` del backend.
- Parámetros ([parametros.md](../../docs/especificacion/parametros.md)): **PAR-USU-13**, regla fija, **Definido**:

  | País | ISO | Indicativo | Número después del indicativo |
  |---|---|---|---|
  | Colombia | CO | +57 | 10 dígitos, empieza por 3 |
  | Venezuela | VE | +58 | 10 dígitos, empieza por 4 |
  | Ecuador | EC | +593 | 9 dígitos, empieza por 9 |
  | Perú | PE | +51 | 9 dígitos, empieza por 9 |
  | Panamá | PA | +507 | 8 dígitos, empieza por 6 |
  | México | MX | +52 | 10 dígitos |
  | Estados Unidos | US | +1 | 10 dígitos |
  | España | ES | +34 | 9 dígitos, empieza por 6 o 7 |
  | Argentina | AR | +54 | 9 seguido de 10 dígitos |

  Ningún indicativo es el comienzo de otro, así que cada número corresponde a lo sumo a un país.
- Aspectos generales: AG-01 y AG-02 (guiar en el cliente), AG-06, AG-21.
- Restricción: RT-01 (la pantalla no decide reglas).
- Antecedente: P1, P3 y P5 de [HU1-registrar-usuario](../HU1-registrar-usuario/spec.md) (textos de formato en el catálogo, con una prueba que los compara con el enum; el formato por tipo lo valida solo el backend). P5 queda reemplazada por esta especificación.

## Qué se construye

- **Backend:** el dominio revisa la política 17 al registrarse y al actualizar el perfil. Si el indicativo no es de la lista, o el número no tiene el formato de su país, responde 422 con ERR-USU-17.
- **Pantalla de registro:** el celular se pide en dos partes. A la izquierda, un selector con la bandera y el indicativo (Colombia elegida de entrada); a la derecha, el número sin indicativo. Debajo, la ayuda con el formato del país elegido. La pantalla une las dos partes y envía `+573001234567` como hoy.

## Contrato del servicio

No cambian las rutas ni los campos de `POST /api/usuarios` (HU1) ni de `PUT /api/usuarios/{id}` (HU3): `numeroCelular` sigue siendo un texto con el indicativo y el número (`+573001234567`). Cambian solo los errores:

| HTTP | Código | ¿Trae `campo`? | Cuándo |
|---|---|---|---|
| 400 | ERR-GEN-01 / 02 / 03 | Sí | Como hoy: vacío, caracteres que no son dígitos (con `+` opcional al comienzo) o más de 15 caracteres (`SolicitudRegistro`, `SolicitudActualizarPerfil`, sin cambios) |
| 422 | **ERR-USU-17** | No | Pasó lo anterior pero no empieza por `+` y un indicativo de PAR-USU-13, o el número no cumple el formato de su país (política 17) |

Ejemplos del `mensaje`:

- `+3005697411` → «El número de celular no es válido para indicativo desconocido: debe empezar por +57, +58, +593, +51, +507, +52, +1, +34 o +54.»
- `+57300123` → «El número de celular no es válido para Colombia: 10 dígitos que empiezan por 3.»

## Diseño por capas

- **Dominio:**
  - `identidad/domain/IndicativoCelular.java` (nuevo): enum como `TipoDocumento`, con un valor por país (`CO`, `VE`, `EC`, `PE`, `PA`, `MX`, `US`, `ES`, `AR`). Cada valor tiene el nombre del país, el indicativo, la expresión del número y el texto `formatoEsperado` («10 dígitos que empiezan por 3»).
    - `static Optional<IndicativoCelular> de(String numeroCelular)`: el país cuyo `+indicativo` es el comienzo del número.
    - `boolean validarNumero(String numeroCelular)`: si lo que sigue al indicativo cumple el formato.
    - `static String indicativosAdmitidos()`: «+57, +58, +593, +51, +507, +52, +1, +34 o +54».
  - `Usuario`: método `static void validarCelular(String numeroCelular)` (**política 17**), que lanza ERR-USU-17 con `{pais}` y `{formatoEsperado}`. Si no hay país, `{pais}` es «indicativo desconocido» y `{formatoEsperado}` es «debe empezar por …» (como ERR-USU-13 con el tipo desconocido). Lo llaman `registrar` y `actualizarPerfil`.
- **Caso de uso:** no cambia. `RegistrarUsuarioCasoUso` y `ActualizarPerfilCasoUso` ya llaman a esos métodos del dominio.
- **Persistencia:** no cambia. El campo sigue siendo de 15 caracteres y la regla es de dominio, no de la base.
- **REST:** no cambia. `ManejadorErrores` responde 422 por defecto a ERR-USU-17.
- **Catálogo:** en `catalogo-mensajes.properties`, ERR-USU-17 y `formato.numeroCelular.<ISO>` (uno por país, para la ayuda de la pantalla). `FormatoCelularCatalogoTest` los compara con `IndicativoCelular.getFormatoEsperado()`. Se regenera `catalogo-mensajes.json` con `scripts/exportar_docs.py`.

## Pantalla

- **Prototipo:** [01 Registro de usuario](../../docs/prototipos/README.md). Muestra un solo campo con «+57». Esta especificación lo cambia por el selector, que pidió el desarrollador.
- **Ruta:** `/registro`, sin cambios.
- **Componentes:**
  - `identidad/indicativos-celular.ts` (nuevo): la lista fija de PAR-USU-13 para el selector, con el código ISO, el nombre y el indicativo, en el orden de la tabla de arriba (Colombia primero). Como `tipos-documento.ts` (P8 de HU1): repite el enum del backend y una prueba revisa que el catálogo tenga la ayuda de cada país.
  - Banderas: SVG de los 9 países copiados del paquete [`flag-icons`](https://github.com/lipis/flag-icons) (licencia MIT) en `public/banderas/` (P4), con su `LICENSE`. Se muestran con `<img>` y `alt=""`, porque el nombre del país ya va en el texto.
  - `identidad/registro/`: el `mat-form-field` del celular pasa a tener un `mat-select` de indicativo, con la bandera y «+57» cuando está cerrado y la bandera, el nombre y el indicativo en cada opción, y un `input` para el número, en la misma fila.
- **Formulario:**

  | Control | Validación al salir (CA6, CA7) | Mensaje |
  |---|---|---|
  | `indicativo` | Obligatorio; empieza en `CO` | — (siempre tiene valor) |
  | `numeroCelular` | Obligatorio; solo dígitos (`^[0-9]+$`, sobre el valor recortado). La cantidad de dígitos y el primer dígito los decide el backend (P2) | `obligatorio('numeroCelular')`; `texto('ERR-GEN-02', nombreCampo('numeroCelular'), formatoEsperado('numeroCelularSinIndicativo'))` (P3) |

  - **Ayuda:** «Formato: » más `formatoEsperado('numeroCelular.<ISO>')` del país elegido (por ejemplo, «Formato: 10 dígitos que empiezan por 3»). Ya no hay `placeholder` «+57»: el indicativo se ve en el selector.
  - **Envío:** `numeroCelular = '+' + indicativo + número recortado`. `UsuariosService` no cambia.
  - **Respuestas:** ERR-USU-17 se agrega a la tabla de P4 → junto al número de celular. El 400 con `campo: numeroCelular` también va junto al número.
- **AG-21:** el selector ocupa lo justo para la bandera y el indicativo, y el número toma el resto, tanto en el celular como en el computador.

## Criterios de aceptación → pruebas

| CA | Qué se verifica | Prueba | Capa |
|---|---|---|---|
| HU1 CA14 | Cada país acepta un número con su formato y rechaza uno con otra cantidad de dígitos o con otro primer dígito | `IndicativoCelularTest` (parametrizada por país) | Dominio |
| HU1 CA14 | Un indicativo que no está en la lista (`+3005697411`), `+57` solo o un número sin `+` → ERR-USU-17 con «indicativo desconocido» o con el país y su formato | `UsuarioTest.ca14…` | Dominio |
| HU1 CA14 | `POST /api/usuarios` con un celular inválido responde 422 con el texto de ERR-USU-17 y no guarda nada | `UsuarioControllerTest.ca14…`, `RegistroUsuarioPuntaAPuntaTest.ca14_…` | REST, Punta a punta |
| HU3 CA9 | Actualizar el perfil con un celular inválido → ERR-USU-17 y el usuario no cambia | `UsuarioActualizarPerfilTest.hu3Ca9…`, `PerfilControllerTest.ca9…` | Dominio, REST |
| P1 | Los formatos del catálogo son iguales a los del enum | `FormatoCelularCatalogoTest` | Catálogo |
| HU1 CA14 | El selector ofrece los 9 países con Colombia elegida, la ayuda cambia con el país y se envía `+` + indicativo + número | `registro.spec.ts` · `it('CA14: …')` | Pantalla |
| HU1 CA14 | El `mensaje` de ERR-USU-17 va junto al número de celular | `registro.spec.ts` · `it('CA14: …')` | Pantalla |
| HU1 CA7 | El número con letras o espacios muestra ERR-GEN-02 con el formato sin indicativo; vacío, ERR-GEN-01 | `registro.spec.ts` · `it('CA7: …')` (se ajustan las del celular) | Pantalla |
| P4 | Cada país de la lista tiene su bandera y su ayuda en el catálogo | `indicativos-celular.spec.ts` | Pantalla |

## Preguntas resueltas

El desarrollador aceptó las seis recomendaciones (1-dic-2026).

- **P1 · Dónde vive la lista de países.** Igual que el tipo de documento: el enum `IndicativoCelular` en el dominio (regla fija, PAR-USU-13), los textos del formato en el catálogo con su prueba de comparación, y en la pantalla la lista fija con el ISO, el nombre y el indicativo. **Decidido:** así. La alternativa, un servicio `GET` que entregue la lista, es más trabajo y no lo pide ninguna HU.
- **P2 · ¿La pantalla valida la cantidad de dígitos según el país?** **Decidido:** no, como P3 de HU1. Solo revisa que sean dígitos; la ayuda muestra el formato y el backend responde ERR-USU-17 (RT-01).
- **P3 · Texto de ERR-GEN-02 en el campo del número.** El `formato.numeroCelular` actual dice «Escriba el indicativo y el número, solo con dígitos. Ejemplo: +573001234567». Sirve para la API, pero confunde en un campo que ya no lleva el indicativo. **Decidido:** agregar `formato.numeroCelularSinIndicativo=Escriba solo los dígitos del número, sin el indicativo ni espacios.` al catálogo y usarlo en la pantalla. El backend sigue usando `formato.numeroCelular`.
- **P4 · Cómo se sirven las banderas.** **Decidido:** copiar solo los 9 SVG de `flag-icons` a `public/banderas/` con su `LICENSE` (MIT). Instalar el paquete con su CSS agregaría al compilado las banderas de unos 250 países. Los emojis de bandera no se ven en Windows.
- **P5 · ¿La política 17 se revisa en el perfil aunque el celular no cambie?** Un usuario registrado antes de esta regla con un celular inválido no podría guardar su perfil sin corregirlo. **Decidido:** sí, siempre: el formulario de HU3 trae el celular, así que el usuario lo ve junto al campo y lo corrige. No se migran los datos existentes.
- **P6 · ¿Se exige el `+` en la validación de la API?** Hoy `@Pattern("^\\+?[0-9]+$")` lo deja opcional. **Decidido:** no tocar el `@Pattern`: sin `+`, el número no empieza por un indicativo y el dominio responde ERR-USU-17 con «indicativo desconocido», que explica mejor el problema que un ERR-GEN-02.

## Fuera de alcance

- La pantalla de HU3 (Mi perfil): cuando se construya, reutiliza `indicativos-celular.ts` y el mismo campo.
- El teléfono de contacto del escenario (`telefonoContacto`, HU5 y HU8): admite fijos y no tiene esta regla.
- Corregir los celulares que ya están guardados (P5).
- La búsqueda de países dentro del selector: son 9.
