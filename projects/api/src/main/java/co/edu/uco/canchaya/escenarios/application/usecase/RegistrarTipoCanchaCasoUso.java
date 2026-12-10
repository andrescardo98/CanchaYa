package co.edu.uco.canchaya.escenarios.application.usecase;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import co.edu.uco.canchaya.escenarios.application.port.in.RegistrarTipoCancha;
import co.edu.uco.canchaya.escenarios.application.port.out.RepositorioTiposCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

@Service
public class RegistrarTipoCanchaCasoUso implements RegistrarTipoCancha {

	private static final Logger LOG = LoggerFactory.getLogger(RegistrarTipoCanchaCasoUso.class);

	private final RepositorioTiposCancha repositorio;
	private final int capacidadMinima;
	private final int capacidadMaxima;

	public RegistrarTipoCanchaCasoUso(RepositorioTiposCancha repositorio,
			@Value("${canchaya.tipo-cancha.capacidad-minima}") int capacidadMinima,
			@Value("${canchaya.tipo-cancha.capacidad-maxima}") int capacidadMaxima) {
		this.repositorio = repositorio;
		this.capacidadMinima = capacidadMinima;
		this.capacidadMaxima = capacidadMaxima;
	}

	@Override
	public TipoCancha ejecutar(DatosRegistroTipoCancha datos, Solicitante solicitante) {
		// Políticas 1 y 3
		TipoCancha tipo = TipoCancha.registrar(datos.codigo(), datos.nombre(), datos.capacidadJugadores(),
				solicitante, capacidadMinima, capacidadMaxima);

		// Política 2, con el código ya en mayúsculas (P4)
		if (repositorio.existeCodigo(tipo.getCodigo())) {
			throw new ReglaNegocioException("ERR-TCA-02", tipo.getCodigo());
		}
		// Política 4. ERR-TCA-04 solo va al log; el usuario no lo ve.
		while (repositorio.existePorId(tipo.getId())) {
			LOG.warn("ERR-TCA-04 objeto=TipoCancha id={}", tipo.getId());
			tipo = tipo.conNuevoId();
		}

		repositorio.guardar(tipo);
		return tipo;
	}

}
