package co.edu.uco.canchaya.escenarios.infrastructure.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import co.edu.uco.canchaya.escenarios.application.port.out.RepositorioTiposCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

@Repository
class RepositorioTiposCanchaJpa implements RepositorioTiposCancha {

	private static final String CODIGO_UNICO = "uq_tipo_cancha_codigo";

	private final TipoCanchaJpa jpa;

	RepositorioTiposCanchaJpa(TipoCanchaJpa jpa) {
		this.jpa = jpa;
	}

	@Override
	public boolean existePorId(UUID id) {
		return jpa.existsById(id);
	}

	@Override
	@Transactional(readOnly = true)
	public List<TipoCancha> listar() {
		return jpa.findAllByOrderByCodigoAsc().stream().map(TipoCanchaEntidad::aDominio).toList();
	}

	@Override
	public boolean existeCodigo(String codigo) {
		return jpa.existsByCodigo(codigo);
	}

	@Override
	@Transactional
	public void guardar(TipoCancha tipo) {
		try {
			// flush para que la base rechace aquí y no al confirmar, donde ya no se podría traducir
			jpa.saveAndFlush(TipoCanchaEntidad.desde(tipo));
		} catch (DataIntegrityViolationException e) {
			// CA4 de HU15: otra solicitud guardó el mismo código entre la revisión del caso de uso y este insert
			throw traducirCodigoRepetido(e, "ERR-TCA-02", tipo.getCodigo());
		}
	}

	// HU16, política 5
	@Override
	@Transactional(readOnly = true)
	public Optional<TipoCancha> buscarPorId(UUID id) {
		return jpa.findById(id).map(TipoCanchaEntidad::aDominio);
	}

	// HU16, política 6
	@Override
	public boolean existeCodigoEnOtroTipo(String codigo, UUID tipoCanchaId) {
		return jpa.existsByCodigoAndIdNot(codigo, tipoCanchaId);
	}

	// HU16. El caso de uso ya revisó que el tipo existe (política 5)
	@Override
	@Transactional
	public void actualizar(TipoCancha tipo) {
		TipoCanchaEntidad entidad = jpa.findById(tipo.getId())
				.orElseThrow(() -> new ReglaNegocioException("ERR-TCA-05"));
		entidad.actualizarDesde(tipo);
		try {
			// flush para que la base rechace aquí y no al confirmar, donde ya no se podría traducir
			jpa.saveAndFlush(entidad);
		} catch (DataIntegrityViolationException e) {
			// CA5: otra solicitud dejó el mismo código entre la revisión del caso de uso y este update
			throw traducirCodigoRepetido(e, "ERR-TCA-06", tipo.getCodigo());
		}
	}

	/** uq_tipo_cancha_codigo: ERR-TCA-02 al registrar y ERR-TCA-06 al modificar. Otra violación sigue igual. */
	private static RuntimeException traducirCodigoRepetido(DataIntegrityViolationException e, String codigoMensaje,
			String codigo) {
		return CODIGO_UNICO.equals(nombreRestriccion(e)) ? new ReglaNegocioException(codigoMensaje, codigo) : e;
	}

	private static String nombreRestriccion(Throwable error) {
		for (Throwable causa = error; causa != null; causa = causa.getCause()) {
			if (causa instanceof ConstraintViolationException violacion) {
				return violacion.getConstraintName();
			}
		}
		return null;
	}

}
