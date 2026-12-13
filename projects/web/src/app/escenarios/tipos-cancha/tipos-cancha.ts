import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { mensajeDeCampo, mensajeDeError, mostrarErroresDelBackend } from '../../core/errores-formulario';
import { MensajesService } from '../../core/mensajes.service';
import { formato, longitud, sinSoloEspacios, soloTocados } from '../../core/validadores';
import { TipoCancha } from '../canchas.service';
import { DatosRegistroTipoCancha, TiposCanchaService } from '../tipos-cancha.service';

type Campo = 'codigo' | 'nombre' | 'capacidadJugadores';

/** Como @Pattern de SolicitudRegistroTipoCancha: solo letras y dígitos. Las minúsculas las pasa a mayúsculas el dominio (P4). */
const FORMATO_CODIGO = /^[A-Za-z0-9]+$/;

/** La capacidad es un número entero: un texto no llega al backend como número (ERR-GEN-02). */
const FORMATO_CAPACIDAD = /^\d+$/;

/**
 * Copia de PAR-TCA-01 (P3), solo para guiar al usuario al salir del campo (AC-03.1): el backend lee el
 * parámetro de su configuración y revisa la política 3 otra vez. Si cambia el parámetro, se actualiza
 * aquí, como formato.fotos copia PAR-ESC-01 a 03.
 */
const CAPACIDAD_MINIMA = 2;
const CAPACIDAD_MAXIMA = 22;

/** CA5 y CA7 (P2): ERR-TCA-03 si la capacidad es un entero fuera del rango. Se revisa después del formato. */
function capacidadEnRango(control: AbstractControl<string>): ValidationErrors | null {
  const valor = control.value?.trim() ?? '';
  if (!FORMATO_CAPACIDAD.test(valor)) {
    return null;
  }
  const capacidad = Number(valor);
  return capacidad < CAPACIDAD_MINIMA || capacidad > CAPACIDAD_MAXIMA ? { capacidadFueraDeRango: true } : null;
}

/**
 * Las reglas del dominio responden sin `campo` (ReglaNegocioException). Esta tabla solo dice junto a qué
 * campo se muestra cada mensaje; no decide nada (como en HU6). ERR-TCA-01 y ERR-TCA-05 no están: van al aviso.
 */
const CAMPO_POR_CODIGO: Record<string, Campo> = {
  'ERR-TCA-02': 'codigo', // CA4
  'ERR-TCA-03': 'capacidadJugadores', // CA5 de HU15 y CA6 de HU16
  'ERR-TCA-06': 'codigo', // CA5 de HU16
};

/**
 * Pantalla «Tipos de cancha» (HU15 y HU16), prototipo «10 Tipos de cancha». Muestra el catálogo y un
 * formulario que registra un tipo nuevo o, con «Editar», modifica el de la fila (P1 de HU16). La protección
 * de la lista, INF-TCA-01 y la columna «Canchas» son de HU14; «Eliminar», de HU17. Quién puede registrar o
 * modificar lo decide el backend (ERR-TCA-01, RT-01).
 */
@Component({
  selector: 'app-tipos-cancha',
  imports: [
    ReactiveFormsModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  templateUrl: './tipos-cancha.html',
  styleUrl: './tipos-cancha.scss',
})
export class TiposCancha {
  protected readonly mensajes = inject(MensajesService);
  private readonly tiposService = inject(TiposCanchaService);
  private readonly destruir = inject(DestroyRef);
  private readonly cambios = inject(ChangeDetectorRef);
  private readonly injector = inject(Injector);

  protected readonly columnas = ['codigo', 'nombre', 'capacidadJugadores', 'acciones'];
  protected readonly capacidadMinima = CAPACIDAD_MINIMA;
  protected readonly capacidadMaxima = CAPACIDAD_MAXIMA;

  protected readonly tipos = signal<TipoCancha[]>([]);

  /** Error al traer la lista: el mensaje del backend tal como llega, o ERR-GEN-07 (AG-10). */
  protected readonly errorLista = signal<string | null>(null);

  protected readonly soloTocados = soloTocados;

  /** HU16 (P1): el tipo que se está modificando, o null si el formulario registra uno nuevo. */
  protected readonly editando = signal<TipoCancha | null>(null);

  private readonly tarjetaFormulario = viewChild.required<ElementRef<HTMLFormElement>>('tarjetaFormulario');
  private readonly campoCodigo = viewChild.required<ElementRef<HTMLInputElement>>('campoCodigo');

  /** EXI-TCA-01 o EXI-TCA-02 tal como llega (CA1, P8 de HU15). */
  protected readonly exito = signal<string | null>(null);

  /** Error que no va junto a un campo (ERR-TCA-01, ERR-TCA-05) o ERR-GEN-07 (AG-10). */
  protected readonly aviso = signal<string | null>(null);

  /** Mientras espera la respuesta no se vuelve a enviar. */
  protected readonly enviando = signal(false);

  /** Formulario «Nuevo tipo de cancha». Sin id: lo pone el servidor (AG-14). */
  protected readonly formulario = new FormGroup({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_CODIGO), longitud(2, 5)],
    }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, longitud(1, 50)],
    }),
    // Texto y no número: así se revisa el formato tal como se escribió (ERR-GEN-02)
    capacidadJugadores: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, formato(FORMATO_CAPACIDAD), capacidadEnRango],
    }),
  });

  constructor() {
    this.cargarTipos();
  }

  /** P4: el código se ve en mayúsculas mientras se escribe. Solo presentación: el backend lo convierte otra vez. */
  protected codigoEnMayusculas(): void {
    const control = this.formulario.controls.codigo;
    const mayusculas = control.value.toUpperCase();
    if (mayusculas !== control.value) {
      control.setValue(mayusculas);
    }
  }

  /**
   * CA8: al salir del código, si pasó ERR-GEN-01 a 03, pregunta al backend si ya existe y, si existe,
   * muestra ERR-TCA-02 junto al campo tal como llega. Al cambiar el código, Angular vuelve a validar y el
   * mensaje se quita. Si la consulta falla no se muestra nada: al registrar, el backend revisa otra vez (CA4).
   */
  protected verificarCodigo(): void {
    const control = this.formulario.controls.codigo;
    // P4 de HU16: al editar no se consulta (diría que el código propio está ocupado); ERR-TCA-06 llega al guardar
    if (control.invalid || this.editando()) {
      return;
    }
    const codigo = control.value;
    this.tiposService
      .codigoDisponible(codigo)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (mensaje) => {
          // Si el usuario ya escribió otro código, la respuesta es de uno que ya no está en el campo
          if (mensaje && control.value === codigo) {
            control.setErrors({ servidor: mensaje });
            // Sin zone.js, la pantalla se actualiza cuando se le avisa que algo cambió
            this.cambios.markForCheck();
          }
        },
        error: () => undefined,
      });
  }

  /**
   * HU16, CA1 (P1): lleva el tipo de la fila al formulario. La lista ya trae todos sus datos, así que no
   * hace falta otra consulta. En el celular el formulario está debajo de la lista: se lleva la vista hasta él.
   */
  protected editar(tipo: TipoCancha): void {
    this.editando.set(tipo);
    this.exito.set(null);
    this.aviso.set(null);
    this.llenarCon(tipo);
    afterNextRender(
      () => {
        this.tarjetaFormulario().nativeElement.scrollIntoView?.({ behavior: 'smooth' });
        this.campoCodigo().nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  /** HU16 (P1): vuelve a «Nuevo tipo de cancha» con el formulario vacío. */
  protected cancelarEdicion(): void {
    this.editando.set(null);
    this.exito.set(null);
    this.aviso.set(null);
    this.formulario.reset();
  }

  /** El botón del formulario: registra (HU15) o guarda los cambios del tipo que se edita (HU16). */
  protected enviar(): void {
    if (this.enviando()) {
      return;
    }
    this.exito.set(null);
    this.aviso.set(null);
    // CA2: con datos inválidos no se envía nada y se muestran todos los mensajes (AG-03)
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    const { codigo, nombre, capacidadJugadores } = this.formulario.getRawValue();
    // Ya pasó el formato de entero: el número es exacto
    const datos = { codigo, nombre, capacidadJugadores: Number(capacidadJugadores.trim()) };
    const tipo = this.editando();
    if (tipo) {
      this.modificar(tipo.id, datos);
    } else {
      this.registrar(datos);
    }
  }

  private registrar(datos: DatosRegistroTipoCancha): void {
    this.tiposService
      .registrar(datos)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (mensaje) => {
          // CA1: mensaje de éxito, formulario limpio (sin marcar como tocado) y lista actualizada
          this.exito.set(mensaje);
          this.formulario.reset();
          this.enviando.set(false);
          this.cargarTipos();
        },
        error: (error: unknown) => this.mostrarError(error),
      });
  }

  /** HU16. */
  private modificar(id: string, datos: DatosRegistroTipoCancha): void {
    this.tiposService
      .modificar(id, datos)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: ({ mensaje, tipoCancha }) => {
          // CA1: mensaje de éxito; el formulario sigue en edición con los datos guardados (AG-04) y la lista se actualiza
          this.exito.set(mensaje);
          this.editando.set(tipoCancha);
          this.llenarCon(tipoCancha);
          this.enviando.set(false);
          this.cargarTipos();
        },
        error: (error: unknown) => this.mostrarError(error),
      });
  }

  /** Sin marcar los campos como tocados: con datos guardados no hay nada que corregir. */
  private llenarCon(tipo: TipoCancha): void {
    this.formulario.reset({
      codigo: tipo.codigo,
      nombre: tipo.nombre,
      capacidadJugadores: String(tipo.capacidadJugadores),
    });
  }

  /** AG-04: con error se conserva lo escrito; cada mensaje va junto a su campo o al aviso. */
  private mostrarError(error: unknown): void {
    this.aviso.set(mostrarErroresDelBackend(this.formulario, error, CAMPO_POR_CODIGO, this.mensajes));
    this.enviando.set(false);
  }

  /** CA1: la lista del catálogo, al abrir y después de registrar. */
  private cargarTipos(): void {
    this.tiposService
      .listar()
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (tipos) => {
          this.tipos.set(tipos);
          this.errorLista.set(null);
        },
        error: (error: unknown) => this.errorLista.set(mensajeDeError(error, this.mensajes)),
      });
  }

  /** CA7: el mensaje del primer error del campo (01, 02, 03) y, después, ERR-TCA-03 (P2). */
  protected mensajeError(campo: Campo): string {
    const errores = this.formulario.controls[campo].errors;
    const mensaje = mensajeDeCampo(this.mensajes, campo, errores);
    return mensaje || (errores?.['capacidadFueraDeRango'] ? this.mensajes.texto('ERR-TCA-03') : '');
  }
}
