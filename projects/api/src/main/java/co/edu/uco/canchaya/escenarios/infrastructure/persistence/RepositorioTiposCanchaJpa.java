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
			// CA4: otra solicitud guardó el mismo código entre la revisión del caso de uso y este insert
			if (CODIGO_UNICO.equals(nombreRestriccion(e))) {
				throw new ReglaNegocioException("ERR-TCA-02", tipo.getCodigo());
			}
			throw e;
		}
	}

	// HU16: se implementan en la tarea de persistencia (T3), con su prueba primero
	@Override
	public Optional<TipoCancha> buscarPorId(UUID id) {
		throw new UnsupportedOperationException("HU16, T3");
	}

	@Override
	public boolean existeCodigoEnOtroTipo(String codigo, UUID tipoCanchaId) {
		throw new UnsupportedOperationException("HU16, T3");
	}

	@Override
	public void actualizar(TipoCancha tipo) {
		throw new UnsupportedOperationException("HU16, T3");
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
