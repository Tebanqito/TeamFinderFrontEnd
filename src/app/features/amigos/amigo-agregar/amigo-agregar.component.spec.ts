import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { NotificacionService } from '../../../core/services/notificacion.service';
import { solicitudDePrueba } from '../../../core/testing/datos-prueba';
import { AmigoAgregarComponent } from './amigo-agregar.component';

describe('AmigoAgregarComponent', () => {
  const url = `${environment.apiUrl}/solicitudes-amistad`;
  let fixture: ComponentFixture<AmigoAgregarComponent>;
  let http: HttpTestingController;
  let raiz: HTMLElement;
  let avisos: NotificacionService;
  let enviadas = 0;

  beforeEach(async () => {
    enviadas = 0;
    await TestBed.configureTestingModule({
      imports: [AmigoAgregarComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    avisos = TestBed.inject(NotificacionService);
    fixture = TestBed.createComponent(AmigoAgregarComponent);
    fixture.componentInstance.enviada.subscribe(() => enviadas++);
    raiz = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.useRealTimers();
    http.verify();
  });

  const escribirYEnviar = async (nombre: string) => {
    const campo = raiz.querySelector<HTMLInputElement>('input[name="nombre"]')!;
    campo.value = nombre;
    campo.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    raiz.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  it('no envía nada si el nombre está vacío o son solo espacios', async () => {
    await escribirYEnviar('   ');

    http.expectNone(url);
    expect(raiz.textContent).toContain('Escribí el nombre del usuario');
  });

  it('envía la solicitud con el nombre sin espacios, avisa, limpia el campo y emite', async () => {
    await escribirYEnviar('  ana ');

    const req = http.expectOne(url);
    expect(req.request.body).toEqual({ nombreDestinatario: 'ana' });
    req.flush(solicitudDePrueba(), { status: 201, statusText: 'Created' });
    await fixture.whenStable();

    expect(avisos.actual()).toEqual({ tipo: 'exito', texto: 'Solicitud enviada a ana.' });
    expect(raiz.querySelector<HTMLInputElement>('input[name="nombre"]')!.value).toBe('');
    expect(enviadas).toBe(1);
  });

  it('avisa si la otra persona ya había enviado una solicitud y se aceptó sola', async () => {
    await escribirYEnviar('ana');
    http.expectOne(url).flush(solicitudDePrueba({ estado: 'ACEPTADA' }), { status: 200, statusText: 'OK' });
    await fixture.whenStable();

    expect(avisos.actual()!.texto).toContain('ahora son amigos');
    expect(enviadas).toBe(1);
  });

  it('muestra el error de la API (usuario inexistente) sin emitir', async () => {
    await escribirYEnviar('nadie');
    http.expectOne(url).flush({ detail: 'No existe un usuario con ese nombre' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(avisos.actual()).toEqual({ tipo: 'error', texto: 'No existe un usuario con ese nombre' });
    expect(enviadas).toBe(0);
    expect(raiz.querySelector<HTMLInputElement>('input[name="nombre"]')!.value).toBe('nadie');
  });
  describe('sugerencias', () => {
    const urlSugerencias = `${environment.apiUrl}/amigos/sugerencias`;
    const campo = () => raiz.querySelector<HTMLInputElement>('input[name="nombre"]')!;
    const escribir = (texto: string) => {
      campo().value = texto;
      campo().dispatchEvent(new Event('input'));
    };
    const opciones = () => Array.from(raiz.querySelectorAll<HTMLElement>('[role="option"]'));
    const pedirSugerencias = async (texto: string, usuarios: { id: number; nombre: string }[]) => {
      vi.useFakeTimers();
      escribir(texto);
      vi.advanceTimersByTime(300);
      http.expectOne((r) => r.url === urlSugerencias).flush(usuarios);
      // Con los relojes de prueba activos Angular no llega a refrescar la pantalla: se vuelve al reloj real
      vi.useRealTimers();
      await fixture.whenStable();
    };

    it('con menos de 2 letras no busca', async () => {
      vi.useFakeTimers();
      escribir('a');
      vi.advanceTimersByTime(500);

      http.expectNone((r) => r.url === urlSugerencias);
      expect(opciones().length).toBe(0);
    });

    it('busca esperando un instante y con el texto sin espacios, y muestra las sugerencias', async () => {
      vi.useFakeTimers();
      escribir('an');
      escribir(' ana ');
      http.expectNone((r) => r.url === urlSugerencias);

      vi.advanceTimersByTime(300);
      const req = http.expectOne((r) => r.url === urlSugerencias);
      expect(req.request.params.get('nombre')).toBe('ana');
      req.flush([
        { id: 1, nombre: 'ana' },
        { id: 2, nombre: 'anabel' },
      ]);
      await fixture.whenStable();

      expect(opciones().map((o) => o.textContent!.trim())).toEqual(['ana', 'anabel']);
    });

    it('si no hay usuarios con ese nombre lo avisa', async () => {
      await pedirSugerencias('zzz', []);

      expect(raiz.textContent).toContain('No hay usuarios con ese nombre');
    });

    it('al elegir una sugerencia completa el campo y cierra la lista, sin enviar nada', async () => {
      await pedirSugerencias('an', [{ id: 2, nombre: 'anabel' }]);

      opciones()[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
      await fixture.whenStable();

      expect(campo().value).toBe('anabel');
      expect(opciones().length).toBe(0);
      http.expectNone(url);
    });

    it('con las flechas y Enter se elige una sugerencia; Escape cierra la lista', async () => {
      await pedirSugerencias('an', [
        { id: 1, nombre: 'ana' },
        { id: 2, nombre: 'anabel' },
      ]);

      campo().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      campo().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
      await fixture.whenStable();
      expect(opciones()[1].classList).toContain('activa');

      campo().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
      await fixture.whenStable();
      expect(campo().value).toBe('anabel');
      expect(opciones().length).toBe(0);
      http.expectNone(url);

      await pedirSugerencias('ana', [{ id: 1, nombre: 'ana' }]);
      campo().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await fixture.whenStable();
      expect(opciones().length).toBe(0);
    });

    it('una respuesta vieja que llega tarde se descarta', async () => {
      vi.useFakeTimers();
      escribir('an');
      vi.advanceTimersByTime(300);
      const primera = http.expectOne((r) => r.url === urlSugerencias);
      escribir('beto');
      vi.advanceTimersByTime(300);
      const segunda = http.expectOne((r) => r.url === urlSugerencias);

      segunda.flush([{ id: 5, nombre: 'beto' }]);
      primera.flush([{ id: 1, nombre: 'ana' }]);
      await fixture.whenStable();

      expect(opciones().map((o) => o.textContent!.trim())).toEqual(['beto']);
    });

    it('si falla la búsqueda no molesta: no muestra errores ni lista', async () => {
      vi.useFakeTimers();
      escribir('an');
      vi.advanceTimersByTime(300);
      http.expectOne((r) => r.url === urlSugerencias).flush({ detail: 'x' }, { status: 500, statusText: 'Error' });
      await fixture.whenStable();

      expect(opciones().length).toBe(0);
      expect(avisos.actual()).toBeNull();
    });

    it('al enviar el formulario se cierran las sugerencias y se cancela la búsqueda pendiente', async () => {
      vi.useFakeTimers();
      escribir('ana');
      raiz.querySelector('form')!.dispatchEvent(new Event('submit'));
      vi.advanceTimersByTime(500);

      http.expectOne(url).flush(solicitudDePrueba(), { status: 201, statusText: 'Created' });
      http.expectNone((r) => r.url === urlSugerencias);
    });
  });
});
