import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { environment } from '../../../../environments/environment';
import { Amigo } from '../../../core/models/amigo.model';
import { NotificacionService } from '../../../core/services/notificacion.service';
import { amigoDePrueba } from '../../../core/testing/datos-prueba';
import { AmigosListaComponent } from './amigos-lista.component';

describe('AmigosListaComponent', () => {
  let fixture: ComponentFixture<AmigosListaComponent>;
  let http: HttpTestingController;
  let raiz: HTMLElement;
  let avisos: NotificacionService;
  let quitados = 0;

  const abrir = async (amigos: Amigo[]) => {
    quitados = 0;
    await TestBed.configureTestingModule({
      imports: [AmigosListaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    avisos = TestBed.inject(NotificacionService);
    fixture = TestBed.createComponent(AmigosListaComponent);
    fixture.componentRef.setInput('amigos', amigos);
    fixture.componentInstance.quitado.subscribe(() => quitados++);
    raiz = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  };

  afterEach(() => http.verify());

  it('sin amigos muestra el mensaje vacío', async () => {
    await abrir([]);

    expect(raiz.textContent).toContain('Todavía no tenés amigos.');
  });

  it('lista los amigos con un botón Quitar cada uno', async () => {
    await abrir([amigoDePrueba(), amigoDePrueba({ id: 10, nombre: 'ana' })]);

    expect(raiz.querySelectorAll('p').length).toBe(2);
    expect(raiz.textContent).toContain('lucas');
    expect(raiz.textContent).toContain('ana');
    expect(raiz.querySelectorAll('button').length).toBe(2);
  });

  describe('paginación', () => {
    const muchos = (n: number) => Array.from({ length: n }, (_, i) => amigoDePrueba({ id: i + 1, nombre: `amigo${i + 1}` }));
    const botones = () => Array.from(raiz.querySelectorAll('nav button')) as HTMLButtonElement[];

    it('con 6 amigos o menos no muestra la paginación', async () => {
      await abrir(muchos(6));

      expect(raiz.querySelector('nav')).toBeNull();
      expect(raiz.querySelectorAll('p').length).toBe(6);
    });

    it('con más de 6 amigos muestra de a 6 y permite pasar de página', async () => {
      await abrir(muchos(14));

      expect(raiz.querySelectorAll('p').length).toBe(6);
      expect(raiz.textContent).toContain('Página 1 de 3');
      expect(raiz.textContent).toContain('amigo1');
      expect(raiz.textContent).not.toContain('amigo7');
      expect(botones()[0].disabled).toBe(true);

      botones()[1].click();
      await fixture.whenStable();

      expect(raiz.textContent).toContain('Página 2 de 3');
      expect(raiz.textContent).toContain('amigo7');
      expect(raiz.textContent).not.toContain('amigo1 ');

      botones()[1].click();
      await fixture.whenStable();

      expect(raiz.querySelectorAll('p').length).toBe(2);
      expect(botones()[1].disabled).toBe(true);
    });

    it('si la última página queda vacía al quitar un amigo, vuelve a la anterior', async () => {
      await abrir(muchos(7));
      botones()[1].click();
      await fixture.whenStable();
      expect(raiz.textContent).toContain('Página 2 de 2');

      fixture.componentRef.setInput('amigos', muchos(6));
      await fixture.whenStable();

      expect(raiz.querySelector('nav')).toBeNull();
      expect(raiz.querySelectorAll('p').length).toBe(6);
    });
  });

  it('Quitar manda DELETE /amigos/{id}, avisa y pide refrescar', async () => {
    await abrir([amigoDePrueba()]);

    raiz.querySelector('button')!.click();
    await fixture.whenStable();
    const req = http.expectOne(`${environment.apiUrl}/amigos/9`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(avisos.actual()).toEqual({ tipo: 'exito', texto: 'lucas ya no está en tu lista de amigos.' });
    expect(quitados).toBe(1);
  });

  it('si la API falla muestra el error', async () => {
    await abrir([amigoDePrueba()]);

    raiz.querySelector('button')!.click();
    await fixture.whenStable();
    http
      .expectOne(`${environment.apiUrl}/amigos/9`)
      .flush({ detail: 'Ese usuario no está en tu lista de amigos' }, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect(avisos.actual()).toEqual({ tipo: 'error', texto: 'Ese usuario no está en tu lista de amigos' });
  });
});
