import { Component, OnDestroy, OnInit, output } from '@angular/core';

interface Pieza {
  izquierda: number;
  demora: number;
  duracion: number;
  tamanio: number;
  deriva: number;
  giro: number;
  color: string;
  redonda: boolean;
}

const COLORES = ['#75aadb', '#f6b40e', '#ffffff', '#0b2a4a', '#e8c25a', '#a8cdf0'];
const CANTIDAD = 110;
/** Lo que tarda la última pieza en caer (demora + duración máximas), más un margen. */
const DURACION_TOTAL_MS = 5500;

/**
 * Lluvia de confeti en la paleta del proyecto (celeste, blanco y dorado), hecha solo con CSS.
 * Cubre la pantalla sin bloquear los clics y se avisa sola cuando termina para que quien la use la quite.
 */
@Component({
  selector: 'app-confeti',
  templateUrl: './confeti.component.html',
  styleUrl: './confeti.component.css',
})
export class ConfetiComponent implements OnInit, OnDestroy {
  /** Terminó la animación. */
  readonly terminado = output<void>();

  protected readonly piezas: Pieza[] = Array.from({ length: CANTIDAD }, () => ({
    izquierda: Math.random() * 100,
    demora: Math.random() * 1.2,
    duracion: 2.6 + Math.random() * 1.6,
    tamanio: 6 + Math.random() * 7,
    deriva: (Math.random() - 0.5) * 220,
    giro: 360 + Math.random() * 720,
    color: COLORES[Math.floor(Math.random() * COLORES.length)],
    redonda: Math.random() < 0.3,
  }));

  private temporizador?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.temporizador = setTimeout(() => this.terminado.emit(), DURACION_TOTAL_MS);
  }

  ngOnDestroy(): void {
    clearTimeout(this.temporizador);
  }
}
