import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, output, signal } from '@angular/core';

import { Amigo } from '../../../core/models/amigo.model';
import { AmigoService } from '../../../core/services/amigo.service';
import { NotificacionService } from '../../../core/services/notificacion.service';
import { mensajeDeError } from '../../../core/utils/problema-api';

const AMIGOS_POR_PAGINA = 6;

/** Lista de amigos del usuario, con el botón Quitar y paginación (la API devuelve todos juntos). */
@Component({
  selector: 'app-amigos-lista',
  styles: `
    p .btn {
      margin-left: 0.5rem;
    }
    .paginacion {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 1rem;
      margin-top: 1rem;
    }
  `,
  templateUrl: './amigos-lista.component.html',
})
export class AmigosListaComponent {
  private readonly amigoService = inject(AmigoService);
  private readonly notificaciones = inject(NotificacionService);

  readonly amigos = input.required<Amigo[]>();

  /** Se quitó un amigo: hay que refrescar las listas. */
  readonly quitado = output<void>();

  protected readonly quitandoId = signal<number | null>(null);

  /** Página que se está mirando (empieza en 0). */
  private readonly numeroPagina = signal(0);

  protected readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.amigos().length / AMIGOS_POR_PAGINA)));
  /** Si al quitar un amigo la última página queda vacía, se muestra la anterior. */
  protected readonly paginaActual = computed(() => Math.min(this.numeroPagina(), this.totalPaginas() - 1));
  protected readonly visibles = computed(() => {
    const desde = this.paginaActual() * AMIGOS_POR_PAGINA;
    return this.amigos().slice(desde, desde + AMIGOS_POR_PAGINA);
  });

  protected irA(numero: number): void {
    this.numeroPagina.set(numero);
  }

  protected quitar(amigo: Amigo): void {
    this.quitandoId.set(amigo.id);
    this.amigoService.eliminar(amigo.id).subscribe({
      next: () => {
        this.quitandoId.set(null);
        this.notificaciones.exito(`${amigo.nombre} ya no está en tu lista de amigos.`);
        this.quitado.emit();
      },
      error: (err: HttpErrorResponse) => {
        this.quitandoId.set(null);
        this.notificaciones.error(mensajeDeError(err));
        this.quitado.emit();
      },
    });
  }
}
