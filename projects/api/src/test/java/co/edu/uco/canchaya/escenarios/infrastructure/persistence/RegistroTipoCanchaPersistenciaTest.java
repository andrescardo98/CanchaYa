package co.edu.uco.canchaya.escenarios.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import co.edu.uco.canchaya.TestcontainersConfiguration;
import co.edu.uco.canchaya.escenarios.application.port.out.RepositorioTiposCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

/** HU15 con la base real (PostGIS), los tipos de la V2 y la restricción uq_tipo_cancha_codigo de la V1. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class RegistroTipoCanchaPersistenciaTest {

	@Autowired
	private RepositorioTiposCancha repositorio;

	@Autowired
	private JdbcTemplate jdbc;

	// Otras pruebas (HU6) esperan solo los 3 tipos de la V2 (P7)
	@AfterEach
	void limpiar() {
		jdbc.update("delete from tipo_cancha where codigo not in ('F5', 'F7', 'F11')");
	}

	@Test
	void ca1Guardar_insertaYListaOrdenada() {
		TipoCancha f8 = TipoCancha.reconstruir(UUID.randomUUID(), "F8", "Fútbol 8", 16);

		repositorio.guardar(f8);

		assertThat(repositorio.existePorId(f8.getId())).isTrue();
		assertThat(repositorio.existeCodigo("F8")).isTrue();
		assertThat(repositorio.listar()).extracting(TipoCancha::getCodigo).containsExactly("F11", "F5", "F7", "F8");
		TipoCancha guardado = repositorio.listar().stream().filter(t -> t.getId().equals(f8.getId())).findFirst()
				.orElseThrow();
		assertThat(guardado.getNombre()).isEqualTo("Fútbol 8");
		assertThat(guardado.getCapacidadJugadores()).isEqualTo(16);
	}

	@Test
	void ca4ExisteCodigo_seLosDeLaV2() {
		assertThat(repositorio.existeCodigo("F5")).isTrue();
		assertThat(repositorio.existeCodigo("F9")).isFalse();
	}

	// CA4: otra solicitud guardó el mismo código entre la revisión del caso de uso y este insert
	@Test
	void ca4Guardar_codigoRepetido_ERR_TCA_02() {
		TipoCancha otroF5 = TipoCancha.reconstruir(UUID.randomUUID(), "F5", "Otro fútbol 5", 10);

		assertThatThrownBy(() -> repositorio.guardar(otroF5)).isInstanceOf(ReglaNegocioException.class)
				.satisfies(e -> {
					ReglaNegocioException error = (ReglaNegocioException) e;
					assertThat(error.getCodigoMensaje()).isEqualTo("ERR-TCA-02");
					assertThat(error.getParametros()).containsExactly("F5");
				});
		assertThat(repositorio.existePorId(otroF5.getId())).isFalse();
	}

}
