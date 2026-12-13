package co.edu.uco.canchaya.escenarios.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import co.edu.uco.canchaya.escenarios.application.port.in.ModificarTipoCancha.DatosModificacionTipoCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Rol;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

/** HU16: modificar un tipo de cancha (políticas 1, 5, 6 y 3, en el orden de P2). */
class ModificarTipoCanchaCasoUsoTest {

	private static final Solicitante ADMINISTRADOR_SISTEMA = new Solicitante(UUID.randomUUID(),
			Rol.ADMINISTRADOR_SISTEMA);
	private static final Solicitante JUGADOR = new Solicitante(UUID.randomUUID(), Rol.JUGADOR);
	// PAR-TCA-01 con los valores del catálogo
	private static final int MINIMO = 2;
	private static final int MAXIMO = 22;

	private CanchasEnMemoria memoria;
	private TipoCancha f5;
	private ModificarTipoCanchaCasoUso casoUso;

	@BeforeEach
	void preparar() {
		memoria = new CanchasEnMemoria();
		f5 = memoria.tipo("F5", "Fútbol 5", 10);
		memoria.tipo("F7", "Fútbol 7", 14);
		casoUso = new ModificarTipoCanchaCasoUso(memoria.repositorioTipos(), MINIMO, MAXIMO);
	}

	private DatosModificacionTipoCancha datos(String codigo, String nombre, int capacidad) {
		return new DatosModificacionTipoCancha(f5.getId(), codigo, nombre, capacidad);
	}

	private ReglaNegocioException esperarError(DatosModificacionTipoCancha datos, Solicitante solicitante,
			String codigo) {
		ReglaNegocioException error = (ReglaNegocioException) assertThatThrownBy(
				() -> casoUso.ejecutar(datos, solicitante))
				.isInstanceOf(ReglaNegocioException.class).actual();
		assertThat(error.getCodigoMensaje()).isEqualTo(codigo);
		// Ningún error cambia lo guardado
		assertThat(memoria.tipos).extracting(TipoCancha::getCodigo, TipoCancha::getNombre,
				TipoCancha::getCapacidadJugadores)
				.containsExactly(tuple("F5", "Fútbol 5", 10), tuple("F7", "Fútbol 7", 14));
		return error;
	}

	// CA1
	@Test
	void ca1Modificar_guardaLosCambios() {
		TipoCancha tipo = casoUso.ejecutar(datos("f6", "Fútbol 6", 12), ADMINISTRADOR_SISTEMA);

		assertThat(tipo.getId()).isEqualTo(f5.getId());
		assertThat(tipo.getCodigo()).isEqualTo("F6");
		assertThat(memoria.tipos).extracting(TipoCancha::getId, TipoCancha::getCodigo, TipoCancha::getNombre,
				TipoCancha::getCapacidadJugadores).contains(tuple(f5.getId(), "F6", "Fútbol 6", 12));
	}

	// CA1 y política 6: el tipo puede conservar su código, también escrito en minúsculas
	@ParameterizedTest
	@ValueSource(strings = { "F5", "f5", " f5 " })
	void ca1Modificar_mismoCodigoEnMinusculas_seGuarda(String codigo) {
		TipoCancha tipo = casoUso.ejecutar(datos(codigo, "Fútbol cinco", 10), ADMINISTRADOR_SISTEMA);

		assertThat(tipo.getCodigo()).isEqualTo("F5");
		assertThat(tipo.getNombre()).isEqualTo("Fútbol cinco");
	}

	// CA3, política 1
	@Test
	void ca3SinRol_noGuarda() {
		esperarError(datos("F6", "Fútbol 6", 12), new Solicitante(UUID.randomUUID(), Rol.ADMINISTRADOR_CANCHA),
				"ERR-TCA-01");
	}

	// CA3 y P2: el rol se revisa antes que la existencia, para no revelar qué ids existen
	@Test
	void ca3SinRolEIdInexistente_ERR_TCA_01() {
		DatosModificacionTipoCancha inexistente = new DatosModificacionTipoCancha(UUID.randomUUID(), "F6",
				"Fútbol 6", 12);

		esperarError(inexistente, JUGADOR, "ERR-TCA-01");
	}

	// CA4, política 5
	@Test
	void ca4TipoInexistente_ERR_TCA_05() {
		DatosModificacionTipoCancha inexistente = new DatosModificacionTipoCancha(UUID.randomUUID(), "F6",
				"Fútbol 6", 12);

		esperarError(inexistente, ADMINISTRADOR_SISTEMA, "ERR-TCA-05");
	}

	// CA5, política 6. P4 de HU15: «f7» es el mismo código que «F7»
	@ParameterizedTest
	@ValueSource(strings = { "F7", "f7", " f7 " })
	void ca5CodigoDeOtroTipo_ERR_TCA_06(String codigo) {
		ReglaNegocioException error = esperarError(datos(codigo, "Fútbol 5", 10), ADMINISTRADOR_SISTEMA,
				"ERR-TCA-06");

		// {codigo} del mensaje, en mayúsculas
		assertThat(error.getParametros()).containsExactly("F7");
	}

	// CA6, política 3
	@Test
	void ca6CapacidadFueraDeRango_noGuarda() {
		esperarError(datos("F5", "Fútbol 5", 23), ADMINISTRADOR_SISTEMA, "ERR-TCA-03");
	}

	// CA6: con otro PAR-TCA-01 cambia el resultado
	@Test
	void ca6RangoSaleDeLaConfiguracion() {
		ModificarTipoCanchaCasoUso conOtroRango = new ModificarTipoCanchaCasoUso(memoria.repositorioTipos(), 2, 8);

		assertThatThrownBy(() -> conOtroRango.ejecutar(datos("F5", "Fútbol 5", 10), ADMINISTRADOR_SISTEMA))
				.isInstanceOf(ReglaNegocioException.class).hasMessage("ERR-TCA-03");
	}

}
