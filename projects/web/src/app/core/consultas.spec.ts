import { firstValueFrom, of, throwError } from 'rxjs';
import { resultado } from './consultas';

describe('consultas', () => {
  describe('resultado', () => {
    it('entrega el valor de una consulta que responde bien', async () => {
      expect(await firstValueFrom(resultado(of(5)))).toEqual({ valor: 5 });
    });

    it('entrega el error como un valor, para que no detenga a las demás consultas', async () => {
      const error = new Error('falló');
      expect(await firstValueFrom(resultado(throwError(() => error)))).toEqual({ error });
    });
  });
});
