import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../core/errores-formulario';
import { MensajesService } from '../../core/mensajes.service';
import { EscenariosService, PerfilEscenario as DatosPerfil } from '../escenarios.service';
import { MapaUbicacion, Punto } from '../mapa-ubicacion/mapa-ubicacion';

/** CA3 (P10): la imagen que ocupa el lugar de las fotos cuando el escenario no tiene. Está en public/. */
export const IMAGEN_POR_DEFECTO = '/escenario-por-defecto.svg';

/**
 * Ficha pública del escenario (HU19), prototipo «12 Perfil del escenario». Se abre sin sesión (CA6).
 * Muestra lo que responde GET /api/escenarios/{id}/perfil tal como llega: no calcula el promedio ni
 * decide qué canchas salen o si el escenario está activo (RT-01). Si el backend responde un error
 * (ERR-ESC-06, CA4), solo muestra ese mensaje.
 */
@Component({
  selector: 'app-perfil-escenario',
  imports: [RouterLink, DecimalPipe, CurrencyPipe, MatButtonModule, MapaUbicacion],
  templateUrl: './perfil-escenario.html',
  styleUrl: './perfil-escenario.scss',
})
export class PerfilEscenario {
  private readonly mensajes = inject(MensajesService);
  private readonly escenarioId = inject(ActivatedRoute).snapshot.paramMap.get('escenarioId')!;

  protected readonly perfil = signal<DatosPerfil | null>(null);

  /** Error al abrir: el mensaje del backend tal como llega, o ERR-GEN-07 (AG-10). */
  protected readonly error = signal<string | null>(null);

  /** La foto que se ve en grande: la primera al abrir, luego la miniatura que se toque (CA1). */
  private readonly elegida = signal(0);

  /** CA3: sin fotos, la imagen por defecto en el lugar de la foto grande. */
  protected readonly fotoGrande = computed(
    () => this.perfil()?.fotos[this.elegida()] ?? IMAGEN_POR_DEFECTO,
  );

  /** Con una sola foto no hacen falta miniaturas. */
  protected readonly miniaturas = computed(() => {
    const fotos = this.perfil()?.fotos ?? [];
    return fotos.length > 1 ? fotos : [];
  });

  protected readonly punto = computed<Punto | null>(() => {
    const perfil = this.perfil();
    return perfil ? { latitud: perfil.latitud, longitud: perfil.longitud } : null;
  });

  constructor() {
    inject(EscenariosService)
      .consultarPerfil(this.escenarioId)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (perfil) => this.perfil.set(perfil),
        error: (error: unknown) => this.error.set(mensajeDeError(error, this.mensajes)),
      });
  }

  protected elegir(indice: number): void {
    this.elegida.set(indice);
  }

  protected esElegida(indice: number): boolean {
    return this.elegida() === indice;
  }
}
