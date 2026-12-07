import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { MensajesService } from '../../core/mensajes.service';
import { RespuestaError } from '../../core/modelos';
import { formato, longitud, sinSoloEspacios, soloTocados } from '../../core/validadores';
import { Opcion, UbicacionService } from '../../ubicacion/ubicacion.service';
import { EscenariosService } from '../escenarios.service';
import { MapaUbicacion, Punto } from '../mapa-ubicacion/mapa-ubicacion';

type Campo =
  | 'nombre'
  | 'descripcion'
  | 'departamentoId'
  | 'ciudadId'
  | 'direccion'
  | 'telefonoContacto'
  | 'correoContacto'
  | 'ubicacion';

// Las mismas reglas de SolicitudRegistroEscenario en el backend: aquí solo guían al usuario (AC-03.1)
const MAXIMO_DESCRIPCION = 500;
const FORMATO_TELEFONO = /^\+?[0-9]+$/;
const FORMATO_CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * Las reglas del dominio responden sin `campo` (ReglaNegocioException). Esta tabla solo dice junto a
 * qué campo o sección se muestra cada mensaje; no decide nada. Un código que no está aquí, como
 * ERR-ESC-01 (CA3, P8), va al aviso de arriba del botón para que ningún error se pierda.
 */
const LUGAR_POR_CODIGO: Record<string, Campo | 'fotos'> = {
  'ERR-ESC-02': 'ciudadId', // CA4
  'ERR-ESC-03': 'ubicacion', // CA5
  'ERR-ESC-13': 'fotos', // CA9 a CA11
};

/** Un 400 de la validación trae el `campo` del record; latitud y longitud van debajo del mapa. */
const LUGAR_POR_CAMPO: Record<string, Campo> = { latitud: 'ubicacion', longitud: 'ubicacion' };

/** Una foto elegida, con la dirección local (blob:) de su miniatura. */
interface FotoElegida {
  archivo: File;
  miniatura: string;
}

/**
 * Pantalla «Registrar escenario» (HU5) del administrador de cancha. Las validaciones solo guían al
 * usuario antes de enviar y repiten las anotaciones de SolicitudRegistroEscenario; el rol, la ciudad,
 * el rango de la ubicación y las fotos los decide el backend (RT-01, P4 y P8 de la especificación).
 */
@Component({
  selector: 'app-registro-escenario',
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MapaUbicacion,
  ],
  templateUrl: './registro-escenario.html',
  styleUrl: './registro-escenario.scss',
})
export class RegistroEscenario {
  protected readonly mensajes = inject(MensajesService);
  private readonly ubicacion = inject(UbicacionService);
  private readonly escenarios = inject(EscenariosService);
  private readonly destruir = inject(DestroyRef);
  private readonly injector = inject(Injector);

  protected readonly soloTocados = soloTocados;
  protected readonly maximoDescripcion = MAXIMO_DESCRIPCION;

  /** Error que no va junto a un campo, por ejemplo ERR-GEN-07 si no cargan las listas (AG-10). */
  protected readonly aviso = signal<string | null>(null);

  /** EXI-ESC-01 tal como llega, arriba del formulario, hasta el siguiente envío (CA1, P6). */
  protected readonly exito = signal<string | null>(null);
  private readonly avisoExito = viewChild<ElementRef<HTMLElement>>('avisoExito');

  /** ERR-ESC-13 tal como llega, en la sección de fotos (CA9 a CA11). */
  protected readonly errorFotos = signal<string | null>(null);

  protected readonly enviando = signal(false);

  protected readonly departamentos = signal<Opcion[]>([]);
  protected readonly ciudades = signal<Opcion[]>([]);

  /**
   * P4: las fotos van aparte del formulario porque la pantalla no las valida. La cantidad, el formato
   * y el peso (PAR-ESC-01 a 03) los decide el backend al registrar (CA9 a CA11, ERR-ESC-13).
   */
  protected readonly fotos = signal<FotoElegida[]>([]);

  protected readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, longitud(1, 100)],
    }),
    descripcion: new FormControl('', {
      nonNullable: true,
      validators: [longitud(0, MAXIMO_DESCRIPCION)],
    }),
    // No se envía: solo filtra las ciudades (CA6)
    departamentoId: new FormControl<string | null>(null, { validators: [Validators.required] }),
    // Deshabilitada hasta que lleguen las ciudades del departamento elegido
    ciudadId: new FormControl<string | null>(
      { value: null, disabled: true },
      { validators: [Validators.required] },
    ),
    direccion: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, sinSoloEspacios, longitud(1, 200)],
    }),
    // P3: como el backend, sin regla por país; puede ser un teléfono fijo
    telefonoContacto: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        sinSoloEspacios,
        formato(FORMATO_TELEFONO),
        longitud(0, 15),
      ],
    }),
    correoContacto: new FormControl('', {
      nonNullable: true,
      validators: [formato(FORMATO_CORREO), longitud(5, 150)],
    }),
    // El punto que se marca en el mapa (D14). El rango lo revisa el backend (CA5, ERR-ESC-03)
    ubicacion: new FormControl<Punto | null>(null, { validators: [Validators.required] }),
  });

  /** El punto guardado en el formulario, para que el mapa lo dibuje (y lo quite al limpiar). */
  protected readonly punto = toSignal(this.formulario.controls.ubicacion.valueChanges, {
    initialValue: null,
  });

  /** Para el contador «n/500» de la descripción. */
  protected readonly descripcion = toSignal(this.formulario.controls.descripcion.valueChanges, {
    initialValue: '',
  });

  constructor() {
    // Las direcciones locales ocupan memoria hasta que se liberan
    inject(DestroyRef).onDestroy(() =>
      this.fotos().forEach((foto) => URL.revokeObjectURL(foto.miniatura)),
    );

    const { departamentoId, ciudadId } = this.formulario.controls;

    // CA6: al elegir un departamento se borra la ciudad y se piden solo las de ese departamento.
    // switchMap descarta la respuesta de un departamento que ya se cambió por otro
    departamentoId.valueChanges
      .pipe(
        tap(() => {
          ciudadId.reset({ value: null, disabled: true });
          this.ciudades.set([]);
        }),
        switchMap((id) =>
          id ? this.ubicacion.ciudades(id).pipe(catchError(() => this.falloListas())) : EMPTY,
        ),
        takeUntilDestroyed(),
      )
      .subscribe((ciudades) => {
        this.ciudades.set(ciudades);
        ciudadId.enable();
      });

    this.ubicacion
      .departamentos()
      .pipe(
        catchError(() => this.falloListas()),
        takeUntilDestroyed(),
      )
      .subscribe((departamentos) => {
        this.departamentos.set(departamentos);
        this.elegirDepartamentoUnico();
      });
  }

  /** El mapa entrega el punto tocado; queda en el formulario y se quita el error de obligatorio. */
  protected marcarUbicacion(punto: Punto): void {
    const control = this.formulario.controls.ubicacion;
    control.setValue(punto);
    control.markAsTouched();
  }

  /** Agrega las fotos elegidas a las que ya había, cada una con su miniatura. */
  protected agregarFotos(selector: HTMLInputElement): void {
    const nuevas = Array.from(selector.files ?? []).map((archivo) => ({
      archivo,
      miniatura: URL.createObjectURL(archivo),
    }));
    this.fotos.update((fotos) => [...fotos, ...nuevas]);
    this.errorFotos.set(null);
    // Vacío, para que el navegador avise si se vuelve a elegir un archivo que se quitó
    selector.value = '';
  }

  protected quitarFoto(quitada: FotoElegida): void {
    URL.revokeObjectURL(quitada.miniatura);
    this.fotos.update((fotos) => fotos.filter((foto) => foto !== quitada));
    this.errorFotos.set(null);
  }

  protected registrar(): void {
    this.aviso.set(null);
    this.exito.set(null);
    this.errorFotos.set(null);
    // CA2: con datos incorrectos no se envía nada y se muestran todos los mensajes (AG-03)
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    // Con el formulario válido, ciudad y ubicación ya tienen valor (Validators.required)
    const datos = this.formulario.getRawValue();
    const punto = datos.ubicacion!;
    this.escenarios
      .registrar(
        {
          nombre: datos.nombre,
          descripcion: datos.descripcion,
          direccion: datos.direccion,
          ciudadId: datos.ciudadId!,
          latitud: punto.latitud,
          longitud: punto.longitud,
          telefonoContacto: datos.telefonoContacto,
          correoContacto: datos.correoContacto,
        },
        this.fotos().map((foto) => foto.archivo),
      )
      .pipe(takeUntilDestroyed(this.destruir))
      .subscribe({
        next: (mensaje) => {
          this.limpiar();
          this.exito.set(mensaje);
          this.enviando.set(false);
          // El mensaje queda arriba: se lleva la vista hasta él cuando ya está en la página
          afterNextRender(
            () => this.avisoExito()?.nativeElement.scrollIntoView?.({ behavior: 'smooth' }),
            { injector: this.injector },
          );
        },
        error: (error: unknown) => {
          // AG-04: con error se conservan los datos, el punto y las fotos
          this.mostrarError(error);
          this.enviando.set(false);
        },
      });
  }

  /** CA8: el mensaje del primer error del campo, en el orden del backend (01, 02, 03). */
  protected mensajeError(campo: Campo): string {
    const errores = this.formulario.controls[campo].errors;
    if (!errores) {
      return '';
    }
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
    return '';
  }

  /** CA1, AG-04: el registro terminó bien, así que el formulario queda como al abrir la pantalla. */
  private limpiar(): void {
    this.formulario.reset();
    this.fotos().forEach((foto) => URL.revokeObjectURL(foto.miniatura));
    this.fotos.set([]);
    this.elegirDepartamentoUnico();
  }

  /** P7: si solo hay uno (hoy, Antioquia), queda elegido y sus ciudades se cargan como si el usuario lo eligiera. */
  private elegirDepartamentoUnico(): void {
    const departamentos = this.departamentos();
    if (departamentos.length === 1) {
      this.formulario.controls.departamentoId.setValue(departamentos[0].id);
    }
  }

  /** Cada mensaje tal como llega, junto a su campo o sección; los demás en el aviso (AG-10 si no hay respuesta). */
  private mostrarError(error: unknown): void {
    const errores =
      error instanceof HttpErrorResponse
        ? (error.error as RespuestaError | null)?.errores
        : undefined;
    if (!errores?.length) {
      this.aviso.set(this.mensajes.texto('ERR-GEN-07'));
      return;
    }

    const generales: string[] = [];
    for (const { codigo, campo, mensaje } of errores) {
      const lugar = campo ? (LUGAR_POR_CAMPO[campo] ?? campo) : LUGAR_POR_CODIGO[codigo];
      if (lugar === 'fotos') {
        this.errorFotos.set(mensaje);
        continue;
      }
      const control = lugar ? this.formulario.get(lugar) : null;
      if (control) {
        control.setErrors({ servidor: mensaje });
        control.markAsTouched();
      } else {
        generales.push(mensaje);
      }
    }
    this.aviso.set(generales.length ? generales.join(' ') : null);
  }

  /** AG-10: sin las listas no se puede elegir la ciudad; el detalle técnico no se muestra. */
  private falloListas() {
    this.aviso.set(this.mensajes.texto('ERR-GEN-07'));
    return EMPTY;
  }
}
