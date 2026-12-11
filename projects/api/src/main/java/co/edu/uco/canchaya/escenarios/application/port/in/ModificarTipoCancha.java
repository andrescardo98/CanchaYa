package co.edu.uco.canchaya.escenarios.application.port.in;

import java.util.UUID;

import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Solicitante;

/** HU16: cambiar el código, el nombre o la capacidad de jugadores de un tipo de cancha. */
public interface ModificarTipoCancha {

	/**
	 * @return el tipo con sus datos actualizados y el código en mayúsculas
	 * @throws co.edu.uco.canchaya.transversal.domain.ReglaNegocioException ERR-TCA-01, 03, 05 o 06
	 */
	TipoCancha ejecutar(DatosModificacionTipoCancha datos, Solicitante solicitante);

	record DatosModificacionTipoCancha(UUID tipoCanchaId, String codigo, String nombre, int capacidadJugadores) {
	}

}
