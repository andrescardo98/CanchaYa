import { CurrencyPipe } from '@angular/common';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { appConfig } from './app.config';

// Formatos de número en español de Colombia (pendiente LOCALE_ID de projects/web/AGENTS.md)
describe('appConfig', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...appConfig.providers, CurrencyPipe] });
  });

  it('usa el idioma y la región es-CO', () => {
    expect(TestBed.inject(LOCALE_ID)).toBe('es-CO');
  });

  it('CA1 de HU6: el precio por hora se ve en pesos, con punto de miles y sin decimales', () => {
    const moneda = TestBed.inject(CurrencyPipe);
    // Angular separa el símbolo con un espacio que no se parte ( )
    expect(moneda.transform(80000, 'COP', 'symbol-narrow', '1.0-0')).toBe('$ 80.000');
    expect(moneda.transform(120000.5, 'COP', 'symbol-narrow', '1.0-0')).toBe('$ 120.001');
  });
});
