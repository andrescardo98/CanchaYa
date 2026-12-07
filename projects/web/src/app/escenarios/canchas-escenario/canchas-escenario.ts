import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatTableModule } from '@angular/material/table';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MensajesService } from '../../core/mensajes.service';
import { RespuestaError } from '../../core/modelos';
import { Cancha, CanchasService, TipoCancha } from '../canchas.service';
import { EncabezadoEscenario, EscenariosService } from '../escenarios.service';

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
  imports: [RouterLink, CurrencyPipe, MatTableModule],
  templateUrl: './canchas-escenario.html',
  styleUrl: './canchas-escenario.scss',
})
export class CanchasEscenario {
  protected readonly mensajes = inject(MensajesService);
  private readonly canchasService = inject(CanchasService);
  private readonly escenariosService = inject(EscenariosService);

  /** El mismo id de GET y POST /api/escenarios/{escenarioId}/canchas (P1). */
  private readonly escenarioId = inject(ActivatedRoute).snapshot.paramMap.get('escenarioId')!;

  protected readonly columnas = ['nombre', 'tipo', 'precioHora', 'estado'];

  protected readonly escenario = signal<EncabezadoEscenario | null>(null);
  protected readonly canchas = signal<Cancha[]>([]);
  protected readonly tipos = signal<TipoCancha[]>([]);

  /** Error al abrir la pantalla: el mensaje del backend tal como llega, o ERR-GEN-07 (AG-10). */
  protected readonly errorCarga = signal<string | null>(null);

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
