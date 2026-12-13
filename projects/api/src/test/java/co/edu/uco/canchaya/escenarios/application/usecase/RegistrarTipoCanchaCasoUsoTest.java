package co.edu.uco.canchaya.escenarios.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import co.edu.uco.canchaya.escenarios.application.port.in.RegistrarTipoCancha.DatosRegistroTipoCancha;
import co.edu.uco.canchaya.escenarios.application.port.out.RepositorioTiposCancha;
import co.edu.uco.canchaya.escenarios.domain.TipoCancha;
import co.edu.uco.canchaya.identidad.domain.Rol;
import co.edu.uco.canchaya.identidad.domain.Solicitante;
import co.edu.uco.canchaya.transversal.domain.ReglaNegocioException;

/** HU15: registrar un tipo de cancha (políticas 1 a 4). */
class RegistrarTipoCanchaCasoUsoTest {

	private static final Solicitante ADMINISTRADOR_SISTEMA = new Solicitante(UUID.randomUUID(),
			Rol.ADMINISTRADOR_SISTEMA);
	// PAR-TCA-01 con los valores del catálogo
	private static final int MINIMO = 2;
	private static final int MAXIMO = 22;

	private CanchasEnMemoria memoria;
	private RegistrarTipoCanchaCasoUso casoUso;

	@BeforeEach
	void preparar() {
		memoria = new CanchasEnMemoria();
		memoria.tipo("F5", "Fútbol 5", 10);
		casoUso = new RegistrarTipoCanchaCasoUso(memoria.repositorioTipos(), MINIMO, MAXIMO);
	}

	private static DatosRegistroTipoCancha datos(String codigo, int capacidad) {
		return new DatosRegistroTipoCancha(codigo, "Fútbol 8", capacidad);
	}

	private ReglaNegocioException esperarError(DatosRegistroTipoCancha datos, Solicitante solicitante,
			String codigo) {
		ReglaNegocioException error = (ReglaNegocioException) assertThatThrownBy(
				() -> casoUso.ejecutar(datos, solicitante))
				.isInstanceOf(ReglaNegocioException.class).actual();
		assertThat(error.getCodigoMensaje()).isEqualTo(codigo);
		// Ningún error guarda el tipo: solo queda el F5 de la preparación
		assertThat(memoria.tipos).extracting(TipoCancha::getCodigo).containsExactly("F5");
		return error;
	}

	@Test
	void ca1Registrar_guardaElTipo() {
		TipoCancha tipo = casoUso.ejecutar(datos("f8", 16), ADMINISTRADOR_SISTEMA);

		assertThat(tipo.getId()).isNotNull();
		assertThat(tipo.getCodigo()).isEqualTo("F8");
		assertThat(memoria.tipos).extracting(TipoCancha::getId).contains(tipo.getId());
	}

	@Test
	void ca3SinRol_noGuarda() {
		esperarError(datos("F8", 16), new Solicitante(UUID.randomUUID(), Rol.ADMINISTRADOR_CANCHA), "ERR-TCA-01");
	}

	// CA4, política 2. P4: «f5» es el mismo código que «F5»
	@ParameterizedTest
	@ValueSource(strings = { "F5", "f5", " f5 " })
	void ca4CodigoRepetido_ERR_TCA_02(String codigo) {
		ReglaNegocioException error = esperarError(datos(codigo, 16), ADMINISTRADOR_SISTEMA, "ERR-TCA-02");

		// {codigo} del mensaje, en mayúsculas
		assertThat(error.getParametros()).containsExactly("F5");
	}

	@Test
	void ca5CapacidadFueraDeRango_noGuarda() {
		esperarError(datos("F8", 23), ADMINISTRADOR_SISTEMA, "ERR-TCA-03");
	}

	// CA5: con otro PAR-TCA-01 cambia el resultado
	@Test
	void ca5RangoSaleDeLaConfiguracion() {
		RegistrarTipoCanchaCasoUso conOtroRango = new RegistrarTipoCanchaCasoUso(memoria.repositorioTipos(), 2, 14);

		assertThatThrownBy(() -> conOtroRango.ejecutar(datos("F8", 16), ADMINISTRADOR_SISTEMA))
				.isInstanceOf(ReglaNegocioException.class).hasMessage("ERR-TCA-03");
	}

	// Política 4: si el id ya existe se genera otro (ERR-TCA-04 solo va al log)
	@Test
	void politica4IdOcupado_reintentaConOtroId() {
		TipoConIdOcupado ocupado = new TipoConIdOcupado(memoria.repositorioTipos());
		RegistrarTipoCanchaCasoUso conColision = new RegistrarTipoCanchaCasoUso(ocupado, MINIMO, MAXIMO);

		TipoCancha tipo = conColision.ejecutar(datos("F8", 16), ADMINISTRADOR_SISTEMA);

		assertThat(ocupado.primerId).isNotNull();
		assertThat(tipo.getId()).isNotEqualTo(ocupado.primerId);
		assertThat(memoria.tipos).extracting(TipoCancha::getId).contains(tipo.getId())
				.doesNotContain(ocupado.primerId);
	}

	/** Dice que el primer identificador que le preguntan ya existe. */
	private static final class TipoConIdOcupado implements RepositorioTiposCancha {

		private final RepositorioTiposCancha real;
		private UUID primerId;

		TipoConIdOcupado(RepositorioTiposCancha real) {
			this.real = real;
		}

		@Override
		public boolean existePorId(UUID id) {
			if (primerId == null) {
				primerId = id;
				return true;
			}
			return real.existePorId(id);
		}

		@Override
		public List<TipoCancha> listar() {
			return real.listar();
		}

		@Override
		public boolean existeCodigo(String codigo) {
			return real.existeCodigo(codigo);
		}

		@Override
		public void guardar(TipoCancha tipo) {
			real.guardar(tipo);
		}

		@Override
		public Optional<TipoCancha> buscarPorId(UUID id) {
			return real.buscarPorId(id);
		}

		@Override
		public boolean existeCodigoEnOtroTipo(String codigo, UUID tipoCanchaId) {
			return real.existeCodigoEnOtroTipo(codigo, tipoCanchaId);
		}

		@Override
		public void actualizar(TipoCancha tipo) {
			real.actualizar(tipo);
		}

	}

}
