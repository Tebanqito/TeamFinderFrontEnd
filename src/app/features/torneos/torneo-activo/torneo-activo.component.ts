import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';

import { nombreDeTipo } from '../../../core/models/equipo.model';
import { Cruce, Llave, Torneo } from '../../../core/models/torneo.model';
import { AuthService } from '../../../core/services/auth.service';
import { NotificacionService } from '../../../core/services/notificacion.service';
import { PartidoService } from '../../../core/services/partido.service';
import { TorneoService } from '../../../core/services/torneo.service';
import { mensajeDeError } from '../../../core/utils/problema-api';
import { ConfetiComponent } from '../confeti/confeti.component';
import { GanadorElegido, LlavesComponent } from '../llaves/llaves.component';

/**
 * Un torneo activo: equipos sorteados, campeón y llaves. Puede haber uno por tipo (fútbol 5 y fútbol 11),
 * y cada uno se muestra con su propio componente. El owner carga resultados y finaliza.
 */
@Component({
  selector: 'app-torneo-activo',
  imports: [LlavesComponent, ConfetiComponent],
  templateUrl: './torneo-activo.component.html',
  // Las tarjetas son hijas directas del componente: se separan igual que en el resto de las pantallas
  styles: `
    :host {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 1.2rem;
    }
  `,
})
export class TorneoActivoComponent implements OnInit {
  private readonly torneoService = inject(TorneoService);
  private readonly partidoService = inject(PartidoService);
  private readonly authService = inject(AuthService);
  private readonly notificaciones = inject(NotificacionService);

  readonly torneo = input.required<Torneo>();

  /** Se finalizó el torneo: la pantalla tiene que volver a pedir los torneos activos y el historial. */
  readonly cambio = output<void>();

  protected readonly esOwner = computed(() => this.authService.sesion()?.rol === 'OWNER');
  protected readonly tipo = computed(() => nombreDeTipo(this.torneo().tipo));

  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly llave = signal<Llave | null>(null);

  protected readonly confirmandoFin = signal(false);
  protected readonly finalizando = signal(false);
  /** Mientras la API guarda un resultado se bloquea el resto. */
  protected readonly guardando = signal(false);
  /** Confeti en pantalla: se muestra cuando el owner carga la final y aparece el campeón. */
  protected readonly celebrando = signal(false);

  ngOnInit(): void {
    this.cargarLlaves();
  }

  protected cargarLlaves(): void {
    this.errorCarga.set(null);
    this.torneoService.obtenerLlaves(this.torneo().id).subscribe({
      next: (llave) => {
        this.llave.set(llave);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.errorCarga.set(mensajeDeError(err));
      },
    });
  }

  protected finalizar(): void {
    const torneo = this.torneo();
    this.finalizando.set(true);
    this.torneoService.finalizar(torneo.id).subscribe({
      next: () => {
        this.finalizando.set(false);
        this.confirmandoFin.set(false);
        this.notificaciones.exito(`Torneo "${torneo.nombre}" finalizado.`);
        this.cambio.emit();
      },
      error: (err: HttpErrorResponse) => {
        this.finalizando.set(false);
        this.confirmandoFin.set(false);
        this.notificaciones.error(mensajeDeError(err));
        // Puede que ya estuviera finalizado: se actualiza la pantalla
        this.cambio.emit();
      },
    });
  }

  protected cargarResultado(elegido: GanadorElegido): void {
    const torneo = this.torneo();
    if (!elegido.cruce.equipoUno || !elegido.cruce.equipoDos) {
      return;
    }
    this.guardando.set(true);
    this.partidoService
      .registrar(torneo.id, {
        equipoUnoId: elegido.cruce.equipoUno.id,
        equipoDosId: elegido.cruce.equipoDos.id,
        ganadorId: elegido.ganador.id,
      })
      .subscribe({
        next: () => {
          this.guardando.set(false);
          this.notificaciones.exito(`Resultado cargado: ganó ${elegido.ganador.nombre}.`);
          this.recargarLlaves(true);
        },
        error: (err: HttpErrorResponse) => {
          this.guardando.set(false);
          this.notificaciones.error(mensajeDeError(err));
          this.cargarLlaves();
        },
      });
  }

  protected borrarResultado(cruce: Cruce): void {
    if (cruce.partidoId === null) {
      return;
    }
    this.guardando.set(true);
    this.partidoService.eliminar(this.torneo().id, cruce.partidoId).subscribe({
      next: () => {
        this.guardando.set(false);
        this.notificaciones.exito('Resultado borrado.');
        this.recargarLlaves();
      },
      error: (err: HttpErrorResponse) => {
        this.guardando.set(false);
        this.notificaciones.error(mensajeDeError(err));
        this.cargarLlaves();
      },
    });
  }

  /** Después de un cambio de resultados solo hace falta volver a pedir las llaves (se borran en cascada los cruces siguientes). */
  private recargarLlaves(puedeCelebrar = false): void {
    this.torneoService.obtenerLlaves(this.torneo().id).subscribe({
      next: (llave) => {
        const teniaCampeon = this.llave()?.campeon != null;
        this.llave.set(llave);
        // Solo se festeja cuando este resultado definió al campeón, no cada vez que se abre un torneo ya definido
        this.celebrando.set(puedeCelebrar && !teniaCampeon && llave.campeon != null);
      },
      error: (err: HttpErrorResponse) => this.notificaciones.error(mensajeDeError(err)),
    });
  }
}
