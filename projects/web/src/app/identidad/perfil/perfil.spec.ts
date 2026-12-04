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

  /** Cada rótulo con su valor de los datos de solo lectura, separados por un espacio. */
  function soloLectura(): string {
    return [...pagina.querySelectorAll('.solo-lectura dt, .solo-lectura dd')]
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
    it('CA5: se muestran solo para leer, como texto', async () => {
      await cargar({ ...PERFIL, rol: 'ADMINISTRADOR_CANCHA' });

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

  describe('Guardar cambios', () => {
    const ACTUALIZADO = 'Su perfil se actualizó correctamente.';

    beforeEach(async () => cargar());

    function guardar() {
      pagina.querySelector('form')!.dispatchEvent(new Event('submit'));
      harness.detectChanges();
    }

    function peticionGuardar() {
      return backend.expectOne((p) => p.method === 'PUT' && p.url === URL_PERFIL);
    }

    async function responder(cuerpo: object) {
      peticionGuardar().flush(cuerpo);
      await harness.fixture.whenStable();
      harness.detectChanges();
    }

    async function responderError(status: number, errores: { codigo: string; campo?: string; mensaje: string }[]) {
      peticionGuardar().flush({ errores }, { status, statusText: 'Error' });
      await harness.fixture.whenStable();
      harness.detectChanges();
    }

    function exito(): string | undefined {
      // <output> tiene el rol status sin escribirlo (S6819 de Sonar)
      return pagina.querySelector('output.exito')?.textContent?.trim();
    }

    function boton(): HTMLButtonElement {
      return pagina.querySelector('button[type="submit"]')!;
    }

    it('CA1: envía los datos del formulario y muestra EXI-USU-02 con los datos que respondió el backend', async () => {
      escribir('nombre', 'Santiago Ramírez Gómez');
      guardar();

      const peticion = peticionGuardar();
      expect(peticion.request.body).toEqual({
        nombre: 'Santiago Ramírez Gómez',
        correoElectronico: 'santiago.ramirez@correo.com',
        numeroCelular: '+573004567812',
      });
      // El backend responde lo que quedó guardado (por ejemplo, el correo en minúscula): eso es lo que se muestra
      peticion.flush({
        codigo: 'EXI-USU-02',
        mensaje: ACTUALIZADO,
        perfil: { ...PERFIL, nombre: 'Santiago Ramírez Gómez', correoElectronico: 'guardado@correo.com' },
      });
      await harness.fixture.whenStable();
      harness.detectChanges();

      expect(exito()).toBe(ACTUALIZADO);
      expect(campo('nombre').value).toBe('Santiago Ramírez Gómez');
      expect(campo('correoElectronico').value).toBe('guardado@correo.com');
      expect(aviso()).toBeUndefined();
    });

    it('CA1: mientras espera la respuesta el botón queda deshabilitado, y el mensaje de éxito se quita al volver a guardar', async () => {
      guardar();
      expect(boton().disabled).toBe(true);
      await responder({ codigo: 'EXI-USU-02', mensaje: ACTUALIZADO, perfil: PERFIL });
      expect(boton().disabled).toBe(false);

      guardar();
      expect(exito()).toBeUndefined();
      await responder({ codigo: 'EXI-USU-02', mensaje: ACTUALIZADO, perfil: PERFIL });
    });

    it('CA2: con errores no envía nada y muestra todos los mensajes (AG-03)', () => {
      escribir('nombre', '');
      campo('numeroCelular').value = '';
      campo('numeroCelular').dispatchEvent(new Event('input'));
      guardar();

      backend.expectNone((p) => p.method === 'PUT');
      expect(error('nombre')).toBe(mensajes.obligatorio('nombre'));
      expect(error('numeroCelular')).toBe(mensajes.obligatorio('numeroCelular'));
    });

    it('CA2: muestra junto a su campo los errores del backend', async () => {
      guardar();
      await responderError(400, [
        { codigo: 'ERR-GEN-02', campo: 'nombre', mensaje: 'texto del backend para el nombre' },
        { codigo: 'ERR-GEN-03', campo: 'numeroCelular', mensaje: 'texto del backend para el celular' },
      ]);

      expect(error('nombre')).toBe('texto del backend para el nombre');
      expect(error('numeroCelular')).toBe('texto del backend para el celular');
    });

    it('CA3: ERR-USU-10 va junto al correo, se conservan los datos y se borra la nueva contraseña (AG-04)', async () => {
      const otroCorreo = 'Ya existe otra cuenta registrada con este correo electrónico.';
      escribir('correoElectronico', 'carolina@correo.com');
      escribir('nuevaContrasena', 'Clave2026');
      guardar();
      await responderError(422, [{ codigo: 'ERR-USU-10', mensaje: otroCorreo }]);

      expect(error('correoElectronico')).toBe(otroCorreo);
      expect(campo('correoElectronico').value).toBe('carolina@correo.com');
      expect(campo('nuevaContrasena').value).toBe('');
      expect(exito()).toBeUndefined();
    });

    it('CA4: con la nueva contraseña vacía no envía nuevaContrasena; con algo escrito la envía tal cual', async () => {
      guardar();
      expect(peticionGuardar().request.body).not.toHaveProperty('nuevaContrasena');
      await harness.fixture.whenStable();

      escribir('nuevaContrasena', ' Clave2026 ');
      guardar();
      const peticion = peticionGuardar();
      expect(peticion.request.body).toMatchObject({ nuevaContrasena: ' Clave2026 ' });
      peticion.flush({ codigo: 'EXI-USU-02', mensaje: ACTUALIZADO, perfil: PERFIL });
      await harness.fixture.whenStable();
      harness.detectChanges();

      // Después de guardar, la nueva contraseña vuelve a quedar vacía
      expect(campo('nuevaContrasena').value).toBe('');
    });

    it('CA5: no envía el documento ni el rol, y ERR-USU-11 se muestra en el aviso', async () => {
      const noModificables = 'El tipo de documento, el número de documento y el rol no se pueden modificar.';
      guardar();
      const peticion = peticionGuardar();
      for (const nombre of ['tipoDocumento', 'numeroDocumento', 'rol']) {
        expect(peticion.request.body).not.toHaveProperty(nombre);
      }
      peticion.flush({ errores: [{ codigo: 'ERR-USU-11', mensaje: noModificables }] }, { status: 422, statusText: 'Error' });
      await harness.fixture.whenStable();
      harness.detectChanges();

      expect(aviso()).toBe(noModificables);
    });

    it('CA6: un 403 al guardar muestra ERR-USU-09 en el aviso', async () => {
      guardar();
      await responderError(403, [{ codigo: 'ERR-USU-09', mensaje: SIN_PERMISO }]);

      expect(aviso()).toBe(SIN_PERMISO);
    });

    it('CA8: ERR-USU-12 va junto a la nueva contraseña', async () => {
      escribir('nuevaContrasena', 'corta');
      guardar();
      await responderError(422, [{ codigo: 'ERR-USU-12', mensaje: mensajes.texto('ERR-USU-12') }]);

      expect(error('nuevaContrasena')).toBe(mensajes.texto('ERR-USU-12'));
      expect(campo('nuevaContrasena').value).toBe('');
    });

    it('CA9: el selector ofrece los indicativos admitidos y se envía el indicativo elegido con el número', async () => {
      const indicativo = await material.getHarness(
        MatSelectHarness.with({ selector: '[formcontrolname="indicativo"]' }),
      );
      await indicativo.open();
      const opciones = await indicativo.getOptions();
      expect(opciones).toHaveLength(9);
      await indicativo.clickOptions({ text: /Ecuador/ });
      escribir('numeroCelular', '991234567');
      guardar();

      const peticion = peticionGuardar();
      expect(peticion.request.body).toMatchObject({ numeroCelular: '+593991234567' });
      peticion.flush({ codigo: 'EXI-USU-02', mensaje: ACTUALIZADO, perfil: PERFIL });
      await harness.fixture.whenStable();
    });

    it('CA9: ERR-USU-17 va junto al número de celular', async () => {
      const formatoCelular = 'El número de celular no es válido para Colombia: 10 dígitos que empiezan por 3.';
      escribir('numeroCelular', '300123');
      guardar();
      await responderError(422, [{ codigo: 'ERR-USU-17', mensaje: formatoCelular }]);

      expect(error('numeroCelular')).toBe(formatoCelular);
    });

    it('AG-10: sin RespuestaError muestra ERR-GEN-07 y se conservan los datos', async () => {
      escribir('nombre', 'Santiago Ramírez Gómez');
      guardar();
      peticionGuardar().flush(null, { status: 0, statusText: 'Unknown Error' });
      await harness.fixture.whenStable();
      harness.detectChanges();

      expect(aviso()).toBe(mensajes.texto('ERR-GEN-07'));
      expect(campo('nombre').value).toBe('Santiago Ramírez Gómez');
      expect(boton().disabled).toBe(false);
    });
  });
});

describe('Perfil con un token que no se puede leer', () => {
  it('AG-10: no pide el perfil y muestra ERR-GEN-07', async () => {
    localStorage.clear();
    localStorage.setItem('canchaya.token', 'no-es-un-jwt');
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    const backend = TestBed.inject(HttpTestingController);

    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mi-perfil');
    harness.detectChanges();

    backend.expectNone(() => true);
    expect(harness.routeNativeElement!.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      TestBed.inject(MensajesService).texto('ERR-GEN-07'),
    );
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
    localStorage.clear();
  });
});
