package co.edu.uco.canchaya.escenarios.infrastructure.rest;

import com.fasterxml.jackson.annotation.JsonInclude;

import jakarta.validation.constraints.NotBlank;

// HU15, CA8: igual que NombreCanchaDisponible de HU6
final class CodigoTipoCanchaDisponible {

	private CodigoTipoCanchaDisponible() {
	}

	// Llega por la URL: ?codigo=...
	record Solicitud(@NotBlank(message = "ERR-GEN-01") String codigo) {
	}

	@JsonInclude(JsonInclude.Include.NON_NULL)
	record Respuesta(boolean disponible, String codigo, String mensaje) {
	}

}
