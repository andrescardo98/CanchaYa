package co.edu.uco.canchaya.escenarios.application.port.in;

import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Solicitante;

/** HU15: agregar una modalidad de fútbol al catálogo. */
public interface RegistrarTipoCancha {

	/**
	 * @return el tipo guardado, con su identificador y el código en mayúsculas
	 * @throws co.edu.uco.canchaya.transversal.domain.ReglaNegocioException ERR-TCA-01 a ERR-TCA-03
	 */
	TipoCancha ejecutar(DatosRegistroTipoCancha datos, Solicitante solicitante);

	record DatosRegistroTipoCancha(String codigo, String nombre, int capacidadJugadores) {
	}

}
