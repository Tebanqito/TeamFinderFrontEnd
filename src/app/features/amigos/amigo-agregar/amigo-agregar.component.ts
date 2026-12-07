import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, inject, output, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';

import { UsuarioResumen } from '../../../core/models/equipo.model';
import { AmigoService } from '../../../core/services/amigo.service';
import { SolicitudService } from '../../../core/services/solicitud.service';
import { NotificacionService } from '../../../core/services/notificacion.service';
import { mensajeDeError } from '../../../core/utils/problema-api';

const MINIMO_LETRAS = 2;
const ESPERA_BUSQUEDA_MS = 300;

/**
 * Formulario "Agregar amigo": se envía la solicitud por nombre de usuario.
 * Mientras se escribe aparecen sugerencias de usuarios (sin los que ya son amigos).
 */
@Component({
  selector: 'app-amigo-agregar',
  imports: [FormsModule],
  templateUrl: './amigo-agregar.component.html',
  styleUrl: './amigo-agregar.component.css',
})
export class AmigoAgregarComponent implements OnDestroy {
  private readonly solicitudService = inject(SolicitudService);
  private readonly amigoService = inject(AmigoService);
  private readonly notificaciones = inject(NotificacionService);

  /** Se envió una solicitud (o se aceptó sola): hay que refrescar las listas. */
  readonly enviada = output<void>();

  protected nombre = '';
  protected readonly enviando = signal(false);

  protected readonly sugerencias = signal<UsuarioResumen[]>([]);
  protected readonly buscando = signal(false);
  /** Se buscó y no hubo resultados: se avisa para que no parezca que no pasó nada. */
  protected readonly sinResultados = signal(false);
  protected readonly indiceActivo = signal(-1);

  private temporizador: ReturnType<typeof setTimeout> | undefined;
  /** Número de la última búsqueda: una respuesta vieja que llega tarde se descarta. */
  private busqueda = 0;

  ngOnDestroy(): void {
    clearTimeout(this.temporizador);
  }

  /** Se busca mientras se escribe, esperando un instante para no pedir en cada tecla. */
  protected alEscribir(texto: string): void {
    clearTimeout(this.temporizador);
    const numero = ++this.busqueda;
    this.indiceActivo.set(-1);

    if (texto.trim().length < MINIMO_LETRAS) {
      this.cerrarSugerencias();
      return;
    }

    this.temporizador = setTimeout(() => this.buscar(texto.trim(), numero), ESPERA_BUSQUEDA_MS);
  }

  private buscar(texto: string, numero: number): void {
    this.buscando.set(true);
    this.amigoService.sugerencias(texto).subscribe({
      next: (usuarios) => {
        if (numero !== this.busqueda) {
          return;
        }
        this.buscando.set(false);
        this.sugerencias.set(usuarios);
        this.sinResultados.set(usuarios.length === 0);
      },
      error: () => {
        if (numero !== this.busqueda) {
          return;
        }
        // Las sugerencias son una ayuda: si fallan no se molesta, igual se puede enviar escribiendo el nombre
        this.buscando.set(false);
        this.cerrarSugerencias();
      },
    });
  }

  protected elegir(usuario: UsuarioResumen): void {
    this.nombre = usuario.nombre;
    this.busqueda++;
    clearTimeout(this.temporizador);
    this.cerrarSugerencias();
  }

  protected cerrarSugerencias(): void {
    this.sugerencias.set([]);
    this.sinResultados.set(false);
    this.indiceActivo.set(-1);
    this.buscando.set(false);
  }

  /** Flechas para recorrer las sugerencias, Enter para elegir la marcada y Escape para cerrarlas. */
  protected alTocarTecla(evento: KeyboardEvent): void {
    const lista = this.sugerencias();
    if (evento.key === 'Escape') {
      this.cerrarSugerencias();
      return;
    }
    if (lista.length === 0) {
      return;
    }
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      this.indiceActivo.update((i) => (i + 1) % lista.length);
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      this.indiceActivo.update((i) => (i <= 0 ? lista.length - 1 : i - 1));
    } else if (evento.key === 'Enter' && this.indiceActivo() >= 0) {
      // Elige la sugerencia marcada en lugar de enviar el formulario
      evento.preventDefault();
      this.elegir(lista[this.indiceActivo()]);
    }
  }

  protected enviar(formulario: NgForm): void {
    const destinatario = this.nombre.trim();
    if (formulario.invalid || !destinatario) {
      formulario.control.markAllAsTouched();
      return;
    }

    clearTimeout(this.temporizador);
    this.busqueda++;
    this.cerrarSugerencias();
    this.enviando.set(true);
    this.solicitudService.enviar(destinatario).subscribe({
      next: (resultado) => {
        this.enviando.set(false);
        this.notificaciones.exito(
          resultado.aceptadaAutomaticamente
            ? `${destinatario} ya te había enviado una solicitud: ahora son amigos.`
            : `Solicitud enviada a ${destinatario}.`,
        );
        this.nombre = '';
        formulario.resetForm({ nombre: '' });
        this.enviada.emit();
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        // Ej.: 404 "No existe un usuario con ese nombre", 409 "Ya son amigos"
        this.notificaciones.error(mensajeDeError(err));
      },
    });
  }
}
