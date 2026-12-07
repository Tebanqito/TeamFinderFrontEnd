import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConfetiComponent } from './confeti.component';

describe('ConfetiComponent', () => {
  let fixture: ComponentFixture<ConfetiComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ConfetiComponent] }).compileComponents();
    fixture = TestBed.createComponent(ConfetiComponent);
    await fixture.whenStable();
  });

  afterEach(() => vi.useRealTimers());

  it('dibuja las piezas y se oculta a los lectores de pantalla', () => {
    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelectorAll('.pieza').length).toBeGreaterThan(50);
    expect(raiz.querySelector('.confeti')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('avisa que terminó cuando pasa el tiempo de la animación', () => {
    vi.useFakeTimers();
    const otro = TestBed.createComponent(ConfetiComponent);
    let terminado = 0;
    otro.componentInstance.terminado.subscribe(() => terminado++);
    otro.detectChanges();

    vi.advanceTimersByTime(3000);
    expect(terminado).toBe(0);
    vi.advanceTimersByTime(3000);
    expect(terminado).toBe(1);
  });
});
