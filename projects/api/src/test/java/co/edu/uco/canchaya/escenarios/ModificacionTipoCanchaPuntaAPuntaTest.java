package co.edu.uco.canchaya.escenarios;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.client.RestTestClient;
import org.springframework.test.web.servlet.client.RestTestClient.ResponseSpec;

import co.edu.uco.canchaya.TestcontainersConfiguration;

/**
 * HU16 completa: petición HTTP con token real → seguridad → caso de uso → base en Docker. Solo modifica
 * el F8 que crea cada prueba: F5, F7 y F11 no se tocan (P7 de HU15).
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
class ModificacionTipoCanchaPuntaAPuntaTest {

	@Autowired
	private RestTestClient cliente;

	@Autowired
	private JdbcTemplate jdbc;

	private String tokenAdministrador;
	private UUID f8;

	record RespuestaToken(String token) {
	}

	@BeforeEach
	void preparar() {
		// El administrador del sistema lo carga la V2 (RN-16)
		tokenAdministrador = token("admin@canchaya.local", "Admin12345", "203.0.113.161");
		f8 = UUID.randomUUID();
		jdbc.update("insert into tipo_cancha (id, codigo, nombre, capacidad_jugadores) values (?, 'F8', 'Fútbol 8', 16)",
				f8);
	}

	// Las pruebas de HU6 esperan solo los 3 tipos de la V2 (P7 de HU15)
	@AfterEach
	void limpiar() {
		jdbc.update("delete from tipo_cancha where codigo not in ('F5', 'F7', 'F11')");
		jdbc.update("delete from usuario where rol <> 'ADMINISTRADOR_SISTEMA'");
	}

	private String token(String correo, String contrasena, String ip) {
		return cliente.post().uri("/api/sesiones").contentType(MediaType.APPLICATION_JSON)
				// IP propia para no chocar con el límite de intentos de otras pruebas (D28)
				.header("X-Forwarded-For", ip)
				.body("""
						{"correoElectronico": "%s", "contrasena": "%s"}
						""".formatted(correo, contrasena))
				.exchange().expectStatus().isOk()
				.expectBody(RespuestaToken.class).returnResult().getResponseBody().token();
	}

	private ResponseSpec modificar(String token, UUID id, String codigo, int capacidad) {
		return cliente.put().uri("/api/tipos-cancha/" + id)
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.body("""
						{"codigo": "%s", "nombre": "Fútbol 9", "capacidadJugadores": %d}
						""".formatted(codigo, capacidad))
				.exchange();
	}

	/** El F8 tal como quedó en la base: ningún error debe cambiarlo. */
	private Map<String, Object> f8Guardado() {
		return jdbc.queryForMap("select codigo, nombre, capacidad_jugadores from tipo_cancha where id = ?", f8);
	}

	private void f8SinCambios() {
		Map<String, Object> guardado = f8Guardado();
		assertThat(guardado).containsEntry("codigo", "F8").containsEntry("nombre", "Fútbol 8");
		// JDBC entrega el SMALLINT como Integer
		assertThat(((Number) guardado.get("capacidad_jugadores")).intValue()).isEqualTo(16);
	}

	@Test
	void ca1ModificarTipo_200_EXI_TCA_02_yListaActualizada() {
		modificar(tokenAdministrador, f8, "f9", 18).expectStatus().isOk()
				.expectBody().jsonPath("$.codigo").isEqualTo("EXI-TCA-02")
				.jsonPath("$.mensaje").isEqualTo("El tipo de cancha se modificó correctamente.")
				.jsonPath("$.tipoCancha.id").isEqualTo(f8.toString())
				.jsonPath("$.tipoCancha.codigo").isEqualTo("F9");

		// La lista sigue ordenada por código y trae el cambio, en mayúsculas; no hay un tipo nuevo
		cliente.get().uri("/api/tipos-cancha").exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.length()").isEqualTo(4)
				.jsonPath("$[3].id").isEqualTo(f8.toString())
				.jsonPath("$[3].codigo").isEqualTo("F9")
				.jsonPath("$[3].nombre").isEqualTo("Fútbol 9")
				.jsonPath("$[3].capacidadJugadores").isEqualTo(18);
	}

	@Test
	void ca3SinRol_403_ERR_TCA_01() {
		cliente.post().uri("/api/usuarios").contentType(MediaType.APPLICATION_JSON)
				.body("""
						{"nombre": "Ana Pérez", "correoElectronico": "propietario.hu16@correo.com",
						 "contrasena": "Clave2026", "tipoDocumento": "CC", "numeroDocumento": "1000000161",
						 "numeroCelular": "+573001234567", "rol": "ADMINISTRADOR_CANCHA"}
						""")
				.exchange().expectStatus().isCreated();
		String tokenPropietario = token("propietario.hu16@correo.com", "Clave2026", "203.0.113.162");

		modificar(tokenPropietario, f8, "F9", 18).expectStatus().isForbidden()
				.expectBody().jsonPath("$.errores[0].codigo").isEqualTo("ERR-TCA-01");
		// P2: con un id que no existe también es 403, no 404
		modificar(tokenPropietario, UUID.randomUUID(), "F9", 18).expectStatus().isForbidden()
				.expectBody().jsonPath("$.errores[0].codigo").isEqualTo("ERR-TCA-01");
		f8SinCambios();
	}

	@Test
	void ca4TipoInexistente_404_ERR_TCA_05() {
		modificar(tokenAdministrador, UUID.randomUUID(), "F9", 18).expectStatus().isNotFound()
				.expectBody().jsonPath("$.errores[0].codigo").isEqualTo("ERR-TCA-05")
				.jsonPath("$.errores[0].mensaje").isEqualTo("El tipo de cancha no existe.");
		f8SinCambios();
	}

	@Test
	void ca5CodigoDeOtroTipo_422_ERR_TCA_06() {
		modificar(tokenAdministrador, f8, "f5", 18).expectStatus().isEqualTo(422)
				.expectBody().jsonPath("$.errores[0].codigo").isEqualTo("ERR-TCA-06")
				.jsonPath("$.errores[0].mensaje").isEqualTo("Ya existe otro tipo de cancha con el código F5.");
		f8SinCambios();
	}

	@Test
	void ca6Capacidad23_422_ERR_TCA_03() {
		modificar(tokenAdministrador, f8, "F9", 23).expectStatus().isEqualTo(422)
				.expectBody().jsonPath("$.errores[0].codigo").isEqualTo("ERR-TCA-03");
		f8SinCambios();
	}

}
