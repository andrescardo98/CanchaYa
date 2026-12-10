import { BreakpointObserver } from '@angular/cdk/layout';
import { CurrencyPipe, DecimalPipe, formatDate } from '@angular/common';
import { Component, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatSliderModule } from '@angular/material/slider';
import { RouterLink } from '@angular/router';
import { Observable, Subject, catchError, finalize, map, of, switchMap } from 'rxjs';
import { mensajeDeError } from '../../core/errores-formulario';
import { MensajesService } from '../../core/mensajes.service';
import { Opcion, UbicacionService } from '../../ubicacion/ubicacion.service';
import {
  BusquedaCanchasService,
  FiltrosBusqueda,
  RespuestaBusquedaCanchas,
} from '../busqueda-canchas.service';
import { CanchasService, TipoCancha } from '../canchas.service';
import { MapaBusqueda } from '../mapa-busqueda/mapa-busqueda';
import { Punto } from '../mapa-ubicacion/mapa-ubicacion';
import { UbicacionJugadorService } from '../ubicacion-jugador.service';

/** Los dos botones de «Ubicación» del prototipo. */
type Modo = 'CERCA' | 'CIUDAD';

/** Los límites que llegan en la respuesta, para no escribirlos fijos (regla 7). */
type Limites = Pick<
  RespuestaBusquedaCanchas,
  'radioMinimoKm' | 'radioMaximoKm' | 'fechaMinima' | 'fechaMaxima'
>;

/**
 * Las horas en punto (hh:00) de la lista, como en HU7 (P3 de HU7): no es un parámetro. Qué horas
 * están libres lo decide el backend (CA5, RT-01).
 */
const HORAS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);

const UN_DIA_MS = 24 * 60 * 60 * 1000;

/** Desde este ancho se ve el mapa, como en el prototipo de computador (AG-21); el mismo de los estilos. */
const ANCHO_COMPUTADOR = '(min-width: 960px)';

/**
 * Los días de `desde` a `hasta` (aaaa-mm-dd), con los dos bordes (P-P6). Son días del calendario,
 * no instantes: se cuentan en UTC, donde no hay cambios de hora, y salen como el mismo texto.
 */
function diasEntre(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  const fin = Date.parse(`${hasta}T00:00:00Z`);
  for (let dia = Date.parse(`${desde}T00:00:00Z`); dia <= fin; dia += UN_DIA_MS) {
    dias.push(new Date(dia).toISOString().slice(0, 10));
  }
  return dias;
}

/**
 * Búsqueda de canchas (HU18), pública (CA9, AG-11). Al abrir pide la ubicación al navegador y
 * busca con ella o, si no la hay, sin ella (CA2); después busca al pulsar «Buscar» (P-P1). Muestra
 * los resultados en el orden y con los mensajes que responde el backend: aquí no se filtra, ordena
 * ni decide nada (RT-01).
 */
@Component({
  selector: 'app-busqueda-canchas',
  imports: [
    CurrencyPipe,
    DecimalPipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    MatSliderModule,
    MapaBusqueda,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './busqueda-canchas.html',
  styleUrl: './busqueda-canchas.scss',
})
export class BusquedaCanchas {
  private readonly busqueda = inject(BusquedaCanchasService);
  private readonly ubicacionJugador = inject(UbicacionJugadorService);
  private readonly ubicacion = inject(UbicacionService);
  private readonly canchas = inject(CanchasService);
  private readonly mensajes = inject(MensajesService);
  private readonly idioma = inject(LOCALE_ID);

  /** Todos empiezan deshabilitados: se habilitan con la primera respuesta (aplicarEstados). */
  protected readonly formulario = new FormGroup({
    modo: new FormControl<Modo>('CERCA', { nonNullable: true }),
    radioKm: new FormControl<number | null>(null),
    departamentoId: new FormControl('', { nonNullable: true }),
    ciudadId: new FormControl('', { nonNullable: true }),
    tipoCanchaId: new FormControl('', { nonNullable: true }),
    fecha: new FormControl('', { nonNullable: true }),
    hora: new FormControl('', { nonNullable: true }),
  });

  protected readonly horas = HORAS;
  protected readonly departamentos = signal<Opcion[]>([]);
  protected readonly ciudades = signal<Opcion[]>([]);
  protected readonly tipos = signal<TipoCancha[]>([]);

  /** El punto del jugador, o null si no dio el permiso (CA2). */
  protected readonly punto = signal<Punto | null>(null);
  protected readonly limites = signal<Limites | null>(null);
  /** La última respuesta; null antes de la primera o si la última falló (CA6, CA11). */
  protected readonly respuesta = signal<RespuestaBusquedaCanchas | null>(null);
  /** Error de la búsqueda tal como llega, o ERR-GEN-07 (AG-10). */
  protected readonly aviso = signal<string | null>(null);
  /** Error al cargar las listas de los filtros: no impide buscar con los demás. */
  protected readonly avisoFiltros = signal<string | null>(null);
  protected readonly buscando = signal(false);
  protected readonly esperandoUbicacion = signal(true);
  /** En el celular los filtros van ocultos detrás de «Mostrar filtros». */
  protected readonly filtrosAbiertos = signal(false);

  /** P9: el mapa solo en el computador; en el celular no se crea, como en el prototipo. */
  protected readonly esComputador = toSignal(
    inject(BreakpointObserver)
      .observe(ANCHO_COMPUTADOR)
      .pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );
  /** El punto con que se hizo la búsqueda que se muestra: null si fue «Por ciudad» (CA2). */
  protected readonly puntoBuscado = signal<Punto | null>(null);

  protected readonly radioElegido = toSignal(this.formulario.controls.radioKm.valueChanges, {
    initialValue: null,
  });

  /** P-P6: cada día con su etiqueta («mié 10 dic»), formateada en UTC para no correr el día. */
  protected readonly fechas = computed(() => {
    const limites = this.limites();
    return limites
      ? diasEntre(limites.fechaMinima, limites.fechaMaxima).map((dia) => ({
          valor: dia,
          etiqueta: formatDate(`${dia}T00:00:00Z`, 'EEE d MMM', this.idioma, 'UTC'),
        }))
      : [];
  });

  /** Cada búsqueda pedida. switchMap descarta la anterior: no la pisa una respuesta vieja. */
  private readonly pedidos = new Subject<FiltrosBusqueda>();
  /** Hasta la primera respuesta (o su error) los filtros quedan deshabilitados. */
  private listo = false;
  /** El punto de la última búsqueda pedida, que el mapa muestra cuando llega su respuesta. */
  private puntoPedido: Punto | null = null;

  constructor() {
    this.formulario.disable();
    this.pedidos
      .pipe(
        switchMap((filtros) => {
          this.buscando.set(true);
          this.aviso.set(null);
          return this.busqueda.buscar(filtros).pipe(
            catchError((error: unknown) => {
              this.aviso.set(mensajeDeError(error, this.mensajes));
              return of(null);
            }),
            finalize(() => this.buscando.set(false)),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((respuesta) => this.mostrar(respuesta));

    this.cargar(this.ubicacion.departamentos(), this.departamentos);
    this.cargar(this.canchas.tiposCancha(), this.tipos);

    // CA3: al cambiar el departamento se limpia la ciudad y se piden sus ciudades
    const { departamentoId, ciudadId, fecha, hora } = this.formulario.controls;
    departamentoId.valueChanges
      .pipe(
        switchMap((id) => {
          ciudadId.setValue('');
          this.ciudades.set([]);
          this.aplicarEstados();
          return id ? this.listaOVacia(this.ubicacion.ciudades(id)) : of([]);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((ciudades) => this.ciudades.set(ciudades));

    // CA5: la hora exige la fecha; al quitar la fecha se quita la hora
    fecha.valueChanges.pipe(takeUntilDestroyed()).subscribe((dia) => {
      if (!dia) {
        hora.setValue('');
      }
      this.aplicarEstados();
    });

    // CA1, CA2 y CA10: la primera búsqueda, con la ubicación si la hay y sin radio
    this.pedirUbicacion(() => this.buscar());
  }

  /** P-P1. En el celular también cierra el panel de filtros. */
  protected buscar(): void {
    const filtros = this.formulario.getRawValue();
    const punto = filtros.modo === 'CERCA' ? this.punto() : null;
    this.filtrosAbiertos.set(false);
    this.puntoPedido = punto;
    this.pedidos.next({
      latitud: punto?.latitud,
      longitud: punto?.longitud,
      // CA10: sin radio elegido no se envía y el backend usa el de por defecto
      radioKm: punto ? filtros.radioKm : null,
      departamentoId: filtros.departamentoId,
      ciudadId: filtros.ciudadId,
      tipoCanchaId: filtros.tipoCanchaId,
      fecha: filtros.fecha,
      hora: filtros.fecha ? filtros.hora : null,
    });
  }

  /** «Cerca de mí» vuelve a pedir la ubicación; si el jugador la niega, queda «Por ciudad» (CA2). */
  protected cambiarModo(modo: Modo): void {
    if (modo === 'CERCA') {
      this.pedirUbicacion();
    } else {
      this.aplicarEstados();
    }
  }

  private pedirUbicacion(despues?: () => void): void {
    this.esperandoUbicacion.set(true);
    this.formulario.controls.modo.disable({ emitEvent: false });
    this.ubicacionJugador.ubicacion().subscribe((punto) => {
      this.punto.set(punto);
      if (!punto) {
        this.formulario.controls.modo.setValue('CIUDAD', { emitEvent: false });
      }
      this.esperandoUbicacion.set(false);
      this.aplicarEstados();
      despues?.();
    });
  }

  private mostrar(respuesta: RespuestaBusquedaCanchas | null): void {
    this.respuesta.set(respuesta);
    this.puntoBuscado.set(respuesta ? this.puntoPedido : null);
    if (respuesta) {
      const { radioMinimoKm, radioMaximoKm, fechaMinima, fechaMaxima } = respuesta;
      this.limites.set({ radioMinimoKm, radioMaximoKm, fechaMinima, fechaMaxima });
      // El deslizador toma el radio aplicado (CA10: el de por defecto si no se eligió)
      if (respuesta.radioKm !== null) {
        this.formulario.controls.radioKm.setValue(respuesta.radioKm);
      }
    }
    this.listo = true;
    this.aplicarEstados();
  }

  /**
   * Qué filtros se pueden usar según lo que ya se sabe: el radio solo «Cerca de mí» y con sus
   * límites, la ciudad con un departamento (CA3) y la hora con una fecha (CA5).
   */
  private aplicarEstados(): void {
    const c = this.formulario.controls;
    const limites = this.limites() !== null;
    const activar = (control: FormControl, activo: boolean) =>
      activo ? control.enable({ emitEvent: false }) : control.disable({ emitEvent: false });
    activar(c.modo, this.listo && !this.esperandoUbicacion());
    activar(c.radioKm, this.listo && limites && c.modo.value === 'CERCA' && this.punto() !== null);
    activar(c.departamentoId, this.listo);
    activar(c.ciudadId, this.listo && c.departamentoId.value !== '');
    activar(c.tipoCanchaId, this.listo);
    activar(c.fecha, this.listo && limites);
    activar(c.hora, this.listo && c.fecha.value !== '');
  }

  private cargar<T>(consulta: Observable<T[]>, destino: { set(valor: T[]): void }): void {
    this.listaOVacia(consulta)
      .pipe(takeUntilDestroyed())
      .subscribe((lista) => destino.set(lista));
  }

  /** Si la lista no se puede cargar, su error va al aviso de los filtros y la lista queda vacía. */
  private listaOVacia<T>(consulta: Observable<T[]>): Observable<T[]> {
    return consulta.pipe(
      catchError((error: unknown) => {
        this.avisoFiltros.set(mensajeDeError(error, this.mensajes));
        return of([]);
      }),
    );
  }
}
