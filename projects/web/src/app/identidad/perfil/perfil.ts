import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MensajesService } from '../../core/mensajes.service';
import { RespuestaError } from '../../core/modelos';
import { formato, longitud, sinSoloEspacios, soloTocados } from '../../core/validadores';
import {
  CodigoPais,
  INDICATIVOS_CELULAR,
  INDICATIVO_POR_DEFECTO,
  paisDe,
  separarCelular,
  unirCelular,
} from '../indicativos-celular';
import { NOMBRE_ROL } from '../roles';
import { SesionService } from '../sesion.service';
import { Perfil as DatosDelPerfil, UsuariosService } from '../usuarios.service';

type Campo = 'nombre' | 'correoElectronico' | 'numeroCelular' | 'nuevaContrasena';

/**
 * Las reglas del dominio responden sin `campo` (ReglaNegocioException). Esta tabla solo dice junto a
 * qué campo se muestra cada mensaje; no decide nada. Los demás (ERR-USU-08, 09 y 11) van al aviso de
 * arriba del botón, para que ningún error se pierda (como P4 de HU1).
 */
const CAMPO_POR_CODIGO: Record<string, Campo> = {
  'ERR-USU-10': 'correoElectronico', // CA3
  'ERR-USU-12': 'nuevaContrasena', // CA8
  'ERR-USU-17': 'numeroCelular', // CA9
};

// Las mismas expresiones de SolicitudActualizarPerfil en el backend: aquí solo guían al usuario (AC-03.1)
const FORMATO_NOMBRE = /^[\p{L} ]+$/u;
const FORMATO_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// El indicativo va en su selector: el campo lleva solo los dígitos del número, como en el registro
const FORMATO_NUMERO_CELULAR = /^[0-9]+$/;

/**
 * Pantalla «Mi perfil» (HU3). Pide al backend el perfil del usuario de la sesión y lo muestra en un
 * formulario. Las validaciones solo guían al usuario antes de enviar y repiten las anotaciones de
 * SolicitudActualizarPerfil; la contraseña, el formato del celular por país y el correo repetido los
 * decide el backend (RT-01). El documento y el rol se muestran solo para leer (CA5).
 */
@Component({
  selector: 'app-perfil',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class Perfil {
  protected readonly mensajes = inject(MensajesService);
  private readonly usuarios = inject(UsuariosService);
  private readonly sesion = inject(SesionService);
  private readonly destruir = inject(DestroyRef);

  protected readonly soloTocados = soloTocados;
  protected readonly indicativos = INDICATIVOS_CELULAR;
  protected readonly nombreRol = NOMBRE_ROL;

  /** El perfil que respondió el backend. Mientras no llega, no se muestra el formulario. */
  protected readonly perfil = signal<DatosDelPerfil | null>(null);

  /** Error del backend que no va junto a un campo, o ERR-GEN-07 (AG-10). */
  protected readonly aviso = signal<string | null>(null);

  /** CA1: EXI-USU-02 tal como lo responde el backend. */
  protected readonly exito = signal<string | null>(null);

  protected readonly enviando = signal(false);

  protected readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_NOMBRE), longitud(1, 100)],
    }),
    correoElectronico: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_CORREO), longitud(5, 150)],
    }),
    indicativo: new FormControl<CodigoPais>(INDICATIVO_POR_DEFECTO, { nonNullable: true }),
    // CA9: la cantidad de dígitos y el primer dígito del país los decide el backend (ERR-USU-17)
    numeroCelular: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_NUMERO_CELULAR)],
    }),
    // CA4: opcional. CA8: la longitud y la composición las decide el backend (ERR-USU-12)
    nuevaContrasena: new FormControl('', { nonNullable: true }),
  });

  /** País elegido, para la bandera del selector y la ayuda del formato (CA9). */
  protected readonly indicativo = toSignal(this.formulario.controls.indicativo.valueChanges, {
    initialValue: INDICATIVO_POR_DEFECTO,
  });

  constructor() {
    this.cargar();
  }

  /** CA1: pide el perfil del usuario de la sesión (P1) y llena el formulario. */
  private cargar(): void {
    const id = this.sesion.idUsuario();
    if (!id) {
      // El guard deja pasar con un token guardado, pero si no se puede leer no hay a quién pedirle el perfil
      this.aviso.set(this.mensajes.texto('ERR-GEN-07'));
      return;
    }
    this.usuarios
      .consultarPerfil(id)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (perfil) => this.llenar(perfil),
        // CA6: ERR-USU-08 o 09 tal como llegan; sin RespuestaError, ERR-GEN-07 (AG-10). El 401 lo atiende el interceptor
        error: (error: unknown) => this.aviso.set(this.mensajeDe(error)),
      });
  }

  /** Pone en el formulario lo que respondió el backend, con la nueva contraseña vacía (CA4). */
  private llenar(perfil: DatosDelPerfil): void {
    const { indicativo, numero } = separarCelular(perfil.numeroCelular);
    this.formulario.reset({
      nombre: perfil.nombre,
      correoElectronico: perfil.correoElectronico,
      indicativo,
      numeroCelular: numero,
      nuevaContrasena: '',
    });
    this.perfil.set(perfil);
  }

  /** CA1: guarda los cambios y muestra el formulario con lo que quedó guardado. */
  protected guardar(): void {
    this.aviso.set(null);
    this.exito.set(null);
    // CA2: con datos inválidos no se envía nada y se muestran todos los mensajes (AG-03)
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    const { indicativo, numeroCelular, ...datos } = this.formulario.getRawValue();
    this.usuarios
      // P4: sin documento ni rol. CA4: el servicio no envía la contraseña vacía
      .actualizarPerfil(this.perfil()!.id, { ...datos, numeroCelular: unirCelular(indicativo, numeroCelular) })
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: ({ mensaje, perfil }) => {
          // CA1: los datos que respondió el backend, no lo escrito; la nueva contraseña vuelve a quedar vacía
          this.llenar(perfil);
          this.exito.set(mensaje);
          this.enviando.set(false);
        },
        error: (error: unknown) => {
          // CA3, AG-04: se conserva lo escrito, menos la nueva contraseña
          this.formulario.controls.nuevaContrasena.reset();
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
    if (errores['servidor']) {
      return errores['servidor'] as string;
    }
    if (errores['required'] || errores['obligatorio']) {
      return this.mensajes.obligatorio(campo);
    }
    if (errores['formato']) {
      // Como en el registro: el campo del celular lleva solo el número, sin el indicativo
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

  /** Cada mensaje junto a su campo (el `campo` del 400 o CAMPO_POR_CODIGO); los demás, en el aviso. */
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

  /** El mensaje de la RespuestaError tal como llega, o ERR-GEN-07 si no hay (AG-10). */
  private mensajeDe(error: unknown): string {
    const errores = error instanceof HttpErrorResponse ? (error.error as RespuestaError | null)?.errores : undefined;
    return errores?.length ? errores.map((e) => e.mensaje).join(' ') : this.mensajes.texto('ERR-GEN-07');
  }

  /** El país elegido en el selector, con su indicativo y su bandera. */
  protected pais(codigo: CodigoPais) {
    return paisDe(codigo);
  }

  /** CA9: «Formato: …» del país elegido, tomado del catálogo. */
  protected ayudaCelular(codigo: CodigoPais): string {
    return `Formato: ${this.mensajes.formatoEsperado(`numeroCelular.${codigo}`)}`;
  }
}
