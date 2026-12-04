import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { EMPTY, catchError, switchMap, tap } from 'rxjs';
import { MensajesService } from '../../core/mensajes.service';
import { formato, longitud, sinSoloEspacios, soloTocados } from '../../core/validadores';
import { Opcion, UbicacionService } from '../../ubicacion/ubicacion.service';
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

  protected readonly soloTocados = soloTocados;
  protected readonly maximoDescripcion = MAXIMO_DESCRIPCION;

  /** Error que no va junto a un campo, por ejemplo ERR-GEN-07 si no cargan las listas (AG-10). */
  protected readonly aviso = signal<string | null>(null);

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
        // P7: si solo hay uno (hoy, Antioquia), queda elegido y sus ciudades se cargan como si el
        // usuario lo eligiera
        if (departamentos.length === 1) {
          departamentoId.setValue(departamentos[0].id);
        }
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
    // Vacío, para que el navegador avise si se vuelve a elegir un archivo que se quitó
    selector.value = '';
  }

  protected quitarFoto(quitada: FotoElegida): void {
    URL.revokeObjectURL(quitada.miniatura);
    this.fotos.update((fotos) => fotos.filter((foto) => foto !== quitada));
  }

  protected registrar(): void {
    this.aviso.set(null);
    // CA2: con datos incorrectos no se envía nada y se muestran todos los mensajes (AG-03)
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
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

  /** AG-10: sin las listas no se puede elegir la ciudad; el detalle técnico no se muestra. */
  private falloListas() {
    this.aviso.set(this.mensajes.texto('ERR-GEN-07'));
    return EMPTY;
  }
}
