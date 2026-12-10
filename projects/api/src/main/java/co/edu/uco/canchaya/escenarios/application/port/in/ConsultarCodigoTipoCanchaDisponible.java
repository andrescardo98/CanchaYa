package co.edu.uco.canchaya.escenarios.application.port.in;

import co.edu.uco.canchaya.identidad.domain.Solicitante;

// HU15, CA8: el formulario pregunta si el código está libre al salir del campo
public interface ConsultarCodigoTipoCanchaDisponible {

	/**
	 * @return falso si ya hay un tipo con ese código, después de pasarlo a mayúsculas
	 * @throws co.edu.uco.canchaya.transversal.domain.ReglaNegocioException ERR-TCA-01
	 */
	boolean ejecutar(String codigo, Solicitante solicitante);

}
