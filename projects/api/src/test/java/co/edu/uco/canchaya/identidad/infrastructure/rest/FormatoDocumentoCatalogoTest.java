package co.edu.uco.canchaya.identidad.infrastructure.rest;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import co.edu.uco.canchaya.identidad.domain.TipoDocumento;
import co.edu.uco.canchaya.transversal.infrastructure.rest.CatalogoMensajes;

/**
 * HU1, CA10 (P1 de la especificación de la pantalla): la pantalla muestra como ayuda el formato de
 * cada tipo de documento, que toma de formato.numeroDocumento.<TIPO> del catálogo. El backend usa
 * el texto del enum en ERR-USU-13. Esta prueba evita que los dos digan cosas distintas.
 */
class FormatoDocumentoCatalogoTest {

	private final CatalogoMensajes catalogo = new CatalogoMensajes();

	@ParameterizedTest
	@EnumSource(TipoDocumento.class)
	void ca10ElCatalogoTieneElMismoFormatoQueElEnumParaCadaTipo(TipoDocumento tipo) {
		assertThat(catalogo.formatoEsperado("numeroDocumento." + tipo.name()))
				.isEqualTo(tipo.getFormatoEsperado());
	}

}
