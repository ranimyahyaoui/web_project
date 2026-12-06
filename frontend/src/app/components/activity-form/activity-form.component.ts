import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { createFieldErrors } from '../../core/field-errors';
import { POLES, TYPE_LABELS, fromTimeInput, toIso, toTimeInput } from '../../core/format';
import { Activity, ActivityInput, ActivityType, ApiError } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../icon.component';
import { FieldErrorComponent } from '../states.component';

/** Une valeur par ligne, lignes vides ignorées. */
const lines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/**
 * Formulaire du bureau pour ajouter ou modifier une activité
 * (workshop, formation ou événement du calendrier).
 *
 *   <app-activity-form [activity]="enCours" (saved)="recharger()" (closed)="fermer()" />
 */
@Component({
  selector: 'app-activity-form',
  styleUrl: './activity-form.component.css',
  imports: [ReactiveFormsModule, IconComponent, FieldErrorComponent],
  templateUrl: './activity-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityFormComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  /** Activité à modifier ; absente pour une création. */
  readonly activity = input<Activity | null>(null);
  /** Date proposée pour une nouvelle activité (jour sélectionné dans le calendrier). */
  readonly date = input<string | null>(null);
  /** Type proposé pour une nouvelle activité. */
  readonly type = input<ActivityType>('workshop');

  readonly saved = output<Activity>();
  readonly closed = output<void>();

  protected readonly types = Object.entries(TYPE_LABELS) as [ActivityType, string][];
  protected readonly poles = POLES;
  protected readonly saving = signal(false);
  protected readonly editing = computed(() => this.activity() !== null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    type: 'workshop' as ActivityType,
    title: '',
    summary: '',
    description: '',
    date: toIso(new Date()),
    startTime: '14:00',
    endTime: '17:00',
    location: '',
    capacity: 30,
    pole: POLES[0],
    level: 'Tous niveaux',
    duration: '',
    bring: '',
    outcomes: '',
    sessions: '',
  });
  protected readonly errors = createFieldErrors(this.form);
  private readonly selectedType = toSignal(this.form.controls.type.valueChanges, {
    initialValue: this.form.controls.type.value,
  });
  /** Les séances ne concernent que les formations. */
  protected readonly isFormation = computed(() => this.selectedType() === 'formation');

  ngOnInit(): void {
    const activity = this.activity();
    if (activity) {
      this.form.setValue({
        type: activity.type,
        title: activity.title,
        summary: activity.summary,
        description: activity.description,
        date: activity.date,
        startTime: toTimeInput(activity.startTime),
        endTime: toTimeInput(activity.endTime),
        location: activity.location,
        capacity: activity.capacity,
        pole: activity.pole,
        level: activity.level,
        duration: activity.duration,
        bring: activity.bring,
        outcomes: activity.outcomes.join('\n'),
        sessions: activity.sessions.join('\n'),
      });
    } else {
      this.form.patchValue({ type: this.type(), date: this.date() ?? toIso(new Date()) });
    }
  }

  protected submit(): void {
    const value = this.form.getRawValue();
    const payload: ActivityInput = {
      ...value,
      capacity: Number(value.capacity),
      startTime: fromTimeInput(value.startTime),
      endTime: fromTimeInput(value.endTime),
      outcomes: lines(value.outcomes),
      sessions: value.type === 'formation' ? lines(value.sessions) : [],
    };
    const current = this.activity();
    const request = current
      ? this.api.updateActivity(current.id, payload)
      : this.api.createActivity(payload);

    this.saving.set(true);
    request.subscribe({
      next: ({ message, activity }) => {
        this.toast.success(message);
        this.saving.set(false);
        this.saved.emit(activity);
      },
      error: (failure: ApiError) => {
        this.errors.set(failure.fields);
        this.toast.error(failure.message);
        this.saving.set(false);
      },
    });
  }
}
