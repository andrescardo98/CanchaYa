import { FormControl } from '@angular/forms';
import { formatoCorreo } from './validadores';

// La expresión del @Pattern de correoElectronico en SolicitudRegistro y SolicitudActualizarPerfil del backend
const PATRON_DEL_BACKEND = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function esValido(valor: string): boolean {
  return formatoCorreo(new FormControl(valor)) === null;
}

describe('formatoCorreo', () => {
  const casos = [
    'santiago@correo.com',
    'santiago.ramirez@correo.com.co',
    'a@b.c',
    'a@b.c.',
    'a@b..c',
    'a@.b.c',
    'a+b@correo.com',
    'santiago.correo.com',
    'santiago@correo',
    '@correo.com',
    'santiago@',
    'a@.c',
    'a@b.',
    'a@@b.c',
    'a@b@c.d',
    'san tiago@correo.com',
    'santiago@cor reo.com',
    'santiago@correo.com\t',
  ];

  for (const caso of casos) {
    it(`acepta o rechaza «${caso}» igual que el backend`, () => {
      // El backend recorta los extremos antes de revisar el patrón (AG-06)
      expect(esValido(caso)).toBe(PATRON_DEL_BACKEND.test(caso.trim()));
    });
  }

  it('revisa el valor sin los espacios de los extremos (AG-06), como el backend', () => {
    expect(esValido('  santiago@correo.com ')).toBe(true);
  });

  it('un campo vacío no se revisa: eso es ERR-GEN-01', () => {
    expect(esValido('')).toBe(true);
    expect(esValido('   ')).toBe(true);
  });

  it('un texto largo se revisa rápido (sin retroceso, S8786 de Sonar)', () => {
    const inicio = performance.now();
    esValido(`a@${'.'.repeat(50_000)}@`);
    expect(performance.now() - inicio).toBeLessThan(100);
  });
});
