package co.edu.uco.canchaya.identidad.domain;

import java.util.Arrays;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Indicativos admitidos para el celular y el formato del número que va después del indicativo
 * (política 17 de Usuario, PAR-USU-13). Van fijos en el código porque el catálogo los marca como
 * no configurables. El primer dígito descarta los números fijos. Ningún indicativo es el comienzo
 * de otro, así que cada número corresponde a lo sumo a un país.
 */
public enum IndicativoCelular {

	CO("Colombia", "57", "3[0-9]{9}", "10 dígitos que empiezan por 3"),

	VE("Venezuela", "58", "4[0-9]{9}", "10 dígitos que empiezan por 4"),

	EC("Ecuador", "593", "9[0-9]{8}", "9 dígitos que empiezan por 9"),

	PE("Perú", "51", "9[0-9]{8}", "9 dígitos que empiezan por 9"),

	PA("Panamá", "507", "6[0-9]{7}", "8 dígitos que empiezan por 6"),

	MX("México", "52", "[0-9]{10}", "10 dígitos"),

	US("Estados Unidos", "1", "[0-9]{10}", "10 dígitos"),

	ES("España", "34", "[67][0-9]{8}", "9 dígitos que empiezan por 6 o 7"),

	AR("Argentina", "54", "9[0-9]{10}", "9 seguido de 10 dígitos");

	private final String pais;
	private final String indicativo;
	private final Pattern patronNumero;
	private final String formatoEsperado;

	IndicativoCelular(String pais, String indicativo, String patronNumero, String formatoEsperado) {
		this.pais = pais;
		this.indicativo = indicativo;
		this.patronNumero = Pattern.compile(patronNumero);
		this.formatoEsperado = formatoEsperado;
	}

	/** El país cuyo «+indicativo» es el comienzo del número, o vacío si no hay ninguno. */
	public static Optional<IndicativoCelular> de(String numeroCelular) {
		if (numeroCelular == null) {
			return Optional.empty();
		}
		return Arrays.stream(values())
				.filter(i -> numeroCelular.startsWith("+" + i.indicativo))
				.findFirst();
	}

	/** Texto con los indicativos de la lista: «+57, +58, … o +54». */
	public static String indicativosAdmitidos() {
		String todos = Arrays.stream(values()).map(i -> "+" + i.indicativo).collect(Collectors.joining(", "));
		int ultimaComa = todos.lastIndexOf(", ");
		return todos.substring(0, ultimaComa) + " o " + todos.substring(ultimaComa + 2);
	}

	/** Si lo que sigue a «+indicativo» cumple el formato del país. */
	public boolean validarNumero(String numeroCelular) {
		String prefijo = "+" + indicativo;
		return numeroCelular != null && numeroCelular.startsWith(prefijo)
				&& patronNumero.matcher(numeroCelular.substring(prefijo.length())).matches();
	}

	/** Texto para el parámetro {pais} de ERR-USU-17. */
	public String getPais() {
		return pais;
	}

	/** Solo los dígitos, sin el «+». */
	public String getIndicativo() {
		return indicativo;
	}

	/** Texto para el parámetro {formatoEsperado} de ERR-USU-17. */
	public String getFormatoEsperado() {
		return formatoEsperado;
	}

}
