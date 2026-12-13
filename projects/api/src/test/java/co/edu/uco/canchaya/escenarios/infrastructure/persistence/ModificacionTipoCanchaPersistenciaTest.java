package co.edu.uco.canchaya.escenarios.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import co.edu.uco.canchaya.TestcontainersConfiguration;
import co.edu.uco.canchaya.escenarios.application.port.out.RepositorioBusquedaCanchas;
import co.edu.uco.canchaya.escenarios.application.port.out.RepositorioBusquedaCanchas.FiltroBusqueda;
import co.edu.uco.canchaya.escenarios.application.port.out.RepositorioTiposCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Rol;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

/**
 * HU16 con la base real (PostGIS) y la restricción uq_tipo_cancha_codigo de la V1. No es @DataJpaTest:
 * cuando la base rechaza el código, la transacción queda inservible, así que cada prueba confirma lo
 * suyo y lo borra al terminar.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class ModificacionTipoCanchaPersistenciaTest {

	private static final Solicitante ADMINISTRADOR_SISTEMA = new Solicitante(UUID.randomUUID(),
			Rol.ADMINISTRADOR_SISTEMA);

	@Autowired
	private RepositorioTiposCancha repositorio;

	@Autowired
	private RepositorioBusquedaCanchas busqueda;

	@Autowired
	private JdbcTemplate jdbc;

	private TipoCancha f8;

	@BeforeEach
	void preparar() {
		f8 = TipoCancha.reconstruir(UUID.randomUUID(), "F8", "Fútbol 8", 16);
		repositorio.guardar(f8);
	}

	// Otras pruebas (HU6) esperan solo los 3 tipos de la V2 (P7 de HU15)
	@AfterEach
	void limpiar() {
		jdbc.update("delete from cancha");
		jdbc.update("delete from escenario");
		jdbc.update("delete from usuario where rol <> 'ADMINISTRADOR_SISTEMA'");
		jdbc.update("delete from tipo_cancha where codigo not in ('F5', 'F7', 'F11')");
	}

	private TipoCancha guardado(UUID id) {
		return repositorio.buscarPorId(id).orElseThrow();
	}

	// CA4, política 5
	@Test
	void ca4BuscarPorId_noExiste() {
		assertThat(repositorio.buscarPorId(UUID.randomUUID())).isEmpty();
	}

	// CA1
	@Test
	void ca1Actualizar_cambiaCodigoNombreYCapacidad() {
		TipoCancha tipo = guardado(f8.getId());
		tipo.modificar("F9", "Fútbol 9", 18, ADMINISTRADOR_SISTEMA, 2, 22);

		repositorio.actualizar(tipo);

		TipoCancha despues = guardado(f8.getId());
		assertThat(despues.getCodigo()).isEqualTo("F9");
		assertThat(despues.getNombre()).isEqualTo("Fútbol 9");
		assertThat(despues.getCapacidadJugadores()).isEqualTo(18);
		assertThat(repositorio.existeCodigo("F8")).isFalse();
	}

	// CA1 y CA5, política 6: excluye el propio tipo y distingue mayúsculas, como la restricción única
	@Test
	void ca5ExisteCodigoEnOtroTipo_excluyeElPropio() {
		assertThat(repositorio.existeCodigoEnOtroTipo("F8", f8.getId())).isFalse();
		assertThat(repositorio.existeCodigoEnOtroTipo("F5", f8.getId())).isTrue();
		assertThat(repositorio.existeCodigoEnOtroTipo("F8", UUID.randomUUID())).isTrue();
		assertThat(repositorio.existeCodigoEnOtroTipo("F99", f8.getId())).isFalse();
	}

	// CA5: otra solicitud dejó el mismo código entre la revisión del caso de uso y este update
	@Test
	void ca5Actualizar_codigoRepetido_ERR_TCA_06() {
		TipoCancha tipo = guardado(f8.getId());
		tipo.modificar("F5", "Fútbol 8", 16, ADMINISTRADOR_SISTEMA, 2, 22);

		assertThatThrownBy(() -> repositorio.actualizar(tipo)).isInstanceOf(ReglaNegocioException.class)
				.satisfies(e -> {
					ReglaNegocioException error = (ReglaNegocioException) e;
					assertThat(error.getCodigoMensaje()).isEqualTo("ERR-TCA-06");
					assertThat(error.getParametros()).containsExactly("F5");
				});
		assertThat(guardado(f8.getId()).getCodigo()).isEqualTo("F8");
	}

	// CA1 (restricción de diseño): la cancha guarda solo el id del tipo, así que el cambio se ve en sus
	// canchas sin tocarlas. Se revisa con la búsqueda (HU18), que lee el nombre del tipo con un join.
	@Test
	void ca1Actualizar_seVeEnLasCanchasDelTipo() {
		UUID usuarioId = UUID.randomUUID();
		jdbc.update("""
				insert into usuario (id, nombre, correo_electronico, contrasena_hash, tipo_documento,
				  numero_documento, numero_celular, rol, fecha_registro)
				values (?, 'Dueño', 'dueno@correo.com', ?, 'CC', '1000000002', '+573001234567',
				  'ADMINISTRADOR_CANCHA', now())""", usuarioId, "x".repeat(60));
		UUID escenarioId = UUID.randomUUID();
		jdbc.update("""
				insert into escenario (id, nombre, direccion, ciudad_id, latitud, longitud, telefono_contacto,
				  administrador_id, estado)
				values (?, 'Cancha La 80', 'Calle 80 # 45-10', (select id from ciudad where nombre = 'Rionegro'),
				  6.155123, -75.3737, '+573001234567', ?, 'ACTIVO')""", escenarioId, usuarioId);
		jdbc.update("""
				insert into cancha (id, escenario_id, tipo_cancha_id, nombre, precio_hora, estado)
				values (?, ?, ?, 'Cancha 1', 80000, 'DISPONIBLE')""", UUID.randomUUID(), escenarioId, f8.getId());

		TipoCancha tipo = guardado(f8.getId());
		tipo.modificar("F8", "Fútbol ocho", 16, ADMINISTRADOR_SISTEMA, 2, 22);
		repositorio.actualizar(tipo);

		FiltroBusqueda porTipo = new FiltroBusqueda(null, null, null, null, null, f8.getId());
		assertThat(busqueda.buscar(porTipo)).singleElement()
				.satisfies(candidata -> assertThat(candidata.nombreTipoCancha()).isEqualTo("Fútbol ocho"));
	}

}
