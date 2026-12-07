import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MensajesService } from '../../core/mensajes.service';
import { RespuestaError } from '../../core/modelos';
import { formato, longitud, sinSoloEspacios, soloTocados } from '../../core/validadores';
import { Cancha, CanchasService, TipoCancha } from '../canchas.service';
import { EncabezadoEscenario, EscenariosService } from '../escenarios.service';

type Campo = 'nombre' | 'tipoCanchaId' | 'precioHora';

/**
 * Como @Digits(integer = 8, fraction = 2) de SolicitudRegistroCancha: hasta 8 cifras enteras y 2
 * decimales con punto. Admite el signo menos porque @Digits también lo admite: un precio negativo
 * no es un problema de formato sino de la política 5 (ERR-CAN-05, P5).
 */
const FORMATO_PRECIO = /^-?\d{1,8}(\.\d{1,2})?$/;

/**
 * CA7 (P5): repite la política 5 del dominio (Cancha.registrar), que es fija, para avisar al salir del
 * campo. Solo guía (AC-03.1): el backend la revisa otra vez. Se revisa después del formato.
 */
function precioMayorQueCero(control: AbstractControl<string>): ValidationErrors | null {
  const valor = control.value?.trim() ?? '';
  return FORMATO_PRECIO.test(valor) && Number(valor) <= 0 ? { precioNoPositivo: true } : null;
}

/** Estados que se pintan en verde; los demás, en gris. */
const ESTADOS_ACTIVOS = new Set(['DISPONIBLE', 'ACTIVO']);

/**
 * Pantalla «Canchas» de un escenario (HU6), prototipo «07 Canchas del escenario». Al abrir trae a la
 * vez el escenario (encabezado, P2), sus canchas (CA1) y el catálogo de tipos (CA10). Si el backend
 * responde un error (ERR-ESC-06, ERR-ESC-07, ERR-CAN-01, ERR-CAN-02), lo muestra tal como llega y no
 * muestra la lista ni el formulario: quién puede ver las canchas lo decide el backend (RT-01).
 */
@Component({
  selector: 'app-canchas-escenario',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CurrencyPipe,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  templateUrl: './canchas-escenario.html',
  styleUrl: './canchas-escenario.scss',
})
export class CanchasEscenario {
  protected readonly mensajes = inject(MensajesService);
  private readonly canchasService = inject(CanchasService);
  private readonly escenariosService = inject(EscenariosService);
  private readonly destruir = inject(DestroyRef);
  private readonly cambios = inject(ChangeDetectorRef);

  /** El mismo id de GET y POST /api/escenarios/{escenarioId}/canchas (P1). */
  private readonly escenarioId = inject(ActivatedRoute).snapshot.paramMap.get('escenarioId')!;

  protected readonly columnas = ['nombre', 'tipo', 'precioHora', 'estado'];

  protected readonly escenario = signal<EncabezadoEscenario | null>(null);
  protected readonly canchas = signal<Cancha[]>([]);
  protected readonly tipos = signal<TipoCancha[]>([]);

  /** Error al abrir la pantalla: el mensaje del backend tal como llega, o ERR-GEN-07 (AG-10). */
  protected readonly errorCarga = signal<string | null>(null);

  protected readonly soloTocados = soloTocados;

  /** Formulario «Nueva cancha». Sin id ni estado: los pone el servidor (restricción de la HU). */
  protected readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, longitud(1, 50)],
    }),
    // CA10: se elige de la lista del catálogo
    tipoCanchaId: new FormControl<string | null>(null, { validators: [Validators.required] }),
    // Texto y no número: así se revisa el formato tal como se escribió (ERR-GEN-02)
    precioHora: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_PRECIO), precioMayorQueCero],
    }),
  });

  /** La lista trae el id del tipo; su nombre sale del catálogo (CA10). */
  private readonly nombresTipo = computed(() => new Map(this.tipos().map((tipo) => [tipo.id, tipo.nombre])));

  constructor() {
    forkJoin({
      escenario: this.escenariosService.consultar(this.escenarioId),
      canchas: this.canchasService.listar(this.escenarioId),
      tipos: this.canchasService.tiposCancha(),
    })
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: ({ escenario, canchas, tipos }) => {
          this.tipos.set(tipos);
          this.canchas.set(canchas);
          this.escenario.set(escenario);
        },
        error: (error: unknown) => this.errorCarga.set(this.mensajeDelError(error)),
      });
  }

  /**
   * CA8: al salir del nombre, si pasó ERR-GEN-01 y 03, pregunta al backend si ya existe en el escenario
   * y, si existe, muestra ERR-CAN-03 junto al campo tal como llega. Al cambiar el nombre, Angular vuelve
   * a validar y el mensaje se quita. Si la consulta falla no se muestra nada: al registrar, el backend
   * revisa el nombre otra vez (CA5).
   */
  protected verificarNombre(): void {
    const control = this.formulario.controls.nombre;
    if (control.invalid) {
      return;
    }
    const nombre = control.value;
    this.canchasService
      .nombreDisponible(this.escenarioId, nombre)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (mensaje) => {
          // Si el usuario ya escribió otro nombre, la respuesta es de uno que ya no está en el campo
          if (mensaje && control.value === nombre) {
            control.setErrors({ servidor: mensaje });
            // Sin zone.js, la pantalla se actualiza cuando se le avisa que algo cambió
            this.cambios.markForCheck();
          }
        },
        error: () => undefined,
      });
  }

  protected registrar(): void {
    // CA2: con datos inválidos no se envía nada y se muestran todos los mensajes (AG-03)
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
  }

  /** CA9: el mensaje del primer error del campo, en el orden del backend (01, 02, 03 y la política 5). */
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
    if (errores['precioNoPositivo']) {
      return this.mensajes.texto('ERR-CAN-05');
    }
    return '';
  }

  protected nombreTipo(tipoCanchaId: string): string {
    return this.nombresTipo().get(tipoCanchaId) ?? '';
  }

  protected estadoActivo(estado: string): boolean {
    return ESTADOS_ACTIVOS.has(estado);
  }

  /** Los mensajes del backend tal como llegan; si no hay `RespuestaError`, ERR-GEN-07 (AG-10). */
  private mensajeDelError(error: unknown): string {
    const errores = error instanceof HttpErrorResponse ? (error.error as RespuestaError | null)?.errores : undefined;
    return errores?.length ? errores.map((e) => e.mensaje).join(' ') : this.mensajes.texto('ERR-GEN-07');
  }
}
