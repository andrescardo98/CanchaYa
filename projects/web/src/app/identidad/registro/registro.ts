import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { MensajesService } from '../../core/mensajes.service';
import { RespuestaError } from '../../core/modelos';
import { formato, longitud, sinSoloEspacios, soloTocados } from '../../core/validadores';
import { CodigoPais, INDICATIVOS_CELULAR, INDICATIVO_POR_DEFECTO } from '../indicativos-celular';
import { TIPOS_DOCUMENTO, TipoDocumento } from '../tipos-documento';
import { RUTA_INICIO_SESION } from '../sesion.service';
import { RolRegistro, UsuariosService } from '../usuarios.service';

type Campo =
  | 'rol'
  | 'nombre'
  | 'correoElectronico'
  | 'contrasena'
  | 'tipoDocumento'
  | 'numeroDocumento'
  | 'numeroCelular'
  | 'autorizacionAcudiente';

const POR_CODIGO = new Map(INDICATIVOS_CELULAR.map((i) => [i.codigo, i]));

/**
 * P4: las reglas del dominio responden sin `campo` (ReglaNegocioException). Esta tabla solo dice junto
 * a qué campo se muestra cada mensaje; no decide nada. Un código que no está aquí va al aviso de arriba
 * del botón, para que ningún error se pierda.
 */
const CAMPO_POR_CODIGO: Record<string, Campo> = {
  'ERR-USU-01': 'correoElectronico', // CA3
  'ERR-USU-02': 'numeroDocumento', // CA4
  'ERR-USU-03': 'rol', // CA5, P9
  'ERR-USU-12': 'contrasena', // CA9
  'ERR-USU-13': 'numeroDocumento', // CA10
  'ERR-USU-14': 'tipoDocumento', // CA12
  'ERR-USU-15': 'autorizacionAcudiente', // CA13
  'ERR-USU-17': 'numeroCelular', // CA14 (HU1-formato-celular)
};

// Las mismas expresiones de SolicitudRegistro en el backend: aquí solo guían al usuario (AC-03.1)
const FORMATO_NOMBRE = /^[\p{L} ]+$/u;
const FORMATO_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// El indicativo va en su selector: el campo lleva solo los dígitos del número (P2 y P3 de HU1-formato-celular)
const FORMATO_NUMERO_CELULAR = /^[0-9]+$/;

/**
 * Pantalla «Crear cuenta» (HU1). Las validaciones solo guían al usuario antes de enviar y repiten las
 * anotaciones de SolicitudRegistro; las reglas del dominio (contraseña, formato del documento según
 * el tipo, TI y acudiente) las decide el backend (RT-01, P2, P3 y P6 de la especificación).
 */
@Component({
  selector: 'app-registro',
  imports: [
    ReactiveFormsModule,
    RouterLink,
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
  private readonly router = inject(Router);

  protected readonly soloTocados = soloTocados;
  protected readonly tiposDocumento = TIPOS_DOCUMENTO;
  protected readonly indicativos = INDICATIVOS_CELULAR;
  protected readonly rutaInicioSesion = RUTA_INICIO_SESION;

  /** Error del backend que no va junto a un campo (P4) o ERR-GEN-07 (AG-10). */
  protected readonly aviso = signal<string | null>(null);

  protected readonly enviando = signal(false);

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
    // CA14: el país del indicativo, Colombia de entrada (PAR-USU-13). Se envía unido al número
    indicativo: new FormControl<CodigoPais>(INDICATIVO_POR_DEFECTO, { nonNullable: true }),
    // P2 de HU1-formato-celular: la cantidad de dígitos y el primer dígito del país los decide el backend (ERR-USU-17)
    numeroCelular: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_NUMERO_CELULAR)],
    }),
    // P6: no se valida aquí; si falta con TI, el backend responde ERR-USU-15
    autorizacionAcudiente: new FormControl(false, { nonNullable: true }),
  });

  /** Tipo elegido, para la ayuda del formato (P1) y la casilla del acudiente (P6). */
  protected readonly tipoDocumento = toSignal(this.formulario.controls.tipoDocumento.valueChanges, {
    initialValue: null,
  });

  /** País elegido, para la bandera del selector y la ayuda del formato (CA14). */
  protected readonly indicativo = toSignal(this.formulario.controls.indicativo.valueChanges, {
    initialValue: INDICATIVO_POR_DEFECTO,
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

  protected crearCuenta(): void {
    this.aviso.set(null);
    // CA2: con datos inválidos no se envía nada y se muestran todos los mensajes (AG-03)
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    const { indicativo, numeroCelular, ...datos } = this.formulario.getRawValue();
    this.usuarios
      .registrar({
        ...datos,
        // CA14: el backend recibe el indicativo y el número juntos, como +573001234567
        numeroCelular: `+${POR_CODIGO.get(indicativo)!.indicativo}${numeroCelular.trim()}`,
        // Con el formulario válido, los dos ya tienen valor (Validators.required)
        rol: datos.rol as RolRegistro,
        tipoDocumento: datos.tipoDocumento as TipoDocumento,
      })
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        // CA1, CA11: a iniciar sesión con EXI-USU-01. Al salir de la pantalla el formulario se descarta
        next: (mensaje) => void this.router.navigateByUrl(RUTA_INICIO_SESION, { state: { aviso: mensaje } }),
        error: (error: unknown) => {
          // CA3, CA4, AG-04: se conserva lo escrito, menos la contraseña
          this.formulario.controls.contrasena.reset();
          this.mostrarError(error);
          this.enviando.set(false);
        },
      });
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
      // P3 de HU1-formato-celular: el campo del celular lleva solo el número, sin el indicativo
      return campo === 'numeroCelular'
        ? this.mensajes.texto(
            'ERR-GEN-02',
            this.mensajes.nombreCampo('numeroCelular'),
            this.mensajes.formatoEsperado('numeroCelularSinIndicativo'),
          )
        : this.mensajes.formatoInvalido(campo);
    }
    if (errores['longitud']) {
      const { minimo, maximo } = errores['longitud'] as { minimo: number; maximo: number };
      return this.mensajes.longitud(campo, minimo, maximo);
    }
    return '';
  }

  /** Cada mensaje junto a su campo (el `campo` del 400 o la tabla de P4); los demás, en el aviso. */
  private mostrarError(error: unknown): void {
    const errores = error instanceof HttpErrorResponse ? (error.error as RespuestaError | null)?.errores : undefined;
    if (!errores?.length) {
      this.aviso.set(this.mensajes.texto('ERR-GEN-07'));
      return;
    }

    const generales: string[] = [];
    for (const { codigo, campo, mensaje } of errores) {
      const nombre = campo ?? CAMPO_POR_CODIGO[codigo];
      const control = nombre ? this.formulario.get(nombre) : null;
      if (control) {
        control.setErrors({ servidor: mensaje });
        control.markAsTouched();
      } else {
        generales.push(mensaje);
      }
    }
    this.aviso.set(generales.length ? generales.join(' ') : null);
  }

  /** El país elegido en el selector, con su indicativo y su bandera. */
  protected pais(codigo: CodigoPais) {
    return POR_CODIGO.get(codigo)!;
  }

  /** CA14: «Formato: …» del país elegido, tomado del catálogo. */
  protected ayudaCelular(codigo: CodigoPais): string {
    return `Formato: ${this.mensajes.formatoEsperado(`numeroCelular.${codigo}`)}`;
  }

  /** P1: «Formato: …» del tipo elegido, tomado del catálogo. */
  protected ayudaDocumento(tipo: TipoDocumento): string {
    return `Formato: ${this.mensajes.formatoEsperado(`numeroDocumento.${tipo}`)}`;
  }
}
