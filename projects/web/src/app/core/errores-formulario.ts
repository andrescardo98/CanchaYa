import { HttpErrorResponse } from '@angular/common/http';
import { FormGroup, ValidationErrors } from '@angular/forms';
import { MensajesService } from './mensajes.service';
import { RespuestaError } from './modelos';

// Mensajes de error de los formularios, compartidos por las pantallas (HU1, HU3). No deciden nada:
// arman el texto de ERR-GEN-01 a 03 como el backend y ponen cada error del backend donde se ve.

/**
 * El mensaje del primer error del campo, en el orden del backend (01, 02, 03). Un error del backend
 * (`servidor`) va primero y tal como llega. `formatoEsperado` es la clave del formato de ERR-GEN-02,
 * si no es el mismo campo (por ejemplo, el número de celular sin el indicativo).
 */
export function mensajeDeCampo(
  mensajes: MensajesService,
  campo: string,
  errores: ValidationErrors | null,
  formatoEsperado = campo,
): string {
  if (!errores) {
    return '';
  }
  if (errores['servidor']) {
    return errores['servidor'] as string;
  }
  if (errores['required'] || errores['obligatorio']) {
    return mensajes.obligatorio(campo);
  }
  if (errores['formato']) {
    return mensajes.texto('ERR-GEN-02', mensajes.nombreCampo(campo), mensajes.formatoEsperado(formatoEsperado));
  }
  if (errores['longitud']) {
    const { minimo, maximo } = errores['longitud'] as { minimo: number; maximo: number };
    return mensajes.longitud(campo, minimo, maximo);
  }
  return '';
}

/** Los errores de la RespuestaError, o undefined si no llegó una (sin conexión o falla inesperada). */
export function erroresDe(error: unknown): RespuestaError['errores'] | undefined {
  return error instanceof HttpErrorResponse ? (error.error as RespuestaError | null)?.errores : undefined;
}

/**
 * Errores fuera del formulario (al abrir una pantalla o al recargar una lista): los mensajes del
 * backend tal como llegan; si no hay `RespuestaError`, ERR-GEN-07 (AG-10).
 */
export function mensajeDeError(error: unknown, mensajes: MensajesService): string {
  const errores = erroresDe(error);
  return errores?.length ? errores.map((e) => e.mensaje).join(' ') : mensajes.texto('ERR-GEN-07');
}

/**
 * Pone cada error del backend junto a su campo: el `campo` del 400 o, para las reglas del dominio que
 * responden sin `campo`, el de la tabla `campoPorCodigo` de la pantalla. Devuelve el texto del aviso
 * con los que no tienen dónde ir (para que ningún error se pierda), ERR-GEN-07 si no llegó una
 * RespuestaError (AG-10), o null si todos quedaron junto a su campo.
 */
export function mostrarErroresDelBackend(
  formulario: FormGroup,
  error: unknown,
  campoPorCodigo: Record<string, string>,
  mensajes: MensajesService,
): string | null {
  const errores = erroresDe(error);
  if (!errores?.length) {
    return mensajes.texto('ERR-GEN-07');
  }

  const generales: string[] = [];
  for (const { codigo, campo, mensaje } of errores) {
    const nombre = campo ?? campoPorCodigo[codigo];
    const control = nombre ? formulario.get(nombre) : null;
    if (control) {
      control.setErrors({ servidor: mensaje });
      control.markAsTouched();
    } else {
      generales.push(mensaje);
    }
  }
  return generales.length ? generales.join(' ') : null;
}
