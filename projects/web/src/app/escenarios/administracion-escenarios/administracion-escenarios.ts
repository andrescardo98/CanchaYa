import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatChipListboxChange, MatChipsModule } from '@angular/material/chips';
import { MatTableModule } from '@angular/material/table';
import { Subject, catchError, finalize, of, switchMap } from 'rxjs';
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
  imports: [MatButtonModule, MatChipsModule, MatTableModule],
  templateUrl: './administracion-escenarios.html',
  styleUrl: './administracion-escenarios.scss',
})
export class AdministracionEscenarios {
  private readonly escenarios = inject(EscenariosService);
  protected readonly mensajes = inject(MensajesService);

  protected readonly columnas = ['nombre', 'ciudad', 'propietario', 'estado', 'acciones'];
  protected readonly filtro = signal<Filtro>('TODOS');
  /** null mientras no hay una lista que mostrar: antes de la primera respuesta o si falló (P8). */
  protected readonly lista = signal<EscenarioAdministracion[] | null>(null);
  protected readonly aviso = signal<string | null>(null);
  /** EXI-ESC-03 tal como llega (CA2, CA3, P4). */
  protected readonly exito = signal<string | null>(null);
  /** Los escenarios cuyo cambio de estado espera respuesta: su botón queda deshabilitado. */
  protected readonly enEspera = signal<ReadonlySet<string>>(new Set());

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
    this.limpiarAvisos();
    this.pedidos.next(filtro);
  }

  /**
   * CA2 y CA3. El estado que se envía sale del que respondió el backend: INACTIVO → ACTIVO y
   * ACTIVO → INACTIVO. Las reglas (CA4 a CA7) las decide el backend; aquí solo se muestra su mensaje.
   */
  protected cambiarEstado(escenario: EscenarioAdministracion): void {
    const nuevo: EstadoEscenario = escenario.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    this.limpiarAvisos();
    this.marcarEnEspera(escenario.id, true);
    this.escenarios
      .cambiarEstado(escenario.id, nuevo)
      .pipe(finalize(() => this.marcarEnEspera(escenario.id, false)))
      .subscribe({
        next: ({ mensaje, estado }) => {
          this.exito.set(mensaje);
          this.actualizarFila(escenario.id, estado);
        },
        error: (error: unknown) => this.mostrarError(error),
      });
  }

  /**
   * P4: sin volver a pedir la lista, la fila toma el estado que quedó guardado. Si ya no coincide
   * con el filtro elegido, sale de la tabla para que la tabla no contradiga el filtro (CA1).
   */
  private actualizarFila(id: string, estado: EstadoEscenario): void {
    const filtro = this.filtro();
    this.lista.update((lista) =>
      lista
        ?.map((escenario) => (escenario.id === id ? { ...escenario, estado } : escenario))
        .filter((escenario) => filtro === 'TODOS' || escenario.estado === filtro) ?? null,
    );
  }

  private marcarEnEspera(id: string, esperando: boolean): void {
    this.enEspera.update((ids) => {
      const copia = new Set(ids);
      if (esperando) {
        copia.add(id);
      } else {
        copia.delete(id);
      }
      return copia;
    });
  }

  private limpiarAvisos(): void {
    this.aviso.set(null);
    this.exito.set(null);
  }

  /** El mensaje tal como llega (ERR-GEN-06 de la lista, ERR-ESC-06/08/09/14 del cambio) o ERR-GEN-07 si no llegó una RespuestaError (AG-10). */
  private mostrarError(error: unknown): void {
    const errores = erroresDe(error);
    this.aviso.set(
      errores?.length
        ? errores.map(({ mensaje }) => mensaje).join(' ')
        : this.mensajes.texto('ERR-GEN-07'),
    );
  }
}
