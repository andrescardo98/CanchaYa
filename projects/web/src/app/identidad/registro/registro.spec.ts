import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatCheckboxHarness } from '@angular/material/checkbox/testing';
import { MatRadioGroupHarness } from '@angular/material/radio/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { MensajesService } from '../../core/mensajes.service';

// El backend (UsuarioController) lo reemplaza HttpTestingController; las rutas son las reales de app.routes.ts.
// Las piezas de Material (selector, casilla, opciones de rol) se manejan con sus harnesses de prueba.
describe('Registro', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let material: HarnessLoader;
  let pagina: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/registro');
    harness.detectChanges();
    pagina = harness.routeNativeElement!;
    material = TestbedHarnessEnvironment.loader(harness.fixture);
  });

  afterEach(() => backend.verify());

  function campo(nombre: string): HTMLInputElement {
    return pagina.querySelector(`input[formcontrolname="${nombre}"]`)!;
  }

  /** El mat-form-field que contiene el campo, para leer su mensaje de error o su ayuda. */
  function caja(nombre: string): HTMLElement {
    return pagina.querySelector(`[formcontrolname="${nombre}"]`)!.closest('mat-form-field')!;
  }

  function error(nombre: string): string | undefined {
    return caja(nombre).querySelector('mat-error')?.textContent?.trim();
  }

  function ayuda(nombre: string): string | undefined {
    return caja(nombre).querySelector('mat-hint')?.textContent?.trim();
  }

  /** Escribe y sale del campo (AG-02). */
  function escribir(nombre: string, valor: string) {
    const input = campo(nombre);
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    harness.detectChanges();
  }

  async function elegirTipo(nombre: string) {
    const selector = await material.getHarness(MatSelectHarness);
    await selector.open();
    await selector.clickOptions({ text: nombre });
    harness.detectChanges();
  }

  async function casillaAcudiente(): Promise<MatCheckboxHarness | null> {
    return material.getHarnessOrNull(MatCheckboxHarness);
  }

  it('el título de la pantalla es «Crear cuenta», como en el prototipo', () => {
    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Crear cuenta');
  });

  describe('CA5: rol', () => {
    it('CA5: solo ofrece Jugador y Administrador de cancha', async () => {
      const opciones = await (await material.getHarness(MatRadioGroupHarness)).getRadioButtons();
      const valores = await Promise.all(opciones.map((opcion) => opcion.getValue()));
      expect(valores).toEqual(['JUGADOR', 'ADMINISTRADOR_CANCHA']);
    });

    it('P9: Jugador queda marcado al abrir la pantalla', async () => {
      const grupo = await material.getHarness(MatRadioGroupHarness);
      expect(await grupo.getCheckedValue()).toBe('JUGADOR');
    });
  });

  describe('CA6: un dato correcto no muestra mensaje al salir del campo', () => {
    const correctos: [string, string][] = [
      ['nombre', 'Santiago Ramírez'],
      ['correoElectronico', 'santiago@correo.com'],
      ['contrasena', 'Clave123'],
      ['numeroDocumento', '1036123456'],
      ['numeroCelular', '+573001234567'],
    ];

    for (const [nombre, valor] of correctos) {
      it(`CA6: ${nombre}`, () => {
        escribir(nombre, valor);
        expect(error(nombre)).toBeUndefined();
      });
    }

    it('CA6: un correo con espacios en los extremos es correcto (AG-06)', () => {
      escribir('correoElectronico', '  santiago@correo.com ');
      expect(error('correoElectronico')).toBeUndefined();
    });
  });

  describe('CA7: un dato incorrecto muestra su mensaje junto al campo al salir de él', () => {
    it('CA7: un campo vacío o solo con espacios muestra ERR-GEN-01', () => {
      for (const nombre of ['nombre', 'correoElectronico', 'contrasena', 'numeroDocumento', 'numeroCelular']) {
        escribir(nombre, '   ');
        expect(error(nombre), nombre).toBe(mensajes.obligatorio(nombre));
      }
    });

    it('CA7: sin tipo de documento muestra ERR-GEN-01 al salir del selector', async () => {
      const selector = await material.getHarness(MatSelectHarness);
      await selector.blur();
      harness.detectChanges();
      expect(error('tipoDocumento')).toBe(mensajes.obligatorio('tipoDocumento'));
    });

    it('CA7: un nombre con números muestra ERR-GEN-02', () => {
      escribir('nombre', 'Santiago 3');
      expect(error('nombre')).toBe(mensajes.formatoInvalido('nombre'));
    });

    it('CA7: un nombre de más de 100 caracteres muestra ERR-GEN-03', () => {
      escribir('nombre', 'a'.repeat(101));
      expect(error('nombre')).toBe(mensajes.longitud('nombre', 1, 100));
    });

    it('CA7: un correo sin formato muestra ERR-GEN-02', () => {
      escribir('correoElectronico', 'santiago.correo.com');
      expect(error('correoElectronico')).toBe(mensajes.formatoInvalido('correoElectronico'));
    });

    it('CA7: un correo de más de 150 caracteres muestra ERR-GEN-03', () => {
      escribir('correoElectronico', `${'a'.repeat(140)}@correo.com`);
      expect(error('correoElectronico')).toBe(mensajes.longitud('correoElectronico', 5, 150));
    });

    it('CA7: un número de documento de menos de 5 caracteres muestra ERR-GEN-03 (el formato del tipo lo decide el backend, P3)', () => {
      escribir('numeroDocumento', '1234');
      expect(error('numeroDocumento')).toBe(mensajes.longitud('numeroDocumento', 5, 20));
    });

    it('CA7: un celular con espacios muestra ERR-GEN-02 (P5)', () => {
      escribir('numeroCelular', '+57 300 123 4567');
      expect(error('numeroCelular')).toBe(mensajes.formatoInvalido('numeroCelular'));
    });

    it('CA7: un celular de más de 15 caracteres muestra ERR-GEN-03 sin mínimo', () => {
      escribir('numeroCelular', '+57300123456789012');
      expect(error('numeroCelular')).toBe(mensajes.longitud('numeroCelular', 0, 15));
    });

    it('CA7: un campo que no se ha tocado no muestra mensaje (AG-02)', () => {
      expect(pagina.querySelectorAll('mat-error').length).toBe(0);
    });
  });

  describe('ayudas de los campos', () => {
    it('AG-13: la contraseña va en un campo oculto y sin botón para verla (P7)', () => {
      expect(campo('contrasena').type).toBe('password');
      expect(caja('contrasena').querySelector('button')).toBeNull();
    });

    it('P2: la ayuda de la contraseña es el texto de ERR-USU-12 del catálogo', () => {
      expect(ayuda('contrasena')).toBe(mensajes.texto('ERR-USU-12'));
    });

    it('P5: el celular muestra +57 como texto de muestra, no como valor, y la ayuda del catálogo', () => {
      expect(campo('numeroCelular').placeholder).toBe('+57');
      expect(campo('numeroCelular').value).toBe('');
      expect(ayuda('numeroCelular')).toBe(mensajes.formatoEsperado('numeroCelular'));
    });

    it('P1: el número de documento muestra el formato del tipo elegido', async () => {
      expect(ayuda('numeroDocumento')).toBeUndefined();

      await elegirTipo('Cédula de ciudadanía (CC)');
      expect(ayuda('numeroDocumento')).toBe(`Formato: ${mensajes.formatoEsperado('numeroDocumento.CC')}`);

      await elegirTipo('NIT');
      expect(ayuda('numeroDocumento')).toBe(`Formato: ${mensajes.formatoEsperado('numeroDocumento.NIT')}`);
    });
  });

  describe('CA13: declaración del acudiente (P6)', () => {
    it('CA13: la casilla solo aparece cuando el tipo es TI', async () => {
      expect(await casillaAcudiente()).toBeNull();

      await elegirTipo('Tarjeta de identidad (TI)');
      expect(await casillaAcudiente()).not.toBeNull();
    });

    it('CA13: aparece con TI también para el administrador de cancha: ERR-USU-14 lo decide el backend', async () => {
      const grupo = await material.getHarness(MatRadioGroupHarness);
      await grupo.checkRadioButton({ label: /Administrador de cancha/ });
      await elegirTipo('Tarjeta de identidad (TI)');
      expect(await casillaAcudiente()).not.toBeNull();
    });

    it('CA13: si se cambia el tipo, la casilla se oculta y se desmarca', async () => {
      await elegirTipo('Tarjeta de identidad (TI)');
      await (await casillaAcudiente())!.check();

      await elegirTipo('Cédula de ciudadanía (CC)');
      expect(await casillaAcudiente()).toBeNull();

      await elegirTipo('Tarjeta de identidad (TI)');
      expect(await (await casillaAcudiente())!.isChecked()).toBe(false);
    });
  });
});
