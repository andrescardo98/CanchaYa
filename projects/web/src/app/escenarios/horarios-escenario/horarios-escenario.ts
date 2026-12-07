import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { resultado } from '../../core/consultas';
import { mensajeDeError } from '../../core/errores-formulario';
import { MensajesService } from '../../core/mensajes.service';
import { EncabezadoEscenario, EscenariosService } from '../escenarios.service';
import { DiaSemana, Horario, HorariosService } from '../horarios.service';

/** Los valores del enum DiaSemana del backend, en el orden de la semana. Sus nombres salen del catálogo. */
const DIAS: DiaSemana[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'];

/**
 * Pantalla «Horarios de atención» de un escenario (HU7), prototipo «08 Horarios de atención». Al
 * abrir trae a la vez el escenario (encabezado, P2) y sus horarios (CA1). Si el backend responde un
 * error (ERR-HOR-01, ERR-HOR-02, ERR-ESC-06, ERR-ESC-07), lo muestra tal como llega y no muestra la
 * lista ni el formulario: quién puede ver los horarios lo decide el backend (RT-01).
 */
@Component({
  selector: 'app-horarios-escenario',
  imports: [RouterLink],
  templateUrl: './horarios-escenario.html',
  styleUrl: './horarios-escenario.scss',
})
export class HorariosEscenario {
  protected readonly mensajes = inject(MensajesService);
  private readonly horariosService = inject(HorariosService);
  private readonly escenariosService = inject(EscenariosService);

  /** El mismo id de GET y POST /api/escenarios/{escenarioId}/horarios (P1). */
  private readonly escenarioId = inject(ActivatedRoute).snapshot.paramMap.get('escenarioId')!;

  protected readonly escenario = signal<EncabezadoEscenario | null>(null);
  protected readonly horarios = signal<Horario[]>([]);

  /** Error al abrir la pantalla: el mensaje del backend tal como llega, o ERR-GEN-07 (AG-10). */
  protected readonly errorCarga = signal<string | null>(null);

  /**
   * CA1 y CA7: los siete días, cada uno con sus horarios en el orden en que llegan (el backend los
   * ordena por hora). Un día sin horarios queda con la lista vacía y muestra INF-HOR-02 (P6, AG-09).
   */
  protected readonly semana = computed(() =>
    DIAS.map((dia) => ({ dia, horarios: this.horarios().filter((h) => h.diaSemana === dia) })),
  );

  constructor() {
    // Cada consulta convierte su error en un valor, así forkJoin espera las dos respuestas
    forkJoin({
      escenario: resultado(this.escenariosService.consultar(this.escenarioId)),
      horarios: resultado(this.horariosService.listar(this.escenarioId)),
    })
      .pipe(takeUntilDestroyed())
      .subscribe(({ escenario, horarios }) => {
        // Manda el error de la lista (ERR-HOR-01 o ERR-HOR-02, los de la HU) y luego el del encabezado
        // (ERR-ESC-06 o ERR-ESC-07), como en HU6. Así no depende de cuál respuesta llegó primero
        const fallida = [horarios, escenario].find((r) => 'error' in r);
        if (fallida && 'error' in fallida) {
          this.errorCarga.set(mensajeDeError(fallida.error, this.mensajes));
          return;
        }
        if ('valor' in escenario && 'valor' in horarios) {
          this.horarios.set(horarios.valor);
          this.escenario.set(escenario.valor);
        }
      });
  }

  protected estadoActivo(estado: string): boolean {
    return estado === 'ACTIVO';
  }
}
