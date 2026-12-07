import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { erroresDe, mensajeDeCampo, mensajeDeError, mostrarErroresDelBackend } from './errores-formulario';
import { MensajesService } from './mensajes.service';

function respuesta(status: number, errores: { codigo: string; campo?: string; mensaje: string }[] | null) {
  return new HttpErrorResponse({ status, error: errores ? { errores } : null });
}

describe('errores-formulario', () => {
  let mensajes: MensajesService;

  beforeEach(() => {
    mensajes = TestBed.inject(MensajesService);
  });

  describe('mensajeDeCampo', () => {
    it('sin errores no hay mensaje', () => {
      expect(mensajeDeCampo(mensajes, 'nombre', null)).toBe('');
    });

    it('el mensaje del backend va tal como llega y antes que los demás', () => {
      expect(mensajeDeCampo(mensajes, 'nombre', { servidor: 'texto del backend', required: true })).toBe(
        'texto del backend',
      );
    });

    it('ERR-GEN-01, 02 y 03, en ese orden', () => {
      expect(mensajeDeCampo(mensajes, 'nombre', { required: true, formato: true })).toBe(mensajes.obligatorio('nombre'));
      expect(mensajeDeCampo(mensajes, 'nombre', { obligatorio: true })).toBe(mensajes.obligatorio('nombre'));
      expect(mensajeDeCampo(mensajes, 'nombre', { formato: true, longitud: { minimo: 1, maximo: 100 } })).toBe(
        mensajes.formatoInvalido('nombre'),
      );
      expect(mensajeDeCampo(mensajes, 'nombre', { longitud: { minimo: 1, maximo: 100 } })).toBe(
        mensajes.longitud('nombre', 1, 100),
      );
    });

    it('ERR-GEN-02 puede usar otro formato esperado, como el celular sin indicativo', () => {
      expect(mensajeDeCampo(mensajes, 'numeroCelular', { formato: true }, 'numeroCelularSinIndicativo')).toBe(
        mensajes.texto(
          'ERR-GEN-02',
          mensajes.nombreCampo('numeroCelular'),
          mensajes.formatoEsperado('numeroCelularSinIndicativo'),
        ),
      );
    });

    it('un error que no conoce no tiene mensaje', () => {
      expect(mensajeDeCampo(mensajes, 'nombre', { otro: true })).toBe('');
    });
  });

  describe('erroresDe', () => {
    it('devuelve los errores de la RespuestaError, o undefined si no llegó una', () => {
      expect(erroresDe(respuesta(422, [{ codigo: 'ERR-USU-10', mensaje: 'm' }]))).toEqual([
        { codigo: 'ERR-USU-10', mensaje: 'm' },
      ]);
      expect(erroresDe(respuesta(500, null))).toBeUndefined();
      expect(erroresDe(new Error('otro'))).toBeUndefined();
    });
  });

  describe('mostrarErroresDelBackend', () => {
    function formulario() {
      return new FormGroup({ correoElectronico: new FormControl(''), nombre: new FormControl('') });
    }

    it('pone junto a su campo los que traen campo o están en la tabla, y devuelve los demás para el aviso', () => {
      const form = formulario();
      const aviso = mostrarErroresDelBackend(
        form,
        respuesta(422, [
          { codigo: 'ERR-GEN-02', campo: 'nombre', mensaje: 'del nombre' },
          { codigo: 'ERR-USU-10', mensaje: 'del correo' },
          { codigo: 'ERR-USU-11', mensaje: 'sin campo' },
        ]),
        { 'ERR-USU-10': 'correoElectronico' },
        mensajes,
      );

      expect(form.controls.nombre.errors).toEqual({ servidor: 'del nombre' });
      expect(form.controls.nombre.touched).toBe(true);
      expect(form.controls.correoElectronico.errors).toEqual({ servidor: 'del correo' });
      expect(aviso).toBe('sin campo');
    });

    it('si todos van junto a su campo, no hay aviso', () => {
      const aviso = mostrarErroresDelBackend(
        formulario(),
        respuesta(400, [{ codigo: 'ERR-GEN-01', campo: 'nombre', mensaje: 'm' }]),
        {},
        mensajes,
      );
      expect(aviso).toBeNull();
    });

    it('AG-10: sin RespuestaError el aviso es ERR-GEN-07', () => {
      expect(mostrarErroresDelBackend(formulario(), respuesta(0, null), {}, mensajes)).toBe(
        mensajes.texto('ERR-GEN-07'),
      );
    });
  });

  // Errores fuera del formulario: al abrir una pantalla o al recargar una lista (HU6, HU7)
  describe('mensajeDeError', () => {
    it('une los mensajes del backend tal como llegan', () => {
      const error = respuesta(403, [
        { codigo: 'ERR-HOR-02', mensaje: 'primero' },
        { codigo: 'ERR-X', mensaje: 'segundo' },
      ]);
      expect(mensajeDeError(error, mensajes)).toBe('primero segundo');
    });

    it('AG-10: sin RespuestaError es ERR-GEN-07', () => {
      expect(mensajeDeError(respuesta(0, null), mensajes)).toBe(mensajes.texto('ERR-GEN-07'));
      expect(mensajeDeError(new Error('otro'), mensajes)).toBe(mensajes.texto('ERR-GEN-07'));
    });
  });
});
