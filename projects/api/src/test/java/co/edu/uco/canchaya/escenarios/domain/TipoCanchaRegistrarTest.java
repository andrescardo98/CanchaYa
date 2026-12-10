package co.edu.uco.canchaya.escenarios.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

import co.edu.uco.canchaya.identidad.domain.Rol;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

/** HU15: responsabilidad «registrar» de TipoCancha (políticas 1 y 3; la 2 y la 4 las revisa el caso de uso). */
class TipoCanchaRegistrarTest {

	// PAR-TCA-01: en el dominio llega como argumento; aquí, los valores del catálogo
	private static final int MINIMO = 2;
	private static final int MAXIMO = 22;

	private static final Solicitante ADMINISTRADOR_SISTEMA = new Solicitante(UUID.randomUUID(),
			Rol.ADMINISTRADOR_SISTEMA);

	private static void esperarError(Runnable accion, String codigo) {
		assertThatThrownBy(accion::run).isInstanceOf(ReglaNegocioException.class)
				.extracting(e -> ((ReglaNegocioException) e).getCodigoMensaje()).isEqualTo(codigo);
	}

	private static TipoCancha registrar(String codigo, int capacidad, Solicitante solicitante) {
		return TipoCancha.registrar(codigo, "Fútbol 8", capacidad, solicitante, MINIMO, MAXIMO);
	}

	// CA1 y P4: el código se pasa a mayúsculas; código y nombre sin espacios en los extremos (AG-06)
	@Test
	void ca1Registrar_creaElTipoConCodigoEnMayusculas() {
		TipoCancha tipo = TipoCancha.registrar(" f8 ", "  Fútbol 8 ", 16, ADMINISTRADOR_SISTEMA, MINIMO, MAXIMO);

		assertThat(tipo.getId()).isNotNull();
		assertThat(tipo.getCodigo()).isEqualTo("F8");
		assertThat(tipo.getNombre()).isEqualTo("Fútbol 8");
		assertThat(tipo.getCapacidadJugadores()).isEqualTo(16);
	}

	// CA3, política 1 (RN-16)
	@ParameterizedTest
	@EnumSource(value = Rol.class, names = "ADMINISTRADOR_SISTEMA", mode = EnumSource.Mode.EXCLUDE)
	void ca3SinRolAdministradorSistema_ERR_TCA_01(Rol rol) {
		Solicitante solicitante = new Solicitante(UUID.randomUUID(), rol);

		esperarError(() -> registrar("F8", 16, solicitante), "ERR-TCA-01");
	}

	@Test
	void ca3SinSolicitante_ERR_TCA_01() {
		esperarError(() -> registrar("F8", 16, null), "ERR-TCA-01");
	}

	// CA3: el rol se revisa antes que la capacidad
	@Test
	void ca3SinRolYCapacidadFueraDeRango_ERR_TCA_01() {
		Solicitante jugador = new Solicitante(UUID.randomUUID(), Rol.JUGADOR);

		esperarError(() -> registrar("F8", 30, jugador), "ERR-TCA-01");
	}

	// CA5, política 3 (PAR-TCA-01)
	@ParameterizedTest
	@ValueSource(ints = { -1, 0, 1, 23, 100 })
	void ca5CapacidadFueraDeRango_ERR_TCA_03(int capacidad) {
		esperarError(() -> registrar("F8", capacidad, ADMINISTRADOR_SISTEMA), "ERR-TCA-03");
	}

	@ParameterizedTest
	@ValueSource(ints = { 2, 22 })
	void ca5CapacidadEnLosLimites_seRegistra(int capacidad) {
		assertThat(registrar("F8", capacidad, ADMINISTRADOR_SISTEMA).getCapacidadJugadores()).isEqualTo(capacidad);
	}

	// CA5: el rango no está fijo en el dominio, sale de PAR-TCA-01
	@Test
	void ca5ElRangoLlegaComoArgumento() {
		esperarError(() -> TipoCancha.registrar("F8", "Fútbol 8", 16, ADMINISTRADOR_SISTEMA, 2, 14), "ERR-TCA-03");
	}

	// CA8 y P4: la consulta de código disponible compara igual que el registro
	@Test
	void ca8NormalizarCodigo_recortaYPasaAMayusculas() {
		assertThat(TipoCancha.normalizarCodigo(" f11 ")).isEqualTo("F11");
		assertThat(TipoCancha.normalizarCodigo(null)).isNull();
	}

	// CA3 y P5: la consulta de código disponible también exige el rol
	@Test
	void ca3ValidarAdministrador() {
		TipoCancha.validarAdministrador(ADMINISTRADOR_SISTEMA);
		esperarError(() -> TipoCancha.validarAdministrador(new Solicitante(UUID.randomUUID(), Rol.ADMINISTRADOR_CANCHA)),
				"ERR-TCA-01");
	}

	// Política 4: los mismos datos con otro identificador
	@Test
	void politica4ConNuevoId_cambiaSoloElId() {
		TipoCancha tipo = registrar("F8", 16, ADMINISTRADOR_SISTEMA);

		TipoCancha otro = tipo.conNuevoId();

		assertThat(otro.getId()).isNotEqualTo(tipo.getId());
		assertThat(otro.getCodigo()).isEqualTo("F8");
		assertThat(otro.getNombre()).isEqualTo("Fútbol 8");
		assertThat(otro.getCapacidadJugadores()).isEqualTo(16);
	}

}
