package co.edu.uco.canchaya.identidad.infrastructure.rest;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import co.edu.uco.canchaya.identidad.domain.IndicativoCelular;
import co.edu.uco.canchaya.transversal.infrastructure.rest.CatalogoMensajes;

/**
 * HU1, CA14 (P1 de HU1-formato-celular): la pantalla muestra como ayuda el formato del celular del
 * país elegido, que toma de formato.numeroCelular.<ISO> del catálogo. El backend usa el texto del
 * enum en ERR-USU-17. Esta prueba evita que los dos digan cosas distintas.
 */
class FormatoCelularCatalogoTest {

	private final CatalogoMensajes catalogo = new CatalogoMensajes();

	@ParameterizedTest
	@EnumSource(IndicativoCelular.class)
	void ca14ElCatalogoTieneElMismoFormatoQueElEnumParaCadaPais(IndicativoCelular pais) {
		assertThat(catalogo.formatoEsperado("numeroCelular." + pais.name()))
				.isEqualTo(pais.getFormatoEsperado());
	}

	@Test
	void p3ElCampoSinIndicativoTieneSuPropioFormato() {
		assertThat(catalogo.formatoEsperado("numeroCelularSinIndicativo"))
				.isEqualTo("Escriba solo los dígitos del número, sin el indicativo ni espacios.");
	}

}
