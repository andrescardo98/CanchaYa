import { ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { MensajesService } from '../../core/mensajes.service';
import { formato, longitud, sinSoloEspacios, soloTocados } from '../../core/validadores';
import { TIPOS_DOCUMENTO, TipoDocumento } from '../tipos-documento';
import { RolRegistro, UsuariosService } from '../usuarios.service';

type Campo = 'rol' | 'nombre' | 'correoElectronico' | 'contrasena' | 'tipoDocumento' | 'numeroDocumento' | 'numeroCelular';

// Las mismas expresiones de SolicitudRegistro en el backend: aquí solo guían al usuario (AC-03.1)
const FORMATO_NOMBRE = /^[\p{L} ]+$/u;
const FORMATO_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const FORMATO_CELULAR = /^\+?[0-9]+$/;

/**
 * Pantalla «Crear cuenta» (HU1). Las validaciones solo guían al usuario antes de enviar y repiten las
 * anotaciones de SolicitudRegistro; las reglas del dominio (contraseña, formato del documento según
 * el tipo, TI y acudiente) las decide el backend (RT-01, P2, P3 y P6 de la especificación).
 */
@Component({
  selector: 'app-registro',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatRadioModule,
    MatCheckboxModule,
    MatButtonModule,
  ],
  templateUrl: './registro.html',
  styleUrl: './registro.scss',
})
export class Registro {
  protected readonly mensajes = inject(MensajesService);
  private readonly usuarios = inject(UsuariosService);
  private readonly destruir = inject(DestroyRef);
  private readonly cambios = inject(ChangeDetectorRef);

  protected readonly soloTocados = soloTocados;
  protected readonly tiposDocumento = TIPOS_DOCUMENTO;

  protected readonly formulario = new FormGroup({
    // P9: Jugador marcado al abrir, como en el prototipo. CA5: solo los dos roles que se pueden elegir
    rol: new FormControl<RolRegistro | null>('JUGADOR', { validators: [Validators.required] }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_NOMBRE), longitud(1, 100)],
    }),
    correoElectronico: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_CORREO), longitud(5, 150)],
    }),
    // P2: solo obligatoria; la longitud mínima (PAR-USU-01) y la composición las decide el backend
    contrasena: new FormControl('', { nonNullable: true, validators: [Validators.required, sinSoloEspacios] }),
    tipoDocumento: new FormControl<TipoDocumento | null>(null, { validators: [Validators.required] }),
    // P3: el formato según el tipo lo decide el backend (ERR-USU-13)
    numeroDocumento: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, longitud(5, 20)],
    }),
    numeroCelular: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_CELULAR), longitud(0, 15)],
    }),
    // P6: no se valida aquí; si falta con TI, el backend responde ERR-USU-15
    autorizacionAcudiente: new FormControl(false, { nonNullable: true }),
  });

  /** Tipo elegido, para la ayuda del formato (P1) y la casilla del acudiente (P6). */
  protected readonly tipoDocumento = toSignal(this.formulario.controls.tipoDocumento.valueChanges, {
    initialValue: null,
  });

  constructor() {
    // P6: si se cambia el tipo, la declaración se desmarca (la casilla solo se ve con TI)
    this.formulario.controls.tipoDocumento.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.formulario.controls.autorizacionAcudiente.setValue(false));
  }

  /**
   * CA8: al salir del correo, si no tiene errores, pregunta al backend si ya está registrado y, si lo
   * está, muestra ERR-USU-01 junto al campo tal como llega. Al cambiar el correo, Angular vuelve a
   * validar y el mensaje se quita. Si la consulta falla no se muestra nada: al registrarse, el backend
   * revisa el correo otra vez (CA3).
   */
  protected verificarCorreo(): void {
    const control = this.formulario.controls.correoElectronico;
    if (control.invalid) {
      return;
    }
    const correo = control.value;
    this.usuarios
      .correoDisponible(correo)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (mensaje) => {
          // Si el usuario ya escribió otro correo, la respuesta es de uno que ya no está en el campo
          if (mensaje && control.value === correo) {
            control.setErrors({ servidor: mensaje });
            // Sin zone.js, la pantalla se actualiza cuando se le avisa que algo cambió
            this.cambios.markForCheck();
          }
        },
        error: () => undefined,
      });
  }

  /** El envío al backend y sus respuestas son de T5; por ahora solo muestra todos los errores (AG-03). */
  protected crearCuenta(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
    }
  }

  /** CA7: el mensaje del primer error del campo, en el orden del backend (01, 02, 03). */
  protected mensajeError(campo: Campo): string {
    const errores = this.formulario.controls[campo].errors;
    if (!errores) {
      return '';
    }
    // El mensaje del backend, tal como llega (CA8)
    if (errores['servidor']) {
      return errores['servidor'] as string;
    }
    if (errores['required'] || errores['obligatorio']) {
      return this.mensajes.obligatorio(campo);
    }
    if (errores['formato']) {
      return this.mensajes.formatoInvalido(campo);
    }
    if (errores['longitud']) {
      const { minimo, maximo } = errores['longitud'] as { minimo: number; maximo: number };
      return this.mensajes.longitud(campo, minimo, maximo);
    }
    return '';
  }

  /** P1: «Formato: …» del tipo elegido, tomado del catálogo. */
  protected ayudaDocumento(tipo: TipoDocumento): string {
    return `Formato: ${this.mensajes.formatoEsperado(`numeroDocumento.${tipo}`)}`;
  }
}
