package co.edu.uco.canchaya.escenarios.infrastructure.rest;

import java.util.UUID;

import co.edu.uco.canchaya.escenarios.application.port.in.ModificarTipoCancha.DatosModificacionTipoCancha;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * HU16: las mismas reglas de SolicitudRegistroTipoCancha (HU15). El rango de la capacidad lo revisa el
 * dominio con ERR-TCA-03 (CA6, P5). El id no va en el cuerpo: sale de la ruta.
 */
record SolicitudModificarTipoCancha(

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
	SolicitudModificarTipoCancha {
		codigo = codigo == null ? null : codigo.strip();
		nombre = nombre == null ? null : nombre.strip();
	}

	DatosModificacionTipoCancha aDatos(UUID tipoCanchaId) {
		return new DatosModificacionTipoCancha(tipoCanchaId, codigo, nombre, capacidadJugadores);
	}

}
