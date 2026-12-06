import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

type SeatState = 'free' | 'taken' | 'mine' | 'selected';

interface Seat {
  number: number;
  state: SeatState;
}

/**
 * Plan de salle : places réservées, places libres, la place du membre en vert.
 * En mode sélection (`selectable`), le membre clique sur une place libre pour la choisir.
 */
@Component({
  selector: 'app-seat-map',
  styleUrl: './seat-map.component.css',
  template: `
    <p class="mb-2 border-b border-line pb-1 text-center text-xs text-faint" aria-hidden="true">
      {{ capacity() > 60 ? 'Scène' : 'Tableau' }}
    </p>
    @if (selectable()) {
      <div
        class="seat-grid"
        [class.seat-grid-dense]="dense()"
        role="group"
        aria-label="Choisissez votre place"
      >
        @for (seat of seats(); track seat.number) {
          <button
            type="button"
            class="seat-lg"
            [class.seat-taken]="seat.state === 'taken'"
            [class.seat-mine]="seat.state === 'mine'"
            [class.seat-selected]="seat.state === 'selected'"
            [disabled]="seat.state === 'taken'"
            [attr.aria-pressed]="seat.state === 'selected'"
            [attr.aria-label]="seatLabel(seat)"
            [title]="seatLabel(seat)"
            (click)="seatSelect.emit(seat.number)"
          >
            @if (!dense()) {
              <span class="seat-number">{{ seat.number }}</span>
            }
          </button>
        }
      </div>
    } @else {
      <div class="seat-grid" [class.seat-grid-dense]="dense()" role="img" [attr.aria-label]="label()">
        @for (seat of seats(); track seat.number) {
          <span
            class="seat-lg"
            [class.seat-taken]="seat.state === 'taken'"
            [class.seat-mine]="seat.state === 'mine'"
            [title]="seatLabel(seat)"
          ></span>
        }
      </div>
    }
    <ul class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
      <li class="flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-[3px] bg-ink"></span>Réservée
      </li>
      <li class="flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-[3px] bg-surface-2 ring-1 ring-line"></span>Disponible
      </li>
      @if (selected()) {
        <li class="flex items-center gap-1.5">
          <span class="legend-selected h-2.5 w-2.5 rounded-[3px]"></span>Place choisie
        </li>
      }
      @if (mySeat()) {
        <li class="flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-[3px] bg-green"></span>Votre place
        </li>
      }
    </ul>
  `,
  host: { class: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatMapComponent {
  readonly capacity = input.required<number>();
  /** Numéros des places réservées (dont celle du membre). */
  readonly takenSeats = input<number[]>([]);
  /** Place actuelle du membre, si sa réservation est confirmée. */
  readonly mySeat = input<number | null>(null);
  /** Place choisie mais pas encore validée. */
  readonly selected = input<number | null>(null);
  readonly selectable = input(false);
  readonly seatSelect = output<number>();

  /** Grandes salles : 15 places par rangée, sans numéro affiché. */
  protected readonly dense = computed(() => this.capacity() > 60);

  protected readonly label = computed(
    () => `Plan de salle : ${this.takenSeats().length} places réservées sur ${this.capacity()}`,
  );

  protected readonly seats = computed<Seat[]>(() => {
    const taken = new Set(this.takenSeats());
    const mine = this.mySeat();
    const selected = this.selected();
    return Array.from({ length: this.capacity() }, (_, index) => {
      const number = index + 1;
      let state: SeatState = 'free';
      if (number === selected) state = 'selected';
      else if (number === mine) state = 'mine';
      else if (taken.has(number)) state = 'taken';
      return { number, state };
    });
  });

  protected seatLabel(seat: Seat): string {
    const states: Record<SeatState, string> = {
      free: 'libre',
      taken: 'réservée',
      mine: 'votre place',
      selected: 'choisie',
    };
    return `Place ${seat.number}, ${states[seat.state]}`;
  }
}
