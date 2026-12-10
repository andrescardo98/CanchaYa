package co.edu.uco.canchaya.escenarios.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import co.edu.uco.canchaya.identidad.domain.Rol;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

/** HU15, CA8: avisar al perder el foco si el código ya existe. */
class ConsultarCodigoTipoCanchaDisponibleCasoUsoTest {

	private static final Solicitante ADMINISTRADOR_SISTEMA = new Solicitante(UUID.randomUUID(),
			Rol.ADMINISTRADOR_SISTEMA);

	private ConsultarCodigoTipoCanchaDisponibleCasoUso casoUso;

	@BeforeEach
	void preparar() {
		CanchasEnMemoria memoria = new CanchasEnMemoria();
		memoria.tipo("F5", "Fútbol 5", 10);
		casoUso = new ConsultarCodigoTipoCanchaDisponibleCasoUso(memoria.repositorioTipos());
	}

	@Test
	void ca8CodigoLibre_disponible() {
		assertThat(casoUso.ejecutar("F8", ADMINISTRADOR_SISTEMA)).isTrue();
	}

	// P4: compara igual que el registro
	@ParameterizedTest
	@ValueSource(strings = { "F5", "f5", " f5 " })
	void ca8CodigoOcupado_noDisponible(String codigo) {
		assertThat(casoUso.ejecutar(codigo, ADMINISTRADOR_SISTEMA)).isFalse();
	}

	// CA3 y P5: solo el administrador del sistema consulta
	@Test
	void ca3SinRol_ERR_TCA_01() {
		Solicitante jugador = new Solicitante(UUID.randomUUID(), Rol.JUGADOR);

		assertThatThrownBy(() -> casoUso.ejecutar("F8", jugador)).isInstanceOf(ReglaNegocioException.class)
				.hasMessage("ERR-TCA-01");
	}

}
