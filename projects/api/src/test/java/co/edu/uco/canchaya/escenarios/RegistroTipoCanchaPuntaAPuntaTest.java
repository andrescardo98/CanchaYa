package co.edu.uco.canchaya.escenarios;

import static org.assertj.core.api.Assertions.assertThat;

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

/** HU15 completa: petición HTTP con token real → seguridad → caso de uso → base en Docker. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
class RegistroTipoCanchaPuntaAPuntaTest {

	@Autowired
	private RestTestClient cliente;

	@Autowired
	private JdbcTemplate jdbc;

	private String tokenAdministrador;

	record RespuestaToken(String token) {
	}

	@BeforeEach
	void preparar() {
		// El administrador del sistema lo carga la V2 (RN-16)
		tokenAdministrador = token("admin@canchaya.local", "Admin12345", "203.0.113.151");
	}

	// Las pruebas de HU6 esperan solo los 3 tipos de la V2 (P7)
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

	private ResponseSpec registrar(String token, String codigo) {
		return cliente.post().uri("/api/tipos-cancha")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.body("""
						{"codigo": "%s", "nombre": "Fútbol 8", "capacidadJugadores": 16}
						""".formatted(codigo))
				.exchange();
	}

	private int cantidadTipos() {
		return jdbc.queryForObject("select count(*) from tipo_cancha", Integer.class);
	}

	@Test
	void ca1RegistrarTipo_201_EXI_TCA_01_yListaActualizada() {
		registrar(tokenAdministrador, "f8").expectStatus().isCreated()
				.expectBody().jsonPath("$.codigo").isEqualTo("EXI-TCA-01")
				.jsonPath("$.id").isNotEmpty();

		// La lista sigue ordenada por código y trae el nuevo, en mayúsculas (P4)
		cliente.get().uri("/api/tipos-cancha").exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.length()").isEqualTo(4)
				.jsonPath("$[3].codigo").isEqualTo("F8")
				.jsonPath("$[3].nombre").isEqualTo("Fútbol 8")
				.jsonPath("$[3].capacidadJugadores").isEqualTo(16);
	}

	@Test
	void ca3SinRol_403_ERR_TCA_01() {
		cliente.post().uri("/api/usuarios").contentType(MediaType.APPLICATION_JSON)
				.body("""
						{"nombre": "Ana Pérez", "correoElectronico": "propietario.hu15@correo.com",
						 "contrasena": "Clave2026", "tipoDocumento": "CC", "numeroDocumento": "1000000151",
						 "numeroCelular": "+573001234567", "rol": "ADMINISTRADOR_CANCHA"}
						""")
				.exchange().expectStatus().isCreated();
		String tokenPropietario = token("propietario.hu15@correo.com", "Clave2026", "203.0.113.152");

		registrar(tokenPropietario, "F8").expectStatus().isForbidden()
				.expectBody().jsonPath("$.errores[0].codigo").isEqualTo("ERR-TCA-01");
		cliente.get().uri("/api/tipos-cancha/codigo-disponible?codigo=F8")
				.header("Authorization", "Bearer " + tokenPropietario).exchange()
				.expectStatus().isForbidden()
				.expectBody().jsonPath("$.errores[0].codigo").isEqualTo("ERR-TCA-01");
		assertThat(cantidadTipos()).isEqualTo(3);
	}

	@Test
	void ca4CodigoRepetido_422_ERR_TCA_02() {
		registrar(tokenAdministrador, "f5").expectStatus().isEqualTo(422)
				.expectBody().jsonPath("$.errores[0].codigo").isEqualTo("ERR-TCA-02")
				.jsonPath("$.errores[0].mensaje").isEqualTo("Ya existe un tipo de cancha con el código F5.");
		assertThat(cantidadTipos()).isEqualTo(3);
	}

	@Test
	void ca5Capacidad23_422_ERR_TCA_03() {
		cliente.post().uri("/api/tipos-cancha")
				.header("Authorization", "Bearer " + tokenAdministrador)
				.contentType(MediaType.APPLICATION_JSON)
				.body("""
						{"codigo": "F12", "nombre": "Fútbol 12", "capacidadJugadores": 23}
						""")
				.exchange().expectStatus().isEqualTo(422)
				.expectBody().jsonPath("$.errores[0].codigo").isEqualTo("ERR-TCA-03");
		assertThat(cantidadTipos()).isEqualTo(3);
	}

	@Test
	void ca8CodigoDisponible_libreYOcupado() {
		cliente.get().uri("/api/tipos-cancha/codigo-disponible?codigo=F8")
				.header("Authorization", "Bearer " + tokenAdministrador).exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.disponible").isEqualTo(true);
		cliente.get().uri("/api/tipos-cancha/codigo-disponible?codigo=f11")
				.header("Authorization", "Bearer " + tokenAdministrador).exchange()
				.expectStatus().isOk()
				.expectBody().jsonPath("$.disponible").isEqualTo(false)
				.jsonPath("$.mensaje").isEqualTo("Ya existe un tipo de cancha con el código F11.");
	}

}
