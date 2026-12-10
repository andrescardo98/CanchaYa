package co.edu.uco.canchaya.escenarios.infrastructure.rest;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import co.edu.uco.canchaya.escenarios.application.port.in.ConsultarCodigoTipoCanchaDisponible;
import co.edu.uco.canchaya.escenarios.application.port.in.ListarTiposCancha;
import co.edu.uco.canchaya.escenarios.application.port.in.RegistrarTipoCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.transversal.infrastructure.rest.CatalogoMensajes;
import jakarta.validation.Valid;

/** El catálogo de tipos de cancha (HU6 y HU15; P7 de HU15). */
@RestController
class TipoCanchaController {

	private final RegistrarTipoCancha registrarTipo;
	private final ConsultarCodigoTipoCanchaDisponible consultarCodigoDisponible;
	private final ListarTiposCancha listarTipos;
	private final CatalogoMensajes catalogo;

	TipoCanchaController(RegistrarTipoCancha registrarTipo,
			ConsultarCodigoTipoCanchaDisponible consultarCodigoDisponible, ListarTiposCancha listarTipos,
			CatalogoMensajes catalogo) {
		this.registrarTipo = registrarTipo;
		this.consultarCodigoDisponible = consultarCodigoDisponible;
		this.listarTipos = listarTipos;
		this.catalogo = catalogo;
	}

	// HU15, CA1 a CA5
	@PostMapping("/api/tipos-cancha")
	ResponseEntity<RespuestaRegistroTipoCancha> registrar(@Valid @RequestBody SolicitudRegistroTipoCancha solicitud,
			Solicitante solicitante) {
		TipoCancha tipo = registrarTipo.ejecutar(solicitud.aDatos(), solicitante);
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(new RespuestaRegistroTipoCancha("EXI-TCA-01", catalogo.texto("EXI-TCA-01"), tipo.getId()));
	}

	// HU15, CA8
	@GetMapping("/api/tipos-cancha/codigo-disponible")
	CodigoTipoCanchaDisponible.Respuesta codigoDisponible(@Valid CodigoTipoCanchaDisponible.Solicitud solicitud,
			Solicitante solicitante) {
		if (consultarCodigoDisponible.ejecutar(solicitud.codigo(), solicitante)) {
			return new CodigoTipoCanchaDisponible.Respuesta(true, null, null);
		}
		// P4: el mensaje muestra el código como quedaría guardado
		String codigo = TipoCancha.normalizarCodigo(solicitud.codigo());
		return new CodigoTipoCanchaDisponible.Respuesta(false, "ERR-TCA-02",
				catalogo.texto("ERR-TCA-02", List.of(codigo)));
	}

	// HU6, CA10: solo lectura y pública (filtro de HU18). Protegerla para la gestión es de HU14
	@GetMapping("/api/tipos-cancha")
	List<RespuestaTipoCancha> listar() {
		return listarTipos.ejecutar().stream().map(RespuestaTipoCancha::de).toList();
	}

}
