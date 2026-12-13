package co.edu.uco.canchaya.escenarios.infrastructure.rest;

import co.edu.uco.canchaya.escenarios.domain.TipoCancha;

// HU16: con el tipo guardado, el formulario muestra los datos como quedaron, por ejemplo el código en
// mayúsculas (AG-04). El id no se muestra (AG-14)
record RespuestaModificarTipoCancha(String codigo, String mensaje, RespuestaTipoCancha tipoCancha) {

	static RespuestaModificarTipoCancha de(TipoCancha tipo, String codigo, String mensaje) {
		return new RespuestaModificarTipoCancha(codigo, mensaje, RespuestaTipoCancha.de(tipo));
	}

}
