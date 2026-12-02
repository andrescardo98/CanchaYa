package co.edu.uco.canchaya.identidad.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** Política 17 de Usuario: indicativos admitidos y formato del celular de cada país (PAR-USU-13). */
class IndicativoCelularTest {

	@ParameterizedTest(name = "{0}: {1} es válido")
	@DisplayName("CA14: cada país acepta un número con su cantidad de dígitos y su primer dígito")
	@CsvSource({
			"CO, +573001234567",
			"VE, +584121234567",
			"EC, +593991234567",
			"PE, +51912345678",
			"PA, +50761234567",
			"MX, +525512345678",
			"US, +12025550123",
			"ES, +34612345678",
			"ES, +34712345678",
			"AR, +5491123456789" })
	void ca14AceptaElFormatoDelPais(IndicativoCelular pais, String numero) {
		assertThat(IndicativoCelular.de(numero)).contains(pais);
		assertThat(pais.validarNumero(numero)).isTrue();
	}

	@ParameterizedTest(name = "{0}: {1} no es válido")
	@DisplayName("CA14: cada país rechaza otra cantidad de dígitos o otro primer dígito")
	@CsvSource({
			"CO, +57300123456", // 9 dígitos
			"CO, +5730012345678", // 11 dígitos
			"CO, +576045551234", // fijo de Medellín: empieza por 6
			"VE, +582121234567", // empieza por 2
			"EC, +59321234567", // empieza por 2 y tiene 8
			"PE, +5112345678", // empieza por 1 y tiene 8
			"PA, +5072123456", // empieza por 2
			"MX, +52551234567", // 9 dígitos
			"US, +1202555012", // 9 dígitos
			"ES, +34912345678", // fijo: empieza por 9
			"AR, +541123456789", // sin el 9 de celular
			"CO, +57" })
	void ca14RechazaOtroFormato(IndicativoCelular pais, String numero) {
		assertThat(IndicativoCelular.de(numero)).contains(pais);
		assertThat(pais.validarNumero(numero)).isFalse();
	}

	@ParameterizedTest
	@DisplayName("CA14: sin + o con un indicativo que no está en la lista no hay país")
	@ValueSource(strings = { "+3005697411", "3001234567", "573001234567", "+49151234567", "+", "" })
	void ca14IndicativoDesconocido(String numero) {
		assertThat(IndicativoCelular.de(numero)).isEmpty();
	}

	@Test
	void sinNumeroNoHayPais() {
		assertThat(IndicativoCelular.de(null)).isEmpty();
	}

	@Test
	@DisplayName("Ningún indicativo es el comienzo de otro: cada número corresponde a lo sumo a un país")
	void ningunIndicativoEsPrefijoDeOtro() {
		for (IndicativoCelular a : IndicativoCelular.values()) {
			for (IndicativoCelular b : IndicativoCelular.values()) {
				if (a != b) {
					assertThat(b.getIndicativo()).doesNotStartWith(a.getIndicativo());
				}
			}
		}
	}

	@Test
	void indicativosAdmitidosEnElOrdenDePAR_USU_13() {
		assertThat(IndicativoCelular.indicativosAdmitidos())
				.isEqualTo("+57, +58, +593, +51, +507, +52, +1, +34 o +54");
	}

}
