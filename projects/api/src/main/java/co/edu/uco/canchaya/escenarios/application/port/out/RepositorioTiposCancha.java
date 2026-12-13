package co.edu.uco.canchaya.escenarios.application.port.out;

import java.util.List;
import java.util.Optional;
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

	/** HU16, política 5. */
	Optional<TipoCancha> buscarPorId(UUID id);

	/**
	 * HU16, política 6: si otro tipo, distinto de {@code tipoCanchaId}, ya tiene el código. El código
	 * llega ya en mayúsculas (TipoCancha.normalizarCodigo).
	 */
	boolean existeCodigoEnOtroTipo(String codigo, UUID tipoCanchaId);

	/**
	 * HU16: guarda el código, el nombre y la capacidad.
	 *
	 * @throws co.edu.uco.canchaya.transversal.domain.ReglaNegocioException ERR-TCA-06 si otra
	 *                                                                     solicitud dejó el mismo
	 *                                                                     código al mismo tiempo
	 */
	void actualizar(TipoCancha tipo);

}
