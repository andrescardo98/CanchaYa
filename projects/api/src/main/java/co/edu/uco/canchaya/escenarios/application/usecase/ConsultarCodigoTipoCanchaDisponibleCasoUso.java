package co.edu.uco.canchaya.escenarios.application.usecase;

import org.springframework.stereotype.Service;

import co.edu.uco.canchaya.escenarios.application.port.in.ConsultarCodigoTipoCanchaDisponible;
import co.edu.uco.canchaya.escenarios.application.port.out.RepositorioTiposCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Solicitante;

@Service
public class ConsultarCodigoTipoCanchaDisponibleCasoUso implements ConsultarCodigoTipoCanchaDisponible {

	private final RepositorioTiposCancha repositorio;

	public ConsultarCodigoTipoCanchaDisponibleCasoUso(RepositorioTiposCancha repositorio) {
		this.repositorio = repositorio;
	}

	@Override
	public boolean ejecutar(String codigo, Solicitante solicitante) {
		// P5: solo quien puede registrar pregunta
		TipoCancha.validarAdministrador(solicitante);
		// P4: se compara igual que en el registro
		return !repositorio.existeCodigo(TipoCancha.normalizarCodigo(codigo));
	}

}
