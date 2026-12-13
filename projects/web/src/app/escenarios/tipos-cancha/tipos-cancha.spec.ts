import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { MensajesService } from '../../core/mensajes.service';
import { TipoCancha } from '../canchas.service';
import { TiposCancha } from './tipos-cancha';

const URL_TIPOS = `${environment.apiUrl}/tipos-cancha`;
const URL_CODIGO_DISPONIBLE = `${URL_TIPOS}/codigo-disponible`;

const TIPOS: TipoCancha[] = [
  { id: 't11', codigo: 'F11', nombre: 'Fútbol 11', capacidadJugadores: 22 },
  { id: 't5', codigo: 'F5', nombre: 'Fútbol 5', capacidadJugadores: 10 },
  { id: 't7', codigo: 'F7', nombre: 'Fútbol 7', capacidadJugadores: 14 },
];

// El backend (TipoCanchaController) lo reemplaza HttpTestingController. La ruta se declara aquí sin el
// sesionGuard de /administracion: eso lo revisa app.routes.spec.ts.
describe('TiposCancha', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let mensajes: MensajesService;
  let pagina: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'administracion/tipos-cancha', component: TiposCancha }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    backend = TestBed.inject(HttpTestingController);
    mensajes = TestBed.inject(MensajesService);

    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/administracion/tipos-cancha');
    pagina = harness.routeNativeElement!;
  });

  afterEach(() => backend.verify());

  /** Responde la lista que pide la pantalla al abrir o después de registrar. */
  function responderLista(tipos: TipoCancha[] = TIPOS) {
    backend.expectOne((p) => p.method === 'GET' && p.url === URL_TIPOS).flush(tipos);
    harness.detectChanges();
  }

  function texto(selector: string): string | undefined {
    return pagina.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  /** Los datos de cada fila, sin la columna del botón «Editar» (HU16). */
  function filas(): string[][] {
    return [...pagina.querySelectorAll('tr[mat-row]')].map((fila) =>
      [...fila.querySelectorAll('td:not(.acciones)')].map((celda) => celda.textContent!.trim()),
    );
  }

  it('CA1: muestra el catálogo con código, nombre y capacidad, en el orden del backend y sin el id', () => {
    responderLista();

    expect(texto('.lista h2')).toBe('Catálogo');
    expect(filas()).toEqual([
      ['F11', 'Fútbol 11', '22 jugadores'],
      ['F5', 'Fútbol 5', '10 jugadores'],
      ['F7', 'Fútbol 7', '14 jugadores'],
    ]);
    // AG-14: el id no se muestra
    expect(pagina.textContent).not.toContain('t11');
  });

  it('AG-10: si la lista falla sin un error del backend muestra ERR-GEN-07 y deja el formulario', () => {
    backend.expectOne(URL_TIPOS).error(new ProgressEvent('error'));
    harness.detectChanges();

    expect(texto('.lista .aviso')).toBe(mensajes.texto('ERR-GEN-07'));
    expect(pagina.querySelector('form')).not.toBeNull();
  });

  it('muestra la ayuda de código y de capacidad, como el prototipo', () => {
    responderLista();
    const ayudas = [...pagina.querySelectorAll('mat-hint')].map((h) => h.textContent!.trim());

    expect(ayudas).toEqual(['De 2 a 5 caracteres: letras mayúsculas y dígitos.', 'Entre 2 y 22.']);
  });

  describe('formulario «Nuevo tipo de cancha»', () => {
    beforeEach(() => responderLista());

    function campo(nombre: string): HTMLInputElement {
      return pagina.querySelector(`input[formcontrolname="${nombre}"]`)!;
    }

    /** El mensaje de error del mat-form-field que contiene el campo. */
    function error(nombre: string): string | undefined {
      return campo(nombre).closest('mat-form-field')!.querySelector('mat-error')?.textContent?.trim();
    }

    /** Escribe y sale del campo (AG-02). */
    function escribir(nombre: string, valor: string) {
      const input = campo(nombre);
      input.value = valor;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      harness.detectChanges();
    }

    function registrar() {
      pagina.querySelector<HTMLButtonElement>('form button[type="submit"]')!.click();
      harness.detectChanges();
    }

    /** CA8: la consulta que hace la pantalla al salir de un código válido. */
    function consultaCodigo(codigo: string) {
      return backend.expectOne((p) => p.url === URL_CODIGO_DISPONIBLE && p.params.get('codigo') === codigo);
    }

    function sinConsultaCodigo() {
      backend.expectNone((p) => p.url === URL_CODIGO_DISPONIBLE);
    }

    it('CA2: con el formulario vacío no envía nada y muestra ERR-GEN-01 en los tres campos a la vez', () => {
      registrar();

      expect(error('codigo')).toBe(mensajes.obligatorio('codigo'));
      expect(error('nombre')).toBe(mensajes.obligatorio('nombre'));
      expect(error('capacidadJugadores')).toBe(mensajes.obligatorio('capacidadJugadores'));
      backend.expectNone((p) => p.method === 'POST');
    });

    it('CA6: con datos correctos al salir de cada campo no muestra ningún mensaje', () => {
      escribir('codigo', 'F8');
      consultaCodigo('F8').flush({ disponible: true });
      escribir('nombre', 'Fútbol 8');
      escribir('capacidadJugadores', '16');
      harness.detectChanges();

      expect(pagina.querySelector('mat-error')).toBeNull();
    });

    it('CA7: al salir del código muestra ERR-GEN-01, ERR-GEN-02 o ERR-GEN-03 y no consulta al backend', () => {
      escribir('codigo', '   ');
      expect(error('codigo')).toBe(mensajes.obligatorio('codigo'));

      escribir('codigo', 'F-8');
      expect(error('codigo')).toBe(mensajes.formatoInvalido('codigo'));

      escribir('codigo', 'F');
      expect(error('codigo')).toBe(mensajes.longitud('codigo', 2, 5));

      escribir('codigo', 'F12345');
      expect(error('codigo')).toBe(mensajes.longitud('codigo', 2, 5));
      sinConsultaCodigo();
    });

    it('CA7: al salir del nombre muestra ERR-GEN-01 si solo tiene espacios y ERR-GEN-03 si pasa de 50 caracteres', () => {
      escribir('nombre', '   ');
      expect(error('nombre')).toBe(mensajes.obligatorio('nombre'));

      escribir('nombre', 'F'.repeat(51));
      expect(error('nombre')).toBe(mensajes.longitud('nombre', 1, 50));
    });

    it('CA7 y CA5: al salir de la capacidad muestra ERR-GEN-01, ERR-GEN-02 o ERR-TCA-03 (P2)', () => {
      escribir('capacidadJugadores', '');
      expect(error('capacidadJugadores')).toBe(mensajes.obligatorio('capacidadJugadores'));

      for (const valor of ['diez', '10.5', '-4']) {
        escribir('capacidadJugadores', valor);
        expect(error('capacidadJugadores'), valor).toBe(mensajes.formatoInvalido('capacidadJugadores'));
      }

      for (const valor of ['1', '23']) {
        escribir('capacidadJugadores', valor);
        expect(error('capacidadJugadores'), valor).toBe(mensajes.texto('ERR-TCA-03'));
      }

      for (const valor of ['2', '22']) {
        escribir('capacidadJugadores', valor);
        expect(error('capacidadJugadores'), valor).toBeUndefined();
      }
    });

    it('P4: el código se ve en mayúsculas mientras se escribe', () => {
      escribir('codigo', 'f8');

      expect(campo('codigo').value).toBe('F8');
      consultaCodigo('F8').flush({ disponible: true });
    });

    it('CA8: al salir de un código que ya existe muestra ERR-TCA-02 junto al campo, tal como llega', () => {
      const repetido = 'Ya existe un tipo de cancha con el código F5.';
      escribir('codigo', 'F5');
      consultaCodigo('F5').flush({ disponible: false, codigo: 'ERR-TCA-02', mensaje: repetido });
      harness.detectChanges();

      expect(error('codigo')).toBe(repetido);

      // Al cambiar el código, el mensaje se quita
      escribir('codigo', 'F9');
      consultaCodigo('F9').flush({ disponible: true });
      harness.detectChanges();
      expect(error('codigo')).toBeUndefined();
    });

    it('CA8: si la consulta del código falla no muestra nada', () => {
      escribir('codigo', 'F8');
      consultaCodigo('F8').error(new ProgressEvent('error'));
      harness.detectChanges();

      expect(error('codigo')).toBeUndefined();
    });

    describe('HU16: «Editar»', () => {
      const modificado = 'El tipo de cancha se modificó correctamente.';

      function botonEditar(fila: number): HTMLButtonElement {
        return pagina.querySelectorAll<HTMLButtonElement>('tr[mat-row] td.acciones button')[fila];
      }

      /** Edita F5, la segunda fila. */
      function editarF5() {
        botonEditar(1).click();
        harness.detectChanges();
      }

      function envio() {
        return backend.expectOne((p) => p.method === 'PUT' && p.url === `${URL_TIPOS}/t5`);
      }

      function responderError(status: number, errores: { codigo: string; campo?: string; mensaje: string }[]) {
        envio().flush({ errores }, { status, statusText: 'Error' });
        harness.detectChanges();
      }

      function aviso(): string | undefined {
        return texto('.nuevo-tipo .aviso');
      }

      it('CA1: cada fila tiene «Editar»; al pulsarlo llena el formulario, cambia el título y el botón y resalta la fila', () => {
        expect(botonEditar(1).getAttribute('aria-label')).toBe('Editar Fútbol 5');

        editarF5();

        expect(texto('.nuevo-tipo h2')).toBe('Editar tipo de cancha');
        expect(campo('codigo').value).toBe('F5');
        expect(campo('nombre').value).toBe('Fútbol 5');
        expect(campo('capacidadJugadores').value).toBe('10');
        expect(texto('form button[type="submit"]')).toBe('Guardar cambios');
        expect(texto('form button.cancelar')).toBe('Cancelar');
        expect(pagina.querySelectorAll('tr.editando')).toHaveLength(1);
        expect(pagina.querySelector('tr.editando td')?.textContent?.trim()).toBe('F5');
        // Los datos de la fila son correctos: no se muestra ningún error
        expect(pagina.querySelector('mat-error')).toBeNull();
        // AG-14: el id no se muestra
        expect(pagina.textContent).not.toContain('t5');
      });

      it('CA1: al guardar envía PUT con el id, muestra EXI-TCA-02, deja los datos guardados y actualiza la lista', () => {
        editarF5();
        escribir('codigo', 'f6');
        escribir('nombre', ' Fútbol 6 ');
        escribir('capacidadJugadores', '12');
        registrar();

        const peticion = envio();
        // Los tres datos, sin espacios sobrantes (AG-06) y con la capacidad como número; el id va en la ruta
        expect(peticion.request.body).toEqual({ codigo: 'F6', nombre: 'Fútbol 6', capacidadJugadores: 12 });
        const guardado: TipoCancha = { id: 't5', codigo: 'F6', nombre: 'Fútbol 6', capacidadJugadores: 12 };
        peticion.flush({ codigo: 'EXI-TCA-02', mensaje: modificado, tipoCancha: guardado });
        harness.detectChanges();
        responderLista([TIPOS[0], guardado, TIPOS[2]]);

        expect(texto('.nuevo-tipo .exito')).toBe(modificado);
        expect(filas()[1]).toEqual(['F6', 'Fútbol 6', '12 jugadores']);
        // AG-04: el formulario sigue en edición con los datos guardados
        expect(texto('.nuevo-tipo h2')).toBe('Editar tipo de cancha');
        expect(campo('codigo').value).toBe('F6');
        expect(campo('nombre').value).toBe('Fútbol 6');
        expect(campo('capacidadJugadores').value).toBe('12');
      });

      it('P4: en edición no consulta si el código está libre al salir del campo', () => {
        editarF5();
        escribir('codigo', 'F7');

        sinConsultaCodigo();
        expect(error('codigo')).toBeUndefined();
      });

      it('«Cancelar» vuelve a «Nuevo tipo de cancha» con el formulario vacío y sin fila resaltada', () => {
        editarF5();
        pagina.querySelector<HTMLButtonElement>('form button.cancelar')!.click();
        harness.detectChanges();

        expect(texto('.nuevo-tipo h2')).toBe('Nuevo tipo de cancha');
        expect(campo('codigo').value).toBe('');
        expect(texto('form button[type="submit"]')).toBe('+ Registrar tipo');
        expect(pagina.querySelector('form button.cancelar')).toBeNull();
        expect(pagina.querySelector('tr.editando')).toBeNull();
        expect(pagina.querySelector('mat-error')).toBeNull();
      });

      it('CA2: con datos inválidos no envía nada y muestra el mensaje de cada campo', () => {
        editarF5();
        escribir('codigo', 'F-5');
        escribir('nombre', '   ');
        registrar();

        expect(error('codigo')).toBe(mensajes.formatoInvalido('codigo'));
        expect(error('nombre')).toBe(mensajes.obligatorio('nombre'));
        backend.expectNone((p) => p.method === 'PUT');
      });

      it('CA3: sin el rol muestra ERR-TCA-01 en el aviso, tal como llega', () => {
        const sinRol = 'Solo el administrador del sistema puede gestionar los tipos de cancha.';
        editarF5();
        registrar();
        responderError(403, [{ codigo: 'ERR-TCA-01', mensaje: sinRol }]);

        expect(aviso()).toBe(sinRol);
      });

      it('CA4: si el tipo ya no existe muestra ERR-TCA-05 en el aviso, tal como llega', () => {
        const noExiste = 'El tipo de cancha no existe.';
        editarF5();
        registrar();
        responderError(404, [{ codigo: 'ERR-TCA-05', mensaje: noExiste }]);

        expect(aviso()).toBe(noExiste);
      });

      it('CA5: el código de otro tipo muestra ERR-TCA-06 junto al código y conserva lo escrito (AG-04)', () => {
        const repetido = 'Ya existe otro tipo de cancha con el código F7.';
        editarF5();
        escribir('codigo', 'F7');
        registrar();
        responderError(422, [{ codigo: 'ERR-TCA-06', mensaje: repetido }]);

        expect(error('codigo')).toBe(repetido);
        expect(campo('codigo').value).toBe('F7');
        expect(aviso()).toBeUndefined();
      });

      it('CA6: con una capacidad de 23 muestra ERR-TCA-03 al salir del campo y no envía nada', () => {
        editarF5();
        escribir('capacidadJugadores', '23');
        expect(error('capacidadJugadores')).toBe(mensajes.texto('ERR-TCA-03'));

        registrar();
        backend.expectNone((p) => p.method === 'PUT');
      });

      it('CA6: ERR-TCA-03 del backend va junto a la capacidad', () => {
        const fueraDeRango = 'La capacidad de jugadores debe estar entre 2 y 22.';
        editarF5();
        registrar();
        responderError(422, [{ codigo: 'ERR-TCA-03', mensaje: fueraDeRango }]);

        expect(error('capacidadJugadores')).toBe(fueraDeRango);
      });
    });

    describe('al registrar', () => {
      const registrado = 'El tipo de cancha se registró correctamente.';

      function llenar() {
        escribir('codigo', 'f8');
        consultaCodigo('F8').flush({ disponible: true });
        escribir('nombre', ' Fútbol 8 ');
        escribir('capacidadJugadores', '16');
      }

      function envio() {
        return backend.expectOne((p) => p.method === 'POST' && p.url === URL_TIPOS);
      }

      function responderError(status: number, errores: { codigo: string; campo?: string; mensaje: string }[]) {
        envio().flush({ errores }, { status, statusText: 'Error' });
        harness.detectChanges();
      }

      function aviso(): string | undefined {
        return texto('.nuevo-tipo .aviso');
      }

      it('CA1: envía los datos, muestra EXI-TCA-01, limpia el formulario y actualiza la lista', () => {
        llenar();
        registrar();

        const peticion = envio();
        // Sin espacios sobrantes (AG-06), en mayúsculas (P4) y la capacidad como número; sin id
        expect(peticion.request.body).toEqual({ codigo: 'F8', nombre: 'Fútbol 8', capacidadJugadores: 16 });
        peticion.flush({ codigo: 'EXI-TCA-01', mensaje: registrado, id: 't8' }, { status: 201, statusText: 'Created' });
        harness.detectChanges();

        responderLista([...TIPOS, { id: 't8', codigo: 'F8', nombre: 'Fútbol 8', capacidadJugadores: 16 }]);

        expect(texto('.nuevo-tipo .exito')).toBe(registrado);
        expect(filas().at(-1)).toEqual(['F8', 'Fútbol 8', '16 jugadores']);
        // Limpio y sin mensajes de error: los campos quedan como si no se hubieran tocado
        expect(campo('codigo').value).toBe('');
        expect(campo('nombre').value).toBe('');
        expect(campo('capacidadJugadores').value).toBe('');
        expect(pagina.querySelector('.nuevo-tipo mat-error')).toBeNull();
      });

      it('no envía dos veces mientras espera la respuesta', () => {
        llenar();
        registrar();
        registrar();

        envio().flush({ codigo: 'EXI-TCA-01', mensaje: registrado, id: 't8' }, { status: 201, statusText: 'Created' });
        responderLista();
      });

      it('CA2: un 400 pone cada mensaje junto al campo que trae', () => {
        llenar();
        registrar();
        const obligatorio = mensajes.obligatorio('nombre');
        responderError(400, [{ codigo: 'ERR-GEN-01', campo: 'nombre', mensaje: obligatorio }]);

        expect(error('nombre')).toBe(obligatorio);
      });

      it('CA3: sin el rol muestra ERR-TCA-01 en el aviso, tal como llega', () => {
        const sinRol = 'Solo el administrador del sistema puede gestionar los tipos de cancha.';
        llenar();
        registrar();
        responderError(403, [{ codigo: 'ERR-TCA-01', mensaje: sinRol }]);

        expect(aviso()).toBe(sinRol);
      });

      it('CA4: un código repetido muestra ERR-TCA-02 junto al código y conserva lo escrito (AG-04)', () => {
        const repetido = 'Ya existe un tipo de cancha con el código F8.';
        llenar();
        registrar();
        responderError(422, [{ codigo: 'ERR-TCA-02', mensaje: repetido }]);

        expect(error('codigo')).toBe(repetido);
        expect(campo('codigo').value).toBe('F8');
        expect(aviso()).toBeUndefined();
      });

      it('CA5: ERR-TCA-03 del backend va junto a la capacidad', () => {
        const fueraDeRango = 'La capacidad de jugadores debe estar entre 2 y 22.';
        llenar();
        registrar();
        responderError(422, [{ codigo: 'ERR-TCA-03', mensaje: fueraDeRango }]);

        expect(error('capacidadJugadores')).toBe(fueraDeRango);
      });

      it('AG-10: si falla sin un error del backend muestra ERR-GEN-07 en el aviso', () => {
        llenar();
        registrar();
        envio().error(new ProgressEvent('error'));
        harness.detectChanges();

        expect(aviso()).toBe(mensajes.texto('ERR-GEN-07'));
      });
    });
  });
});
