import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { resultado } from '../../core/consultas';
import { mensajeDeCampo, mensajeDeError, mostrarErroresDelBackend } from '../../core/errores-formulario';
import { MensajesService } from '../../core/mensajes.service';
import { soloTocados } from '../../core/validadores';
import { EncabezadoEscenario, EscenariosService } from '../escenarios.service';
import { DiaSemana, Horario, HorariosService } from '../horarios.service';

type Campo = 'diaSemana' | 'horaInicio' | 'horaFin';

/** Los valores del enum DiaSemana del backend, en el orden de la semana. Sus nombres salen del catálogo. */
const DIAS: DiaSemana[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO', 'DOMINGO'];

/**
 * P3: las horas en punto (hh:00) de las listas. No es un parámetro: la granularidad es una regla fija
 * (PAR-HOR-02, RN-18). El inicio va de 00:00 a 22:00 y el fin de 01:00 a 23:00, porque el backend usa
 * LocalTime y no puede representar la medianoche (24:00): un fin en 00:00 siempre fallaría con
 * ERR-HOR-03 y un inicio en 23:00 no tendría ningún fin válido.
 */
const HORAS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);
const HORAS_INICIO = HORAS.slice(0, -1);
const HORAS_FIN = HORAS.slice(1);

/**
 * CA5: repite la política 3 del dominio (la hora de fin es mayor que la de inicio) para avisar al salir
 * del campo, como ERR-CAN-05 en HU6. Solo guía (AC-03.1): el backend la revisa otra vez. Va en la hora
 * de fin para que el mensaje salga junto a ella; las dos son hh:00, así que se comparan como texto.
 */
function finMayorQueInicio(control: AbstractControl<string | null>): ValidationErrors | null {
  const inicio = control.parent?.get('horaInicio')?.value as string | null | undefined;
  const fin = control.value;
  return inicio && fin && fin <= inicio ? { finNoMayor: true } : null;
}

/**
 * Las reglas del dominio responden sin `campo` (ReglaNegocioException). Esta tabla solo dice junto a qué
 * campo se muestra cada mensaje; no decide nada. ERR-HOR-04 (CA6) y ERR-HOR-13 (CA8) tocan al horario
 * completo o a cualquiera de las dos horas, y van al aviso con ERR-HOR-01, ERR-HOR-02 y cualquier otro.
 */
const CAMPO_POR_CODIGO: Record<string, Campo> = {
  'ERR-HOR-03': 'horaFin', // CA5
};

/**
 * Pantalla «Horarios de atención» de un escenario (HU7), prototipo «08 Horarios de atención». Al
 * abrir trae a la vez el escenario (encabezado, P2) y sus horarios (CA1). Si el backend responde un
 * error (ERR-HOR-01, ERR-HOR-02, ERR-ESC-06, ERR-ESC-07), lo muestra tal como llega y no muestra la
 * lista ni el formulario: quién puede ver los horarios lo decide el backend (RT-01).
 */
@Component({
  selector: 'app-horarios-escenario',
  imports: [ReactiveFormsModule, RouterLink, MatFormFieldModule, MatSelectModule, MatButtonModule],
  templateUrl: './horarios-escenario.html',
  styleUrl: './horarios-escenario.scss',
})
export class HorariosEscenario {
  protected readonly mensajes = inject(MensajesService);
  private readonly horariosService = inject(HorariosService);
  private readonly escenariosService = inject(EscenariosService);
  private readonly destruir = inject(DestroyRef);

  /** El mismo id de GET y POST /api/escenarios/{escenarioId}/horarios (P1). */
  private readonly escenarioId = inject(ActivatedRoute).snapshot.paramMap.get('escenarioId')!;

  protected readonly dias = DIAS;
  protected readonly horasInicio = HORAS_INICIO;
  protected readonly horasFin = HORAS_FIN;
  protected readonly soloTocados = soloTocados;

  protected readonly escenario = signal<EncabezadoEscenario | null>(null);
  protected readonly horarios = signal<Horario[]>([]);

  /** Error al abrir la pantalla: el mensaje del backend tal como llega, o ERR-GEN-07 (AG-10). */
  protected readonly errorCarga = signal<string | null>(null);

  /** EXI-HOR-01 tal como llega (CA1). */
  protected readonly exito = signal<string | null>(null);

  /** Error del envío que no va junto a un campo (ERR-HOR-01, 02, 04, 13) o ERR-GEN-07 (AG-10). */
  protected readonly aviso = signal<string | null>(null);

  /** Mientras espera la respuesta no se vuelve a enviar. */
  protected readonly enviando = signal(false);

  /** Formulario «Nuevo horario». Sin id ni escenario: el id lo pone el servidor y el escenario es el de la ruta. */
  protected readonly formulario = new FormGroup({
    diaSemana: new FormControl<DiaSemana | null>(null, { validators: [Validators.required] }),
    horaInicio: new FormControl<string | null>(null, { validators: [Validators.required] }),
    horaFin: new FormControl<string | null>(null, { validators: [Validators.required, finMayorQueInicio] }),
  });

  /**
   * CA1 y CA7: los siete días, cada uno con sus horarios en el orden en que llegan (el backend los
   * ordena por hora). Un día sin horarios queda con la lista vacía y muestra INF-HOR-02 (P6, AG-09).
   */
  protected readonly semana = computed(() =>
    DIAS.map((dia) => ({ dia, horarios: this.horarios().filter((h) => h.diaSemana === dia) })),
  );

  constructor() {
    // CA5: la hora de fin se vuelve a revisar cuando cambia la de inicio
    this.formulario.controls.horaInicio.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.formulario.controls.horaFin.updateValueAndValidity());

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

  protected agregar(): void {
    if (this.enviando()) {
      return;
    }
    this.exito.set(null);
    this.aviso.set(null);
    // CA2 y CA5: con datos inválidos no se envía nada y se muestran todos los mensajes (AG-03)
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    const { diaSemana, horaInicio, horaFin } = this.formulario.getRawValue();
    this.horariosService
      // Con el formulario válido los tres tienen valor (Validators.required)
      .definir(this.escenarioId, { diaSemana: diaSemana!, horaInicio: horaInicio!, horaFin: horaFin! })
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (mensaje) => {
          // CA1: mensaje de éxito, formulario limpio (sin marcar como tocado) y lista actualizada
          this.exito.set(mensaje);
          this.formulario.reset();
          this.enviando.set(false);
          this.recargarHorarios();
        },
        error: (error: unknown) => {
          // AG-04: se conserva lo elegido
          this.aviso.set(mostrarErroresDelBackend(this.formulario, error, CAMPO_POR_CODIGO, this.mensajes));
          this.enviando.set(false);
        },
      });
  }

  /**
   * CA1 y CA7: la lista se vuelve a pedir para que el horario nuevo quede en su día y en el orden del
   * backend. Si falla, el error va al aviso.
   */
  private recargarHorarios(): void {
    this.horariosService
      .listar(this.escenarioId)
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (horarios) => this.horarios.set(horarios),
        error: (error: unknown) => this.aviso.set(mensajeDeError(error, this.mensajes)),
      });
  }

  /** CA2 y CA5: ERR-GEN-01 si falta el dato; ERR-HOR-03 si la hora de fin no es mayor que la de inicio. */
  protected mensajeError(campo: Campo): string {
    const errores = this.formulario.controls[campo].errors;
    const mensaje = mensajeDeCampo(this.mensajes, campo, errores);
    return mensaje || (errores?.['finNoMayor'] ? this.mensajes.texto('ERR-HOR-03') : '');
  }

  protected estadoActivo(estado: string): boolean {
    return estado === 'ACTIVO';
  }
}
