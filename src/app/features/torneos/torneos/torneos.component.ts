import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal, viewChild } from '@angular/core';

import { TIPOS_EQUIPO, TipoEquipo } from '../../../core/models/equipo.model';
import { Torneo } from '../../../core/models/torneo.model';
import { AuthService } from '../../../core/services/auth.service';
import { TorneoService } from '../../../core/services/torneo.service';
import { mensajeDeError } from '../../../core/utils/problema-api';
import { HistorialComponent } from '../historial/historial.component';
import { TorneoActivoComponent } from '../torneo-activo/torneo-activo.component';
import { TorneoCrearComponent } from '../torneo-crear/torneo-crear.component';

/**
 * Pantalla "Torneo": los torneos activos (uno por tipo como máximo, con sus llaves),
 * el formulario para crear otro (solo owner, si falta algún tipo) y debajo el historial de los finalizados.
 */
@Component({
  selector: 'app-torneos',
  imports: [TorneoActivoComponent, TorneoCrearComponent, HistorialComponent],
  templateUrl: './torneos.component.html',
})
export class TorneosComponent implements OnInit {
  private readonly torneoService = inject(TorneoService);
  private readonly authService = inject(AuthService);

  protected readonly historial = viewChild(HistorialComponent);

  protected readonly esOwner = computed(() => this.authService.sesion()?.rol === 'OWNER');

  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<string | null>(null);
  protected readonly activos = signal<Torneo[]>([]);

  /** Tipos que ya tienen un torneo activo. */
  protected readonly tiposOcupados = computed<TipoEquipo[]>(() => this.activos().map((t) => t.tipo));
  /** Se puede crear un torneo mientras quede algún tipo sin torneo activo. */
  protected readonly hayTipoLibre = computed(() => this.tiposOcupados().length < TIPOS_EQUIPO.length);

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.errorCarga.set(null);
    this.torneoService.obtenerActivos().subscribe({
      next: (torneos) => {
        this.activos.set(torneos);
        this.cargando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.cargando.set(false);
        this.errorCarga.set(mensajeDeError(err));
      },
    });
  }

  /** Se creó o se finalizó un torneo: se vuelven a pedir los activos y el historial. */
  protected alCambiar(): void {
    this.cargar();
    this.historial()?.recargar();
  }
}
