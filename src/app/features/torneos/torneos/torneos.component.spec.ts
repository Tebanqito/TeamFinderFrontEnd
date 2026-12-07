import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';
import { llaveDePrueba, paginaDePrueba, torneoDePrueba, torneoResumenDePrueba } from '../../../core/testing/datos-prueba';
import { TorneosComponent } from './torneos.component';

describe('TorneosComponent', () => {
  const url = `${environment.apiUrl}/torneos`;
  const torneo11 = () => torneoDePrueba({ id: 2, nombre: 'Copa 11', tipo: 'FUTBOL_11', cantidadEquipos: 8 });
  let fixture: ComponentFixture<TorneosComponent>;
  let http: HttpTestingController;
  let raiz: HTMLElement;

  const abrir = async (rol: string) => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [TorneosComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    TestBed.inject(AuthService).sesion.set({ token: 't', email: 'x@mail.com', rol });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TorneosComponent);
    raiz = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };
  const historial = (items = [] as ReturnType<typeof torneoResumenDePrueba>[]) =>
    http.expectOne((r) => r.url === url && r.params.get('estado') === 'FINALIZADO').flush(paginaDePrueba(items));
  const boton = (texto: string) =>
    Array.from(raiz.querySelectorAll('button')).find((b) => b.textContent?.trim() === texto) as HTMLButtonElement;

  afterEach(() => http.verify());

  it('muestra "Cargando" mientras espera los torneos activos', async () => {
    await abrir('USUARIO');

    expect(raiz.textContent).toContain('Cargando los torneos');
    http.expectOne(`${url}/activos`);
    historial();
  });

  it('puede haber dos torneos activos a la vez, uno de fútbol 5 y otro de fútbol 11, cada uno con sus llaves', async () => {
    await abrir('USUARIO');

    http.expectOne(`${url}/activos`).flush([torneoDePrueba(), torneo11()]);
    historial();
    await fixture.whenStable();
    http.expectOne(`${url}/1/llaves`).flush(llaveDePrueba());
    http.expectOne(`${url}/2/llaves`).flush(llaveDePrueba({ torneoId: 2, tipo: 'FUTBOL_11' }));
    await fixture.whenStable();

    expect(raiz.querySelectorAll('app-torneo-activo').length).toBe(2);
    expect(raiz.textContent).toContain('Copa Apertura');
    expect(raiz.textContent).toContain('Copa 11');
    expect(raiz.textContent).toContain('Fútbol 5 · 4 equipos sorteados');
    expect(raiz.textContent).toContain('Fútbol 11 · 8 equipos sorteados');
  });

  it('sin torneos activos avisa; el usuario no ve el formulario para crear', async () => {
    await abrir('USUARIO');

    http.expectOne(`${url}/activos`).flush([]);
    historial();
    await fixture.whenStable();

    expect(raiz.textContent).toContain('No hay torneos activos.');
    expect(raiz.querySelector('app-torneo-crear')).toBeNull();
  });

  it('si fallan los torneos activos muestra el error y permite reintentar', async () => {
    await abrir('USUARIO');
    http.expectOne(`${url}/activos`).flush({ detail: 'Ocurrió un error inesperado' }, { status: 500, statusText: 'Server Error' });
    historial();
    await fixture.whenStable();

    expect(raiz.querySelector('.error.general')!.textContent).toContain('Ocurrió un error inesperado');
    boton('Reintentar').click();
    await fixture.whenStable();
    http.expectOne(`${url}/activos`).flush([]);
    await fixture.whenStable();

    expect(raiz.textContent).toContain('No hay torneos activos.');
  });

  describe('como owner', () => {
    it('sin torneos activos ofrece crear uno de cualquier tipo', async () => {
      await abrir('OWNER');
      http.expectOne(`${url}/activos`).flush([]);
      historial();
      await fixture.whenStable();

      const formulario = raiz.querySelector('app-torneo-crear');
      expect(formulario).not.toBeNull();
      expect(Array.from(formulario!.querySelectorAll('option')).every((o) => !o.disabled)).toBe(true);
    });

    it('con un torneo de fútbol 5 activo sigue ofreciendo crear, pero solo de fútbol 11', async () => {
      await abrir('OWNER');
      http.expectOne(`${url}/activos`).flush([torneoDePrueba()]);
      historial();
      await fixture.whenStable();
      http.expectOne(`${url}/1/llaves`).flush(llaveDePrueba());
      await fixture.whenStable();

      const opciones = Array.from(raiz.querySelectorAll<HTMLOptionElement>('app-torneo-crear option'));
      expect(opciones.map((o) => o.disabled)).toEqual([true, false]);
      expect(opciones[0].textContent).toContain('ya hay un torneo activo');
      expect(raiz.querySelector<HTMLSelectElement>('app-torneo-crear select')!.value).toContain('FUTBOL_11');
    });

    it('con los dos tipos activos no ofrece crear más torneos', async () => {
      await abrir('OWNER');
      http.expectOne(`${url}/activos`).flush([torneoDePrueba(), torneo11()]);
      historial();
      await fixture.whenStable();
      http.expectOne(`${url}/1/llaves`).flush(llaveDePrueba());
      http.expectOne(`${url}/2/llaves`).flush(llaveDePrueba({ torneoId: 2, tipo: 'FUTBOL_11' }));
      await fixture.whenStable();

      expect(raiz.querySelector('app-torneo-crear')).toBeNull();
    });

    it('al crear un torneo vuelve a pedir los activos y el historial', async () => {
      await abrir('OWNER');
      http.expectOne(`${url}/activos`).flush([torneoDePrueba()]);
      historial();
      await fixture.whenStable();
      http.expectOne(`${url}/1/llaves`).flush(llaveDePrueba());
      await fixture.whenStable();

      const campo = raiz.querySelector<HTMLInputElement>('input[name="nombre"]')!;
      campo.value = 'Copa 11';
      campo.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      raiz.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();
      const crear = http.expectOne((r) => r.url === url && r.method === 'POST');
      expect(crear.request.body.tipo).toBe('FUTBOL_11');
      crear.flush(torneo11(), { status: 201, statusText: 'Created' });
      await fixture.whenStable();

      http.expectOne(`${url}/activos`).flush([torneoDePrueba(), torneo11()]);
      historial();
      await fixture.whenStable();
      http.expectOne(`${url}/2/llaves`).flush(llaveDePrueba({ torneoId: 2, tipo: 'FUTBOL_11' }));
      await fixture.whenStable();

      expect(raiz.querySelectorAll('app-torneo-activo').length).toBe(2);
      expect(raiz.querySelector('app-torneo-crear')).toBeNull();
    });

    it('al finalizar un torneo se actualizan los activos y el historial, y los demás torneos no se recargan', async () => {
      await abrir('OWNER');
      http.expectOne(`${url}/activos`).flush([torneoDePrueba(), torneo11()]);
      historial();
      await fixture.whenStable();
      http.expectOne(`${url}/1/llaves`).flush(llaveDePrueba());
      http.expectOne(`${url}/2/llaves`).flush(llaveDePrueba({ torneoId: 2, tipo: 'FUTBOL_11' }));
      await fixture.whenStable();

      boton('Finalizar torneo').click();
      await fixture.whenStable();
      boton('Sí, finalizar').click();
      await fixture.whenStable();
      http.expectOne(`${url}/1`).flush(torneoDePrueba({ estado: 'FINALIZADO' }));
      await fixture.whenStable();

      historial([torneoResumenDePrueba()]);
      http.expectOne(`${url}/activos`).flush([torneo11()]);
      await fixture.whenStable();

      expect(raiz.querySelectorAll('app-torneo-activo').length).toBe(1);
      expect(raiz.textContent).toContain('Copa 11');
      expect(raiz.querySelector('app-torneo-activo')!.textContent).not.toContain('Copa Apertura');
      expect(raiz.querySelectorAll('.ur').length).toBe(1);
      // Con fútbol 5 libre otra vez, se puede crear uno nuevo
      expect(raiz.querySelector('app-torneo-crear')).not.toBeNull();
    });
  });
});
