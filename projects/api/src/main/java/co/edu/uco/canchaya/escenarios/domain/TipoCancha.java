package co.edu.uco.canchaya.escenarios.domain;

import java.util.Locale;
import java.util.UUID;

import co.edu.uco.canchaya.identidad.domain.Rol;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

/**
 * Modalidad de fútbol de una cancha. La migración V2 carga F5, F7 y F11; el administrador del
 * sistema registra otras (HU15). Modificar y eliminar son de HU16 y HU17 (D04).
 */
public final class TipoCancha {

	private final UUID id;
	private final String codigo;
	private final String nombre;
	private final int capacidadJugadores;

	private TipoCancha(UUID id, String codigo, String nombre, int capacidadJugadores) {
		this.id = id;
		this.codigo = codigo;
		this.nombre = nombre;
		this.capacidadJugadores = capacidadJugadores;
	}

	/**
	 * Responsabilidad «registrar» (HU15). Las políticas 2 (código único) y 4 (id único) necesitan
	 * la base de datos: las revisa el caso de uso.
	 *
	 * @param capacidadMinima PAR-TCA-01
	 * @param capacidadMaxima PAR-TCA-01
	 * @throws ReglaNegocioException ERR-TCA-01 o ERR-TCA-03
	 */
	public static TipoCancha registrar(String codigo, String nombre, int capacidadJugadores, Solicitante solicitante,
			int capacidadMinima, int capacidadMaxima) {
		validarAdministrador(solicitante);
		// Política 3
		if (capacidadJugadores < capacidadMinima || capacidadJugadores > capacidadMaxima) {
			throw new ReglaNegocioException("ERR-TCA-03");
		}
		return new TipoCancha(UUID.randomUUID(), normalizarCodigo(codigo), nombre.strip(), capacidadJugadores);
	}

	/**
	 * Política 1 (RN-16): solo el administrador del sistema gestiona el catálogo.
	 *
	 * @throws ReglaNegocioException ERR-TCA-01
	 */
	public static void validarAdministrador(Solicitante solicitante) {
		if (solicitante == null || !solicitante.tieneRol(Rol.ADMINISTRADOR_SISTEMA)) {
			throw new ReglaNegocioException("ERR-TCA-01");
		}
	}

	/**
	 * Restricción de diseño de HU15 (P4): las minúsculas se pasan a mayúsculas antes de revisar si
	 * el código ya existe. También recorta los espacios de los extremos (AG-06).
	 */
	public static String normalizarCodigo(String codigo) {
		return codigo == null ? null : codigo.strip().toUpperCase(Locale.ROOT);
	}

	/** Vuelve a armar un tipo ya guardado, sin repetir las validaciones del registro. */
	public static TipoCancha reconstruir(UUID id, String codigo, String nombre, int capacidadJugadores) {
		return new TipoCancha(id, codigo, nombre, capacidadJugadores);
	}

	/** Política 4: el mismo tipo con otro identificador. */
	public TipoCancha conNuevoId() {
		return new TipoCancha(UUID.randomUUID(), codigo, nombre, capacidadJugadores);
	}

	public UUID getId() {
		return id;
	}

	public String getCodigo() {
		return codigo;
	}

	public String getNombre() {
		return nombre;
	}

	public int getCapacidadJugadores() {
		return capacidadJugadores;
	}

}
