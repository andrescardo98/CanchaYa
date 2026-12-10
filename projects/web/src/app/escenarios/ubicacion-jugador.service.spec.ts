import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ESPERA_UBICACION_MS, UbicacionJugadorService } from './ubicacion-jugador.service';

type Exito = (posicion: { coords: { latitude: number; longitude: number } }) => void;
type Falla = (error: { code: number }) => void;

/** Reemplaza navigator.geolocation por uno que hace lo que diga la prueba. */
function simularNavegador(getCurrentPosition: (exito: Exito, falla: Falla) => void): void {
  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  });
}

// La ubicación la entrega el navegador con el permiso del jugador (restricción de diseño de HU18)
describe('UbicacionJugadorService', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'geolocation');
    vi.useRealTimers();
  });

  it('CA1: con el permiso entrega la latitud y la longitud del navegador', async () => {
    simularNavegador((exito) => exito({ coords: { latitude: 6.155, longitude: -75.374 } }));

    const punto = await firstValueFrom(TestBed.inject(UbicacionJugadorService).ubicacion());

    expect(punto).toEqual({ latitud: 6.155, longitud: -75.374 });
  });

  it('CA2: si el jugador niega el permiso entrega null', async () => {
    simularNavegador((_exito, falla) => falla({ code: 1 }));

    expect(await firstValueFrom(TestBed.inject(UbicacionJugadorService).ubicacion())).toBeNull();
  });

  it('CA2: si el navegador no tiene geolocalización entrega null', async () => {
    Reflect.deleteProperty(navigator, 'geolocation');

    expect(await firstValueFrom(TestBed.inject(UbicacionJugadorService).ubicacion())).toBeNull();
  });

  it('CA2: si el jugador no responde al permiso, al rato entrega null', async () => {
    vi.useFakeTimers();
    simularNavegador(() => undefined); // nunca llama de vuelta

    const punto = firstValueFrom(TestBed.inject(UbicacionJugadorService).ubicacion());
    await vi.advanceTimersByTimeAsync(ESPERA_UBICACION_MS);

    expect(await punto).toBeNull();
  });
});
