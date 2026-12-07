import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../../environments/environment';
import { Amigo } from '../models/amigo.model';
import { amigoDePrueba } from '../testing/datos-prueba';
import { AmigoService } from './amigo.service';

describe('AmigoService', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('listar pide GET /amigos', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    let recibidos: Amigo[] = [];

    TestBed.inject(AmigoService).listar().subscribe((a) => (recibidos = a));

    const req = http.expectOne(`${environment.apiUrl}/amigos`);
    expect(req.request.method).toBe('GET');
    req.flush([amigoDePrueba(), amigoDePrueba({ id: 10, nombre: 'ana', equipoId: 2 })]);
    http.verify();

    expect(recibidos.map((a) => a.nombre)).toEqual(['lucas', 'ana']);
  });

  it('eliminar pide DELETE /amigos/{id}', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);

    TestBed.inject(AmigoService).eliminar(9).subscribe();

    const req = http.expectOne(`${environment.apiUrl}/amigos/9`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    http.verify();
  });

  it('sugerencias pide GET /amigos/sugerencias con el texto como parámetro "nombre"', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    let recibidos: { id: number; nombre: string }[] = [];

    TestBed.inject(AmigoService).sugerencias('an').subscribe((u) => (recibidos = u));

    const req = http.expectOne((r) => r.url === `${environment.apiUrl}/amigos/sugerencias`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('nombre')).toBe('an');
    req.flush([{ id: 1, nombre: 'ana' }]);
    http.verify();

    expect(recibidos).toEqual([{ id: 1, nombre: 'ana' }]);
  });
});
