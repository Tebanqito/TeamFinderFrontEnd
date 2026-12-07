import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { Torneo } from '../../../core/models/torneo.model';
import { AuthService } from '../../../core/services/auth.service';
import { NotificacionService } from '../../../core/services/notificacion.service';
import { llaveDePrueba, torneoDePrueba } from '../../../core/testing/datos-prueba';
import { TorneoActivoComponent } from './torneo-activo.component';

describe('TorneoActivoComponent', () => {
  const url = `${environment.apiUrl}/torneos`;
  let fixture: ComponentFixture<TorneoActivoComponent>;
  let http: HttpTestingController;
  let raiz: HTMLElement;
  let avisos: NotificacionService;
  let cambios = 0;

  const abrir = async (rol: string, torneo: Torneo = torneoDePrueba()) => {
    localStorage.clear();
    cambios = 0;
    await TestBed.configureTestingModule({
      imports: [TorneoActivoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    TestBed.inject(AuthService).sesion.set({ token: 't', email: 'x@mail.com', rol });
    http = TestBed.inject(HttpTestingController);
    avisos = TestBed.inject(NotificacionService);
    fixture = TestBed.createComponent(TorneoActivoComponent);
    fixture.componentRef.setInput('torneo', torneo);
    fixture.componentInstance.cambio.subscribe(() => cambios++);
    raiz = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  /** Responde las llaves del torneo (por defecto, el 1). */
  const cargarLlaves = async (llave = llaveDePrueba(), id = 1) => {
    http.expectOne(`${url}/${id}/llaves`).flush(llave);
    await fixture.whenStable();
  };
  const boton = (texto: string) =>
    Array.from(raiz.querySelectorAll('button')).find((b) => b.textContent?.trim() === texto) as HTMLButtonElement;

  afterEach(() => http.verify());

  describe('como usuario', () => {
    beforeEach(() => abrir('USUARIO'));

    it('muestra el torneo enseguida y "Cargando las llaves" mientras espera las llaves', () => {
      expect(raiz.querySelector('h2')!.textContent).toContain('Copa Apertura');
      expect(raiz.textContent).toContain('Cargando las llaves');
      http.expectOne(`${url}/1/llaves`);
    });

    it('muestra nombre, estado, tipo, equipos sorteados y llaves, sin botones de edición', async () => {
      await cargarLlaves();

      expect(raiz.querySelector('h2')!.textContent).toContain('Copa Apertura');
      expect(raiz.querySelector('.badge.g')!.textContent).toContain('ACTIVO');
      expect(raiz.textContent).toContain('Fútbol 5 · 4 equipos sorteados');
      expect(Array.from(raiz.querySelectorAll('section .chip')).map((c) => c.textContent?.trim())).toEqual(['Halcones', 'Tigres', 'Pumas', 'Leones']);
      expect(raiz.querySelector('app-llaves')).not.toBeNull();
      expect(raiz.querySelectorAll('button').length).toBe(0);
    });

    it('muestra el tipo del torneo (fútbol 11)', async () => {
      TestBed.resetTestingModule();
      await abrir('USUARIO', torneoDePrueba({ id: 2, nombre: 'Copa 11', tipo: 'FUTBOL_11', cantidadEquipos: 8 }));
      await cargarLlaves(llaveDePrueba({ torneoId: 2, tipo: 'FUTBOL_11' }), 2);

      expect(raiz.textContent).toContain('Fútbol 11 · 8 equipos sorteados');
    });

    it('muestra la tarjeta del campeón con su nombre cuando la final tiene ganador', async () => {
      await cargarLlaves(llaveDePrueba({ campeon: { id: 1, nombre: 'Halcones' } }));

      const insignias = Array.from(raiz.querySelectorAll('h2 .badge.g')).map((b) => b.textContent?.trim());
      expect(insignias).toEqual(['ACTIVO', 'Campeón']);
      expect(Array.from(raiz.querySelectorAll('h2')).some((h) => h.textContent?.includes('Halcones'))).toBe(true);
    });

    it('si fallan las llaves muestra el error y permite reintentar', async () => {
      http.expectOne(`${url}/1/llaves`).flush({ detail: 'Ocurrió un error inesperado' }, { status: 500, statusText: 'Server Error' });
      await fixture.whenStable();

      expect(raiz.querySelector('.error.general')!.textContent).toContain('Ocurrió un error inesperado');
      boton('Reintentar').click();
      await fixture.whenStable();
      await cargarLlaves();

      expect(raiz.querySelector('.error')).toBeNull();
      expect(raiz.querySelector('app-llaves')).not.toBeNull();
    });

    it('avisa si no hay conexión con el servidor', async () => {
      http.expectOne(`${url}/1/llaves`).error(new ProgressEvent('error'));
      await fixture.whenStable();

      expect(raiz.querySelector('.error.general')!.textContent).toContain('No se pudo conectar con el servidor');
    });
  });

  describe('como owner', () => {
    beforeEach(() => abrir('OWNER'));

    it('ve "Finalizar torneo" y los botones de los cruces', async () => {
      await cargarLlaves();

      expect(boton('Finalizar torneo')).toBeTruthy();
      expect(Array.from(raiz.querySelectorAll('.acc button')).map((b) => b.textContent?.trim())).toEqual(['Halcones', 'Leones', 'Tigres', 'Pumas']);
    });

    it('elegir un ganador manda el resultado, avisa y vuelve a pedir las llaves', async () => {
      await cargarLlaves();

      boton('Leones').click();
      await fixture.whenStable();
      const req = http.expectOne(`${url}/1/partidos`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ equipoUnoId: 1, equipoDosId: 4, ganadorId: 4 });
      req.flush({}, { status: 201, statusText: 'Created' });
      await fixture.whenStable();

      expect(avisos.actual()).toEqual({ tipo: 'exito', texto: 'Resultado cargado: ganó Leones.' });
      const conResultado = llaveDePrueba();
      conResultado.rondas[0].cruces[0].partidoId = 7;
      conResultado.rondas[0].cruces[0].ganador = conResultado.rondas[0].cruces[0].equipoDos;
      conResultado.rondas[1].cruces[0].equipoUno = conResultado.rondas[0].cruces[0].equipoDos;
      await cargarLlaves(conResultado);

      expect(raiz.querySelector('.t.w')!.textContent).toContain('Leones');
      expect(boton('Borrar resultado')).toBeTruthy();
    });

    describe('confeti', () => {
      const final = () => {
        const llave = llaveDePrueba();
        llave.rondas[1].cruces[0].equipoUno = llave.rondas[0].cruces[0].equipoUno;
        llave.rondas[1].cruces[0].equipoDos = llave.rondas[0].cruces[1].equipoUno;
        return llave;
      };
      const conCampeon = () => llaveDePrueba({ campeon: { id: 1, nombre: 'Halcones' } });

      const elegirGanador = async (nombre: string, llaveNueva: ReturnType<typeof llaveDePrueba>) => {
        boton(nombre).click();
        await fixture.whenStable();
        http.expectOne(`${url}/1/partidos`).flush({}, { status: 201, statusText: 'Created' });
        await fixture.whenStable();
        await cargarLlaves(llaveNueva);
      };

      it('al abrir un torneo que ya tiene campeón no hay confeti', async () => {
        await cargarLlaves(conCampeon());

        expect(raiz.querySelector('app-confeti')).toBeNull();
      });

      it('si el resultado cargado no define al campeón no hay confeti', async () => {
        await cargarLlaves();
        await elegirGanador('Leones', llaveDePrueba());

        expect(raiz.querySelector('app-confeti')).toBeNull();
      });

      it('cuando el resultado cargado define al campeón aparece el confeti y se va solo', async () => {
        await cargarLlaves(final());
        await elegirGanador('Halcones', conCampeon());

        expect(raiz.querySelector('app-confeti')).not.toBeNull();

        fixture.debugElement.query((d) => d.name === 'app-confeti').componentInstance.terminado.emit();
        await fixture.whenStable();
        expect(raiz.querySelector('app-confeti')).toBeNull();
      });
    });

    it('si la API rechaza el resultado muestra el motivo y vuelve a cargar las llaves', async () => {
      await cargarLlaves();

      boton('Halcones').click();
      await fixture.whenStable();
      http
        .expectOne(`${url}/1/partidos`)
        .flush({ detail: 'Ese cruce ya tiene un resultado cargado: borralo antes de cargar otro' }, { status: 409, statusText: 'Conflict' });
      await fixture.whenStable();

      expect(avisos.actual()!.texto).toContain('ya tiene un resultado cargado');
      await cargarLlaves();
    });

    it('Borrar resultado manda DELETE del partido y vuelve a pedir las llaves', async () => {
      const llave = llaveDePrueba();
      llave.rondas[0].cruces[0].partidoId = 7;
      llave.rondas[0].cruces[0].ganador = llave.rondas[0].cruces[0].equipoUno;
      await cargarLlaves(llave);

      boton('Borrar resultado').click();
      await fixture.whenStable();
      const req = http.expectOne(`${url}/1/partidos/7`);
      expect(req.request.method).toBe('DELETE');
      req.flush(null, { status: 204, statusText: 'No Content' });
      await fixture.whenStable();

      expect(avisos.actual()!.texto).toBe('Resultado borrado.');
      await cargarLlaves();
      expect(raiz.querySelector('.t.w')).toBeNull();
    });

    it('Finalizar pide confirmación y recién al confirmar envía PATCH y avisa a la pantalla', async () => {
      await cargarLlaves();

      boton('Finalizar torneo').click();
      await fixture.whenStable();
      http.expectNone(`${url}/1`);
      expect(raiz.textContent).toContain('no se pueden cargar más resultados');

      boton('Sí, finalizar').click();
      await fixture.whenStable();
      const req = http.expectOne(`${url}/1`);
      expect(req.request.method).toBe('PATCH');
      expect(req.request.body).toEqual({ estado: 'FINALIZADO' });
      req.flush(torneoDePrueba({ estado: 'FINALIZADO' }));
      await fixture.whenStable();

      expect(avisos.actual()!.texto).toBe('Torneo "Copa Apertura" finalizado.');
      expect(cambios).toBe(1);
    });

    it('si falla al finalizar muestra el error y también avisa a la pantalla para que se actualice', async () => {
      await cargarLlaves();

      boton('Finalizar torneo').click();
      await fixture.whenStable();
      boton('Sí, finalizar').click();
      await fixture.whenStable();
      http.expectOne(`${url}/1`).flush({ detail: 'El torneo ya está finalizado' }, { status: 409, statusText: 'Conflict' });
      await fixture.whenStable();

      expect(avisos.actual()).toEqual({ tipo: 'error', texto: 'El torneo ya está finalizado' });
      expect(cambios).toBe(1);
    });

    it('Cancelar la finalización no llama a la API', async () => {
      await cargarLlaves();

      boton('Finalizar torneo').click();
      await fixture.whenStable();
      boton('Cancelar').click();
      await fixture.whenStable();

      expect(raiz.querySelector('.confirmacion')).toBeNull();
      expect(boton('Finalizar torneo')).toBeTruthy();
      expect(cambios).toBe(0);
    });
  });
});
