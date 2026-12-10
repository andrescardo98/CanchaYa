import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Subject, catchError, finalize, of, switchMap } from 'rxjs';
import { mensajeDeError } from '../../core/errores-formulario';
import { MensajesService } from '../../core/mensajes.service';
import {
  BusquedaCanchasService,
  FiltrosBusqueda,
  RespuestaBusquedaCanchas,
} from '../busqueda-canchas.service';
import { Punto } from '../mapa-ubicacion/mapa-ubicacion';
import { UbicacionJugadorService } from '../ubicacion-jugador.service';

/**
 * Búsqueda de canchas (HU18), pública (CA9, AG-11). Al abrir pide la ubicación al navegador y
 * busca con ella o, si no la hay, sin ella (CA2). Muestra los resultados en el orden y con los
 * mensajes que responde el backend: aquí no se filtra, ordena ni decide nada (RT-01).
 */
@Component({
  selector: 'app-busqueda-canchas',
  imports: [CurrencyPipe, DecimalPipe, MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './busqueda-canchas.html',
  styleUrl: './busqueda-canchas.scss',
})
export class BusquedaCanchas {
  private readonly busqueda = inject(BusquedaCanchasService);
  private readonly ubicacionJugador = inject(UbicacionJugadorService);
  private readonly mensajes = inject(MensajesService);

  /** El punto del jugador, o null si no dio el permiso (CA2). */
  protected readonly punto = signal<Punto | null>(null);
  /** La última respuesta; null antes de la primera o si la última falló. */
  protected readonly respuesta = signal<RespuestaBusquedaCanchas | null>(null);
  /** Error del backend tal como llega, o ERR-GEN-07 (AG-10). */
  protected readonly aviso = signal<string | null>(null);
  protected readonly buscando = signal(false);

  /** Cada búsqueda pedida. switchMap descarta la anterior: no la pisa una respuesta vieja. */
  private readonly pedidos = new Subject<FiltrosBusqueda>();

  constructor() {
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
      .subscribe((respuesta) => this.respuesta.set(respuesta));

    // CA1, CA2 y CA10: la primera búsqueda, con la ubicación si la hay y sin radio
    this.ubicacionJugador
      .ubicacion()
      .pipe(takeUntilDestroyed())
      .subscribe((punto) => {
        this.punto.set(punto);
        this.pedidos.next(punto ? { latitud: punto.latitud, longitud: punto.longitud } : {});
      });
  }
}
