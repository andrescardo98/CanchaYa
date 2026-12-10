package co.edu.uco.canchaya.escenarios.application.port.out;

import java.util.List;
import java.util.UUID;

import co.edu.uco.canchaya.escenarios.domain.TipoCancha;

public interface RepositorioTiposCancha {

	boolean existePorId(UUID id);

	/** Ordenados por código. */
	List<TipoCancha> listar();

	/** HU15, política 2. El código llega ya en mayúsculas (TipoCancha.normalizarCodigo). */
	boolean existeCodigo(String codigo);

	/**
	 * HU15.
	 *
	 * @throws co.edu.uco.canchaya.transversal.domain.ReglaNegocioException ERR-TCA-02 si otra
	 *                                                                     solicitud guardó el mismo
	 *                                                                     código al mismo tiempo
	 */
	void guardar(TipoCancha tipo);

}
