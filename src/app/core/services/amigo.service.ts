import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import { Amigo } from '../models/amigo.model';
import { UsuarioResumen } from '../models/equipo.model';

@Injectable({
  providedIn: 'root',
})
export class AmigoService {
  private readonly http = inject(HttpClient);

  /** GET /amigos: los amigos del usuario con el equipo al que pertenece cada uno. */
  listar(): Observable<Amigo[]> {
    return this.http.get<Amigo[]>(`${environment.apiUrl}/amigos`);
  }

  /**
   * GET /amigos/sugerencias?nombre=...: usuarios cuyo nombre contiene el texto, para agregar como amigo.
   * Ya no incluye al propio usuario ni a quienes ya son sus amigos. Hace falta escribir al menos 2 letras.
   */
  sugerencias(texto: string): Observable<UsuarioResumen[]> {
    return this.http.get<UsuarioResumen[]>(`${environment.apiUrl}/amigos/sugerencias`, { params: { nombre: texto } });
  }

  /** DELETE /amigos/{amigoId}: deja de ser amigo (la amistad se borra de los dos lados). */
  eliminar(amigoId: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/amigos/${amigoId}`);
  }
}
