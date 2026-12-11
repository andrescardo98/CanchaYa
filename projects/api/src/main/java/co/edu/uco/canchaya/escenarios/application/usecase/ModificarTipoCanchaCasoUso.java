package co.edu.uco.canchaya.escenarios.application.usecase;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import co.edu.uco.canchaya.escenarios.application.port.in.ModificarTipoCancha;
import co.edu.uco.canchaya.escenarios.application.port.out.RepositorioTiposCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

/**
 * Orden de P2: el rol antes que la existencia, para que quien no tiene el rol no pueda averiguar qué
 * identificadores existen. El tipo modificado solo vive en memoria hasta {@code actualizar}, así que
 * un error en la política 6 no deja nada guardado.
 */
@Service
public class ModificarTipoCanchaCasoUso implements ModificarTipoCancha {

	private final RepositorioTiposCancha repositorio;
	private final int capacidadMinima;
	private final int capacidadMaxima;

	public ModificarTipoCanchaCasoUso(RepositorioTiposCancha repositorio,
			@Value("${canchaya.tipo-cancha.capacidad-minima}") int capacidadMinima,
			@Value("${canchaya.tipo-cancha.capacidad-maxima}") int capacidadMaxima) {
		this.repositorio = repositorio;
		this.capacidadMinima = capacidadMinima;
		this.capacidadMaxima = capacidadMaxima;
	}

	@Override
	public TipoCancha ejecutar(DatosModificacionTipoCancha datos, Solicitante solicitante) {
		// Política 1
		TipoCancha.validarAdministrador(solicitante);
		// Política 5
		TipoCancha tipo = repositorio.buscarPorId(datos.tipoCanchaId())
				.orElseThrow(() -> new ReglaNegocioException("ERR-TCA-05"));

		// Políticas 1 y 3; deja el código en mayúsculas (P4 de HU15)
		tipo.modificar(datos.codigo(), datos.nombre(), datos.capacidadJugadores(), solicitante, capacidadMinima,
				capacidadMaxima);

		// Política 6: el propio tipo sí puede conservar su código
		if (repositorio.existeCodigoEnOtroTipo(tipo.getCodigo(), tipo.getId())) {
			throw new ReglaNegocioException("ERR-TCA-06", tipo.getCodigo());
		}

		repositorio.actualizar(tipo);
		return tipo;
	}

}
