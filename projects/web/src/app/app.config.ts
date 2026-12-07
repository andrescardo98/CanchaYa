import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import localeEsCo from '@angular/common/locales/es-CO';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS, MatFormFieldDefaultOptions } from '@angular/material/form-field';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { sesionInterceptor } from './core/sesion.interceptor';

// Las reglas de formato de español de Colombia (punto de miles, coma decimal), que Angular no trae cargadas
registerLocaleData(localeEsCo);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // HttpClient para llamar al backend (como un RestClient de Spring), con el token de la sesión (HU2)
    provideHttpClient(withInterceptors([sesionInterceptor])),
    // Los pipes de número y moneda (CurrencyPipe…) usan es-CO: $ 80.000. Como el Locale por defecto en Spring
    { provide: LOCALE_ID, useValue: 'es-CO' },
    // Todos los campos como en el prototipo: con borde y el rótulo siempre encima de la caja (styles.scss).
    // El espacio del mensaje de error crece con el texto para que no tape el campo siguiente.
    {
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: {
        appearance: 'outline',
        floatLabel: 'always',
        subscriptSizing: 'dynamic',
      } satisfies MatFormFieldDefaultOptions,
    },
  ]
};
