package co.edu.uco.canchaya.escenarios.infrastructure.rest;

import co.edu.uco.canchaya.escenarios.application.port.in.RegistrarTipoCancha.DatosRegistroTipoCancha;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * En message va el código del catálogo; el texto lo pone ManejadorErrores. El rango de la
 * capacidad no se revisa aquí: lo revisa el dominio con ERR-TCA-03 (CA5, P2). El código admite
 * minúsculas: el dominio lo pasa a mayúsculas (P4). El id no llega: lo pone el servidor.
 */
record SolicitudRegistroTipoCancha(

		@NotBlank(message = "ERR-GEN-01")
		@Size(min = 2, max = 5, message = "ERR-GEN-03")
		@Pattern(regexp = "^[A-Za-z0-9]*$", message = "ERR-GEN-02")
		String codigo,

		@NotBlank(message = "ERR-GEN-01")
		@Size(min = 1, max = 50, message = "ERR-GEN-03")
		String nombre,

		@NotNull(message = "ERR-GEN-01")
		Integer capacidadJugadores) {

	// AG-06: sin espacios en los extremos
	SolicitudRegistroTipoCancha {
		codigo = codigo == null ? null : codigo.strip();
		nombre = nombre == null ? null : nombre.strip();
	}

	DatosRegistroTipoCancha aDatos() {
		return new DatosRegistroTipoCancha(codigo, nombre, capacidadJugadores);
	}

}
