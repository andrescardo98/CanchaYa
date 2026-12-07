import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips';
import { MatTableModule } from '@angular/material/table';
import { Subject, catchError, of, switchMap } from 'rxjs';
import { erroresDe } from '../../core/errores-formulario';
import { MensajesService } from '../../core/mensajes.service';
import { EscenarioAdministracion, EscenariosService, EstadoEscenario } from '../escenarios.service';

/** Los tres filtros del prototipo. «Todos» no envía estado al backend. */
type Filtro = EstadoEscenario | 'TODOS';

/**
 * Administración de escenarios del administrador del sistema (HU13). Muestra la lista tal como la
 * responde el backend, que decide quién la ve (ERR-GEN-06) y en qué orden (por nombre): aquí no se
 * filtra ni se ordena nada (RT-01).
 */
@Component({
  selector: 'app-administracion-escenarios',
  imports: [MatChipsModule, MatTableModule],
  templateUrl: './administracion-escenarios.html',
})
export class AdministracionEscenarios {
  private readonly escenarios = inject(EscenariosService);
  protected readonly mensajes = inject(MensajesService);

  protected readonly columnas = ['nombre', 'ciudad', 'propietario', 'estado'];
  protected readonly filtro = signal<Filtro>('TODOS');
  /** null mientras no hay una lista que mostrar: antes de la primera respuesta o si falló (P8). */
  protected readonly lista = signal<EscenarioAdministracion[] | null>(null);
  protected readonly aviso = signal<string | null>(null);

  /** Cada filtro pedido. switchMap cancela la petición anterior: solo cuenta la del último (CA1). */
  private readonly pedidos = new Subject<Filtro>();

  constructor() {
    this.pedidos
      .pipe(
        switchMap((filtro) =>
          this.escenarios.listarAdministracion(filtro === 'TODOS' ? undefined : filtro).pipe(
            catchError((error: unknown) => {
              this.mostrarError(error);
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((lista) => this.lista.set(lista));
    this.pedidos.next(this.filtro());
  }

  /** CA1. Pulsar el filtro elegido lo deselecciona: se vuelve a marcar y no se pide nada. */
  protected filtrar(evento: MatChipListboxChange): void {
    const filtro = evento.value as Filtro | undefined;
    if (!filtro) {
      evento.source.value = this.filtro();
      return;
    }
    this.filtro.set(filtro);
    this.aviso.set(null);
    this.pedidos.next(filtro);
  }

  /** El mensaje tal como llega (ERR-GEN-06, CA5) o ERR-GEN-07 si no llegó una RespuestaError (AG-10). */
  private mostrarError(error: unknown): void {
    const errores = erroresDe(error);
    this.aviso.set(
      errores?.length
        ? errores.map(({ mensaje }) => mensaje).join(' ')
        : this.mensajes.texto('ERR-GEN-07'),
    );
  }
}
