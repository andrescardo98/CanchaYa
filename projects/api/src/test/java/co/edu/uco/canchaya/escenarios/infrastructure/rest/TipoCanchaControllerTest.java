package co.edu.uco.canchaya.escenarios.infrastructure.rest;

import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import co.edu.uco.canchaya.escenarios.application.port.in.ConsultarCodigoTipoCanchaDisponible;
import co.edu.uco.canchaya.escenarios.application.port.in.ListarTiposCancha;
import co.edu.uco.canchaya.escenarios.application.port.in.ModificarTipoCancha;
import co.edu.uco.canchaya.escenarios.application.port.in.ModificarTipoCancha.DatosModificacionTipoCancha;
import co.edu.uco.canchaya.escenarios.application.port.in.RegistrarTipoCancha;
import co.edu.uco.canchaya.escenarios.application.port.in.RegistrarTipoCancha.DatosRegistroTipoCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Rol;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.identidad.infrastructure.security.SeguridadParaPruebas;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;
import co.edu.uco.canchaya.transversal.infrastructure.rest.CatalogoMensajes;

/** HU15, HU16 (y la lista de HU6, P7 de HU15): lo que entra y sale por HTTP. Los casos de uso son dobles. */
@WebMvcTest(TipoCanchaController.class)
@Import({ CatalogoMensajes.class, SeguridadParaPruebas.class })
class TipoCanchaControllerTest {

	private static final UUID USUARIO = UUID.randomUUID();
	private static final Solicitante ADMINISTRADOR_SISTEMA = new Solicitante(USUARIO, Rol.ADMINISTRADOR_SISTEMA);
	private static final UUID F5 = UUID.randomUUID();

	@Autowired
	private MockMvc mvc;

	@MockitoBean
	private RegistrarTipoCancha registrarTipo;

	@MockitoBean
	private ConsultarCodigoTipoCanchaDisponible consultarCodigoDisponible;

	@MockitoBean
	private ListarTiposCancha listarTipos;

	@MockitoBean
	private ModificarTipoCancha modificarTipo;

	private static MockHttpServletRequestBuilder conToken(MockHttpServletRequestBuilder peticion) {
		return peticion.with(jwt().jwt(token -> token.subject(USUARIO.toString())
				.claim("rol", Rol.ADMINISTRADOR_SISTEMA.name())));
	}

	private static MockHttpServletRequestBuilder registrar(String cuerpo) {
		return conToken(post("/api/tipos-cancha").contentType(MediaType.APPLICATION_JSON).content(cuerpo));
	}

	private static String cuerpo(String codigo, String nombre, String capacidad) {
		return """
				{"codigo": %s, "nombre": %s, "capacidadJugadores": %s}""".formatted(codigo, nombre, capacidad);
	}

	@Test
	void ca1RegistrarTipo_201_EXI_TCA_01() throws Exception {
		TipoCancha tipo = TipoCancha.reconstruir(UUID.randomUUID(), "F8", "Fútbol 8", 16);
		when(registrarTipo.ejecutar(any(), eq(ADMINISTRADOR_SISTEMA))).thenReturn(tipo);

		mvc.perform(registrar(cuerpo("\" f8 \"", "\"  Fútbol 8 \"", "16")))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.codigo").value("EXI-TCA-01"))
				.andExpect(jsonPath("$.mensaje").value("El tipo de cancha se registró correctamente."))
				.andExpect(jsonPath("$.id").value(tipo.getId().toString()));

		// Sin espacios en los extremos (AG-06); las mayúsculas las pone el dominio (P4)
		verify(registrarTipo).ejecutar(new DatosRegistroTipoCancha("f8", "Fútbol 8", 16), ADMINISTRADOR_SISTEMA);
	}

	// CA2: obligatoriedad (01), formato (02) y longitud (03). La capacidad fuera de rango es CA5 (P2)
	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"null        | F8  | 16   | codigo             | ERR-GEN-01 | El campo código es obligatorio.",
			"'\"  \"'    | F8  | 16   | codigo             | ERR-GEN-01 | El campo código es obligatorio.",
			"'\"F\"'     | F8  | 16   | codigo             | ERR-GEN-03 | El campo código debe tener entre 2 y 5 caracteres.",
			"'\"F12345\"'| F8  | 16   | codigo             | ERR-GEN-03 | El campo código debe tener entre 2 y 5 caracteres.",
			"'\"F-8\"'   | F8  | 16   | codigo             | ERR-GEN-02 | El campo código no tiene un formato válido. De 2 a 5 caracteres: letras mayúsculas y dígitos.",
			"'\"F8\"'    | null| 16   | nombre             | ERR-GEN-01 | El campo nombre es obligatorio.",
			"'\"F8\"'    | LARGO | 16 | nombre             | ERR-GEN-03 | El campo nombre debe tener entre 1 y 50 caracteres.",
			"'\"F8\"'    | F8  | null | capacidadJugadores | ERR-GEN-01 | El campo capacidad de jugadores es obligatorio." })
	void ca2DatosInvalidos_400_noLleganAlCasoDeUso(String codigo, String nombre, String capacidad, String campo,
			String codigoMensaje, String mensaje) throws Exception {
		String valorNombre = switch (nombre) {
			case "F8" -> "\"Fútbol 8\"";
			case "LARGO" -> "\"" + "a".repeat(51) + "\"";
			default -> nombre;
		};

		mvc.perform(registrar(cuerpo(codigo, valorNombre, capacidad)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errores", hasSize(1)))
				.andExpect(jsonPath("$.errores[0].codigo").value(codigoMensaje))
				.andExpect(jsonPath("$.errores[0].campo").value(campo))
				.andExpect(jsonPath("$.errores[0].mensaje").value(mensaje));
		verifyNoInteractions(registrarTipo);
	}

	// CA2 / AG-03: todos los campos con error a la vez
	@Test
	void ca2DatosInvalidos_400_conTodosLosErrores() throws Exception {
		mvc.perform(registrar("{}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errores", hasSize(3)));
		verifyNoInteractions(registrarTipo);
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"ERR-TCA-01 | 403 | Solo el administrador del sistema puede gestionar los tipos de cancha.", // CA3
			"ERR-TCA-03 | 422 | La capacidad de jugadores debe estar entre 2 y 22." }) // CA5
	void ca3Ca5ReglasDelCasoDeUso(String codigo, int estado, String mensaje) throws Exception {
		when(registrarTipo.ejecutar(any(), any())).thenThrow(new ReglaNegocioException(codigo));

		mvc.perform(registrar(cuerpo("\"F8\"", "\"Fútbol 8\"", "23")))
				.andExpect(status().is(estado))
				.andExpect(jsonPath("$.errores[0].codigo").value(codigo))
				.andExpect(jsonPath("$.errores[0].mensaje").value(mensaje));
	}

	@Test
	void ca4CodigoRepetido_422_ERR_TCA_02() throws Exception {
		when(registrarTipo.ejecutar(any(), any())).thenThrow(new ReglaNegocioException("ERR-TCA-02", "F5"));

		mvc.perform(registrar(cuerpo("\"f5\"", "\"Fútbol 5\"", "10")))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.errores[0].codigo").value("ERR-TCA-02"))
				.andExpect(jsonPath("$.errores[0].mensaje").value("Ya existe un tipo de cancha con el código F5."));
	}

	@Test
	void sinTokenNoSePuedeRegistrar() throws Exception {
		mvc.perform(post("/api/tipos-cancha").contentType(MediaType.APPLICATION_JSON)
				.content(cuerpo("\"F8\"", "\"Fútbol 8\"", "16")))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(registrarTipo);
	}

	@Test
	void ca8CodigoLibre() throws Exception {
		when(consultarCodigoDisponible.ejecutar("F8", ADMINISTRADOR_SISTEMA)).thenReturn(true);

		mvc.perform(conToken(get("/api/tipos-cancha/codigo-disponible").param("codigo", "F8")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.disponible").value(true))
				.andExpect(jsonPath("$.codigo").doesNotExist());
	}

	// El código va en mayúsculas en el mensaje (P4)
	@Test
	void ca8CodigoOcupado_ERR_TCA_02() throws Exception {
		when(consultarCodigoDisponible.ejecutar(" f5 ", ADMINISTRADOR_SISTEMA)).thenReturn(false);

		mvc.perform(conToken(get("/api/tipos-cancha/codigo-disponible").param("codigo", " f5 ")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.disponible").value(false))
				.andExpect(jsonPath("$.codigo").value("ERR-TCA-02"))
				.andExpect(jsonPath("$.mensaje").value("Ya existe un tipo de cancha con el código F5."));
	}

	@Test
	void ca8SinCodigoEsObligatorio() throws Exception {
		mvc.perform(conToken(get("/api/tipos-cancha/codigo-disponible")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errores[0].codigo").value("ERR-GEN-01"));
		verifyNoInteractions(consultarCodigoDisponible);
	}

	// CA3 y P5
	@Test
	void ca3CodigoDisponibleSinRol_403_ERR_TCA_01() throws Exception {
		when(consultarCodigoDisponible.ejecutar(any(), any())).thenThrow(new ReglaNegocioException("ERR-TCA-01"));

		mvc.perform(conToken(get("/api/tipos-cancha/codigo-disponible").param("codigo", "F8")))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.errores[0].codigo").value("ERR-TCA-01"));
	}

	// HU6, CA10: movida tal cual desde CanchaControllerTest (P7)
	@Test
	void ca10ListaLosTiposDeCancha() throws Exception {
		when(listarTipos.ejecutar()).thenReturn(List.of(TipoCancha.reconstruir(F5, "F5", "Fútbol 5", 10)));

		mvc.perform(conToken(get("/api/tipos-cancha")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].id").value(F5.toString()))
				.andExpect(jsonPath("$[0].codigo").value("F5"))
				.andExpect(jsonPath("$[0].nombre").value("Fútbol 5"))
				.andExpect(jsonPath("$[0].capacidadJugadores").value(10));
	}

	// --- HU16: modificar ----------------------------------------------------------------------------

	private static MockHttpServletRequestBuilder modificar(String id, String cuerpo) {
		return conToken(put("/api/tipos-cancha/" + id).contentType(MediaType.APPLICATION_JSON).content(cuerpo));
	}

	// CA1: con el tipo guardado, el formulario muestra los datos actualizados (AG-04)
	@Test
	void ca1ModificarTipo_200_EXI_TCA_02() throws Exception {
		when(modificarTipo.ejecutar(any(), eq(ADMINISTRADOR_SISTEMA)))
				.thenReturn(TipoCancha.reconstruir(F5, "F6", "Fútbol 6", 12));

		mvc.perform(modificar(F5.toString(), cuerpo("\" f6 \"", "\"  Fútbol 6 \"", "12")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.codigo").value("EXI-TCA-02"))
				.andExpect(jsonPath("$.mensaje").value("El tipo de cancha se modificó correctamente."))
				.andExpect(jsonPath("$.tipoCancha.id").value(F5.toString()))
				.andExpect(jsonPath("$.tipoCancha.codigo").value("F6"))
				.andExpect(jsonPath("$.tipoCancha.nombre").value("Fútbol 6"))
				.andExpect(jsonPath("$.tipoCancha.capacidadJugadores").value(12));

		// El id sale de la ruta; sin espacios en los extremos (AG-06); las mayúsculas las pone el dominio
		verify(modificarTipo).ejecutar(new DatosModificacionTipoCancha(F5, "f6", "Fútbol 6", 12),
				ADMINISTRADOR_SISTEMA);
	}

	// CA2: las mismas reglas del registro. El rango de la capacidad es CA6 (P5)
	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"'\"  \"'    | F8    | 16   | codigo             | ERR-GEN-01",
			"'\"F12345\"'| F8    | 16   | codigo             | ERR-GEN-03",
			"'\"F-8\"'   | F8    | 16   | codigo             | ERR-GEN-02",
			"'\"F8\"'    | LARGO | 16   | nombre             | ERR-GEN-03",
			"'\"F8\"'    | F8    | null | capacidadJugadores | ERR-GEN-01" })
	void ca2ModificarConDatosInvalidos_400_noLleganAlCasoDeUso(String codigo, String nombre, String capacidad,
			String campo, String codigoMensaje) throws Exception {
		String valorNombre = "LARGO".equals(nombre) ? "\"" + "a".repeat(51) + "\"" : "\"Fútbol 8\"";

		mvc.perform(modificar(F5.toString(), cuerpo(codigo, valorNombre, capacidad)))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errores", hasSize(1)))
				.andExpect(jsonPath("$.errores[0].codigo").value(codigoMensaje))
				.andExpect(jsonPath("$.errores[0].campo").value(campo));
		verifyNoInteractions(modificarTipo);
	}

	// CA2 / AG-03: todos los campos con error a la vez
	@Test
	void ca2ModificarConDatosInvalidos_400_conTodosLosErrores() throws Exception {
		mvc.perform(modificar(F5.toString(), "{}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errores", hasSize(3)));
		verifyNoInteractions(modificarTipo);
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"ERR-TCA-01 | 403 | Solo el administrador del sistema puede gestionar los tipos de cancha.", // CA3
			"ERR-TCA-05 | 404 | El tipo de cancha no existe.", // CA4
			"ERR-TCA-03 | 422 | La capacidad de jugadores debe estar entre 2 y 22." }) // CA6
	void ca3Ca4Ca6ReglasAlModificar(String codigo, int estado, String mensaje) throws Exception {
		when(modificarTipo.ejecutar(any(), any())).thenThrow(new ReglaNegocioException(codigo));

		mvc.perform(modificar(F5.toString(), cuerpo("\"F8\"", "\"Fútbol 8\"", "23")))
				.andExpect(status().is(estado))
				.andExpect(jsonPath("$.errores[0].codigo").value(codigo))
				.andExpect(jsonPath("$.errores[0].mensaje").value(mensaje));
	}

	// CA5
	@Test
	void ca5CodigoDeOtroTipo_422_ERR_TCA_06() throws Exception {
		when(modificarTipo.ejecutar(any(), any())).thenThrow(new ReglaNegocioException("ERR-TCA-06", "F7"));

		mvc.perform(modificar(F5.toString(), cuerpo("\"f7\"", "\"Fútbol 5\"", "10")))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.errores[0].codigo").value("ERR-TCA-06"))
				.andExpect(jsonPath("$.errores[0].mensaje").value("Ya existe otro tipo de cancha con el código F7."));
	}

	@Test
	void modificarConIdQueNoEsUuid_400_ERR_GEN_07() throws Exception {
		mvc.perform(modificar("no-es-uuid", cuerpo("\"F8\"", "\"Fútbol 8\"", "16")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errores[0].codigo").value("ERR-GEN-07"));
		verifyNoInteractions(modificarTipo);
	}

	@Test
	void sinTokenNoSePuedeModificar() throws Exception {
		mvc.perform(put("/api/tipos-cancha/" + F5).contentType(MediaType.APPLICATION_JSON)
				.content(cuerpo("\"F8\"", "\"Fútbol 8\"", "16")))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(modificarTipo);
	}

}
