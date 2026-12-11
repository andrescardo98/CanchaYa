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

/**
 * HU16: responsabilidad «modificar» de TipoCancha (políticas 1 y 3; la 5 y la 6 necesitan la base de
 * datos y las revisa el caso de uso).
 */
class TipoCanchaModificarTest {

	// PAR-TCA-01: en el dominio llega como argumento (P3); aquí, los valores del catálogo
	private static final int MINIMO = 2;
	private static final int MAXIMO = 22;

	private static final UUID ID = UUID.randomUUID();

	private static final Solicitante ADMINISTRADOR_SISTEMA = new Solicitante(UUID.randomUUID(),
			Rol.ADMINISTRADOR_SISTEMA);

	private static TipoCancha f8() {
		return TipoCancha.reconstruir(ID, "F8", "Fútbol 8", 16);
	}

	private static void esperarError(Runnable accion, String codigo) {
		assertThatThrownBy(accion::run).isInstanceOf(ReglaNegocioException.class)
				.extracting(e -> ((ReglaNegocioException) e).getCodigoMensaje()).isEqualTo(codigo);
	}

	private static void sinCambios(TipoCancha tipo) {
		assertThat(tipo.getId()).isEqualTo(ID);
		assertThat(tipo.getCodigo()).isEqualTo("F8");
		assertThat(tipo.getNombre()).isEqualTo("Fútbol 8");
		assertThat(tipo.getCapacidadJugadores()).isEqualTo(16);
	}

	// CA1: código en mayúsculas y recortado (P4 de HU15), nombre recortado (AG-06); el id no cambia
	@Test
	void ca1Modificar_cambiaLosDatosYConservaElId() {
		TipoCancha tipo = f8();

		tipo.modificar(" f9 ", "  Fútbol 9 ", 18, ADMINISTRADOR_SISTEMA, MINIMO, MAXIMO);

		assertThat(tipo.getId()).isEqualTo(ID);
		assertThat(tipo.getCodigo()).isEqualTo("F9");
		assertThat(tipo.getNombre()).isEqualTo("Fútbol 9");
		assertThat(tipo.getCapacidadJugadores()).isEqualTo(18);
	}

	// CA3, política 1 (RN-16): el tipo no cambia
	@ParameterizedTest
	@EnumSource(value = Rol.class, names = "ADMINISTRADOR_SISTEMA", mode = EnumSource.Mode.EXCLUDE)
	void ca3SinRolAdministradorSistema_ERR_TCA_01(Rol rol) {
		TipoCancha tipo = f8();
		Solicitante solicitante = new Solicitante(UUID.randomUUID(), rol);

		esperarError(() -> tipo.modificar("F9", "Fútbol 9", 18, solicitante, MINIMO, MAXIMO), "ERR-TCA-01");
		sinCambios(tipo);
	}

	@Test
	void ca3SinSolicitante_ERR_TCA_01() {
		TipoCancha tipo = f8();

		esperarError(() -> tipo.modificar("F9", "Fútbol 9", 18, null, MINIMO, MAXIMO), "ERR-TCA-01");
		sinCambios(tipo);
	}

	// CA6, política 3 (PAR-TCA-01): el tipo no cambia
	@ParameterizedTest
	@ValueSource(ints = { -1, 0, 1, 23, 100 })
	void ca6CapacidadFueraDeRango_ERR_TCA_03(int capacidad) {
		TipoCancha tipo = f8();

		esperarError(() -> tipo.modificar("F9", "Fútbol 9", capacidad, ADMINISTRADOR_SISTEMA, MINIMO, MAXIMO),
				"ERR-TCA-03");
		sinCambios(tipo);
	}

	@ParameterizedTest
	@ValueSource(ints = { 2, 22 })
	void ca6CapacidadEnLosLimites_seModifica(int capacidad) {
		TipoCancha tipo = f8();

		tipo.modificar("F8", "Fútbol 8", capacidad, ADMINISTRADOR_SISTEMA, MINIMO, MAXIMO);

		assertThat(tipo.getCapacidadJugadores()).isEqualTo(capacidad);
	}

	// CA6 y P3: el rango no está fijo en el dominio, sale de PAR-TCA-01
	@Test
	void ca6ElRangoLlegaComoArgumento() {
		TipoCancha tipo = f8();

		esperarError(() -> tipo.modificar("F8", "Fútbol 8", 16, ADMINISTRADOR_SISTEMA, 2, 14), "ERR-TCA-03");
	}

}
