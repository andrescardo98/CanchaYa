import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';
import { MensajesService } from '../../core/mensajes.service';
import { sesionInterceptor } from '../../core/sesion.interceptor';
import { Perfil as DatosDelPerfil } from '../usuarios.service';

const ID = '5b1d6f0e-3c2a-4f7e-9a1b-2c3d4e5f6a7b';
const URL_PERFIL = `${environment.apiUrl}/usuarios/${ID}`;
const SIN_PERMISO = 'No tiene permiso para modificar el perfil de otro usuario.';

const PERFIL: DatosDelPerfil = {
  id: ID,
  nombre: 'Santiago Ramírez',
  correoElectronico: 'santiago.ramirez@correo.com',
  numeroCelular: '+573004567812',
  tipoDocumento: 'CC',
  numeroDocumento: '1036654321',
  rol: 'JUGADOR',
};

/** Un JWT como el que firma el backend, con el id del usuario en el sub. La firma no se revisa en la pantalla. */
function token(sub: string): string {
  const base64url = (texto: string) => btoa(texto).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${base64url('{"alg":"RS256"}')}.${base64url(JSON.stringify({ sub, rol: 'JUGADOR' }))}.firma`;
}

// El backend (UsuarioController, GET y PUT /api/usuarios/{id}) lo reemplaza HttpTestingController; las rutas
// son las reales de app.routes.ts, con el sesionGuard, y el interceptor agrega el token como en la aplicación.
describe('Perfil', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let material: HarnessLoader;
  let pagina: HTMLElement;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('canchaya.token', token(ID));
    localStorage.setItem('canchaya.rol', 'JUGADOR');
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([sesionInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mi-perfil');
    harness.detectChanges();
    pagina = harness.routeNativeElement!;
    material = TestbedHarnessEnvironment.loader(harness.fixture);
  });

  afterEach(() => {
    backend.verify();
    localStorage.clear();
  });

  /** Responde GET /api/usuarios/{id}, la carga del formulario. */
  async function cargar(perfil: DatosDelPerfil = PERFIL) {
    backend.expectOne((p) => p.method === 'GET' && p.url === URL_PERFIL).flush({ perfil });
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  async function fallarCarga(status: number, cuerpo: object | null) {
    backend
      .expectOne((p) => p.method === 'GET' && p.url === URL_PERFIL)
      .flush(cuerpo, { status, statusText: 'Error' });
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function campo(nombre: string): HTMLInputElement {
    return pagina.querySelector(`input[formcontrolname="${nombre}"]`)!;
  }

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

  /** El título y cada rótulo con su valor del recuadro de solo lectura, separados por un espacio. */
  function soloLectura(): string {
    return [...pagina.querySelectorAll('.solo-lectura h2, .solo-lectura dt, .solo-lectura dd')]
      .map((elemento) => elemento.textContent?.trim())
      .join(' ');
  }

  function aviso(): string | undefined {
    return pagina.querySelector('[role="alert"]')?.textContent?.trim();
  }

  describe('CA1: al abrir', () => {
    it('CA6: pide el perfil del usuario de la sesión, con su token', async () => {
      const peticion = backend.expectOne(URL_PERFIL);
      expect(peticion.request.method).toBe('GET');
      expect(peticion.request.headers.get('Authorization')).toBe(`Bearer ${token(ID)}`);
      peticion.flush({ perfil: PERFIL });
      await harness.fixture.whenStable();
    });

    it('CA1: llena el formulario con el perfil, con el celular separado en indicativo y número', async () => {
      await cargar();

      expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Mi perfil');
      expect(campo('nombre').value).toBe('Santiago Ramírez');
      expect(campo('correoElectronico').value).toBe('santiago.ramirez@correo.com');
      expect(campo('numeroCelular').value).toBe('3004567812');
      const indicativo = await material.getHarness(
        MatSelectHarness.with({ selector: '[formcontrolname="indicativo"]' }),
      );
      expect(await indicativo.getValueText()).toBe('+57');
      expect(ayuda('numeroCelular')).toBe(`Formato: ${mensajes.formatoEsperado('numeroCelular.CO')}`);
    });

    it('CA1, CA4: la nueva contraseña empieza vacía, en un campo oculto, con su ayuda', async () => {
      await cargar();

      expect(campo('nuevaContrasena').value).toBe('');
      expect(campo('nuevaContrasena').type).toBe('password');
      expect(ayuda('nuevaContrasena')).toBe(
        `Déjela vacía si no quiere cambiarla. ${mensajes.texto('ERR-USU-12')}`,
      );
    });

    it('CA1: el celular de otro país queda con su indicativo', async () => {
      await cargar({ ...PERFIL, numeroCelular: '+593991234567' });

      const indicativo = await material.getHarness(
        MatSelectHarness.with({ selector: '[formcontrolname="indicativo"]' }),
      );
      expect(await indicativo.getValueText()).toBe('+593');
      expect(campo('numeroCelular').value).toBe('991234567');
    });

    it('mientras llega el perfil no muestra el formulario', async () => {
      expect(pagina.querySelector('form')).toBeNull();
      await cargar();
      expect(pagina.querySelector('form')).not.toBeNull();
    });
  });

  describe('CA5: documento y rol', () => {
    it('CA5: se muestran solo para leer, en «No se pueden modificar»', async () => {
      await cargar({ ...PERFIL, rol: 'ADMINISTRADOR_CANCHA' });

      expect(soloLectura()).toContain('No se pueden modificar');
      expect(soloLectura()).toContain('Documento CC 1036654321');
      expect(soloLectura()).toContain('Rol Administrador de cancha');
      // P2: la fecha de registro no se muestra (AG-14)
      expect(soloLectura()).not.toContain('Registrado');
    });

    it('CA5: no son campos del formulario', async () => {
      await cargar();

      for (const nombre of ['tipoDocumento', 'numeroDocumento', 'rol']) {
        expect(pagina.querySelector(`[formcontrolname="${nombre}"]`), nombre).toBeNull();
      }
    });
  });

  describe('CA6 y AG-10: si no se puede cargar el perfil', () => {
    it('CA6: con 403 muestra el mensaje tal como llega y no muestra el formulario', async () => {
      await fallarCarga(403, { errores: [{ codigo: 'ERR-USU-09', mensaje: SIN_PERMISO }] });

      expect(aviso()).toBe(SIN_PERMISO);
      expect(pagina.querySelector('form')).toBeNull();
    });

    it('AG-10: sin RespuestaError muestra ERR-GEN-07', async () => {
      await fallarCarga(500, null);

      expect(aviso()).toBe(mensajes.texto('ERR-GEN-07'));
      expect(pagina.querySelector('form')).toBeNull();
    });
  });

  describe('CA7: al salir de un campo con error se muestra el mensaje junto a él', () => {
    beforeEach(async () => cargar());

    const casos: [string, string, (m: MensajesService) => string][] = [
      ['nombre', '', (m) => m.obligatorio('nombre')],
      ['nombre', '   ', (m) => m.obligatorio('nombre')],
      ['nombre', 'Santiago 3', (m) => m.formatoInvalido('nombre')],
      ['nombre', 'a'.repeat(101), (m) => m.longitud('nombre', 1, 100)],
      ['correoElectronico', '', (m) => m.obligatorio('correoElectronico')],
      ['correoElectronico', 'santiago.correo.com', (m) => m.formatoInvalido('correoElectronico')],
      ['correoElectronico', `${'a'.repeat(140)}@correo.com`, (m) => m.longitud('correoElectronico', 5, 150)],
      ['numeroCelular', '', (m) => m.obligatorio('numeroCelular')],
      [
        'numeroCelular',
        '300 456',
        (m) =>
          m.texto('ERR-GEN-02', m.nombreCampo('numeroCelular'), m.formatoEsperado('numeroCelularSinIndicativo')),
      ],
    ];

    for (const [nombre, valor, esperado] of casos) {
      it(`CA7: ${nombre} = «${valor.length > 20 ? valor.slice(0, 20) + '…' : valor}»`, () => {
        escribir(nombre, valor);
        expect(error(nombre)).toBe(esperado(mensajes));
      });
    }

    it('CA7: un dato correcto no muestra mensaje', () => {
      escribir('nombre', 'Santiago Ramírez Gómez');
      escribir('correoElectronico', 'otro@correo.com');
      escribir('numeroCelular', '3001112233');
      escribir('nuevaContrasena', 'Clave2026');

      for (const nombre of ['nombre', 'correoElectronico', 'numeroCelular', 'nuevaContrasena']) {
        expect(error(nombre), nombre).toBeUndefined();
      }
    });

    it('CA7: la nueva contraseña vacía no es un error (CA4)', () => {
      escribir('nuevaContrasena', '');
      expect(error('nuevaContrasena')).toBeUndefined();
    });
  });
});
