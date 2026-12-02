import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { ErrorStateMatcher } from '@angular/material/core';

// Validaciones de los formularios. Solo guían al usuario antes de enviar (AC-03.1): repiten las
// anotaciones de los records Solicitud* del backend, que es el que decide. Como el backend recorta
// los espacios de los extremos antes de validar (AG-06), aquí también se valida el valor recortado.

function recortado(control: AbstractControl<string | null>): string {
  return control.value?.trim() ?? '';
}

/** ERR-GEN-01 para un campo con solo espacios (AG-06), como @NotBlank. El vacío lo marca Validators.required. */
export function sinSoloEspacios(control: AbstractControl<string | null>): ValidationErrors | null {
  return control.value && recortado(control) === '' ? { obligatorio: true } : null;
}

/** ERR-GEN-02, como @Pattern. Un campo vacío no se revisa: eso es ERR-GEN-01. */
export function formato(patron: RegExp): ValidatorFn {
  return (control) => {
    const valor = recortado(control);
    return valor === '' || patron.test(valor) ? null : { formato: true };
  };
}

/** ERR-GEN-03, como @Size. Un campo vacío no se revisa: eso es ERR-GEN-01. */
export function longitud(minimo: number, maximo: number): ValidatorFn {
  return (control) => {
    const largo = recortado(control).length;
    return largo === 0 || (largo >= minimo && largo <= maximo) ? null : { longitud: { minimo, maximo } };
  };
}

/**
 * Muestra el error de un campo solo cuando el usuario ya salió de él o intentó enviar (AG-02, AG-03).
 * Así, la contraseña que se borra después de un error no aparece marcada como obligatoria (AG-04).
 */
export const soloTocados: ErrorStateMatcher = {
  isErrorState: (control) => !!control && control.invalid && control.touched,
};
