import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Jauge de places : une barre de remplissage, le texte donne le chiffre exact. */
@Component({
  selector: 'app-places-gauge',
  styleUrl: './places-gauge.component.css',
  template: `
    <div class="h-[7px] w-[150px] overflow-hidden rounded-full bg-line" aria-hidden="true">
      <div class="h-full rounded-full bg-ink" [style.width.%]="(taken() / capacity()) * 100"></div>
    </div>
    <p class="mt-2 text-[13px] text-muted">
      @if (remaining() === 0) {
        <strong class="font-semibold text-ink">Complet</strong>, {{ capacity() }} places
      } @else {
        <strong class="font-semibold text-ink">{{ remaining() }}</strong>
        {{ remaining() > 1 ? 'places restantes' : 'place restante' }} sur {{ capacity() }}
      }
    </p>
  `,
  host: { class: 'block min-w-0' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlacesGaugeComponent {
  readonly taken = input.required<number>();
  readonly capacity = input.required<number>();

  protected readonly remaining = computed(() => Math.max(this.capacity() - this.taken(), 0));
}
