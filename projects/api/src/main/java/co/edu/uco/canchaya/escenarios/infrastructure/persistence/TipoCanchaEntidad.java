package co.edu.uco.canchaya.escenarios.infrastructure.persistence;

import java.util.UUID;

import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// La V2 carga F5, F7 y F11; HU15 registra otros y HU16 los modifica
@Entity
@Table(name = "tipo_cancha")
class TipoCanchaEntidad {

	@Id
	@Column(name = "id")
	private UUID id;

	@Column(name = "codigo", length = 5)
	private String codigo;

	@Column(name = "nombre", length = 50)
	private String nombre;

	@Column(name = "capacidad_jugadores")
	private short capacidadJugadores;

	protected TipoCanchaEntidad() {
	}

	static TipoCanchaEntidad desde(TipoCancha tipo) {
		TipoCanchaEntidad entidad = new TipoCanchaEntidad();
		entidad.id = tipo.getId();
		entidad.actualizarDesde(tipo);
		return entidad;
	}

	/** HU16: todo menos el id, que no cambia. */
	void actualizarDesde(TipoCancha tipo) {
		codigo = tipo.getCodigo();
		nombre = tipo.getNombre();
		// Cabe en SMALLINT: el dominio ya revisó el rango de PAR-TCA-01
		capacidadJugadores = (short) tipo.getCapacidadJugadores();
	}

	TipoCancha aDominio() {
		return TipoCancha.reconstruir(id, codigo, nombre, capacidadJugadores);
	}

}
