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
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { createFieldErrors } from '../../core/field-errors';
import {
  PLACES_BY_TYPE,
  POLES,
  TYPE_LABELS,
  fromTimeInput,
  toIso,
  toTimeInput,
} from '../../core/format';
import {
  Activity,
  ActivityInput,
  ActivityType,
  AgendaItem,
  ApiError,
  Resource,
  ResourceStage,
} from '../../core/models';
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
 * Programme saisi une ligne par créneau : "14h00 | Titre | Détail facultatif".
 * "J2 09h00 | …" (ou "S3 …" pour une séance) place le créneau sur un autre jour.
 */
const parseAgenda = (text: string): AgendaItem[] =>
  lines(text).map((line) => {
    const match = line.match(/^(?:[JS](\d+)\s+)?(\S+)\s*\|\s*([^|]*?)\s*(?:\|\s*(.*))?$/i);
    if (!match) return { day: 1, time: line, title: '', detail: '' };
    const [, day, time, title, detail] = match;
    return { day: Number(day ?? 1), time, title, detail: detail?.trim() ?? '' };
  });

const formatAgenda = (agenda: AgendaItem[], type: ActivityType) => {
  const prefix = type === 'formation' ? 'S' : 'J';
  const multi = agenda.some((item) => item.day > 1);
  return agenda
    .map(
      (item) =>
        `${multi ? `${prefix}${item.day} ` : ''}${item.time} | ${item.title}` +
        (item.detail ? ` | ${item.detail}` : ''),
    )
    .join('\n');
};

/** Ressources saisies une par ligne : "Titre | https://lien | note", le lien est facultatif. */
const parseResources = (text: string, stage: ResourceStage): Resource[] =>
  lines(text).map((line) => {
    const [title = '', url = '', ...note] = line.split('|').map((part) => part.trim());
    return { stage, title, url, note: note.join(' | ') };
  });

const formatResources = (resources: Resource[], stage: ResourceStage) =>
  resources
    .filter((resource) => resource.stage === stage)
    .map((r) => [r.title, r.url, r.note].join(' | ').replace(/( \| )+$/, ''))
    .join('\n');

/** "2027-02-06" devient "2027-02-07". */
const nextDay = (iso: string) => {
  const [year, month, day] = iso.split('-').map(Number);
  return toIso(new Date(year, month - 1, day + 1));
};

/**
 * Formulaire du bureau pour ajouter ou modifier une activité
 * (workshop, bootcamp, formation ou événement du calendrier).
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
    location: PLACES_BY_TYPE.workshop[0],
    capacity: 30,
    pole: POLES[0],
    level: 'Tous niveaux',
    duration: '',
    bring: '',
    outcomes: '',
    sessions: '',
    agenda: '',
    resourcesBefore: '',
    resourcesDuring: '',
    resourcesAfter: '',
    twoDays: false,
  });
  protected readonly errors = createFieldErrors(this.form);
  private readonly selectedType = toSignal(this.form.controls.type.valueChanges, {
    initialValue: this.form.controls.type.value,
  });
  /** Les séances ne concernent que les formations. */
  protected readonly isFormation = computed(() => this.selectedType() === 'formation');
  /** Les événements n'ont pas de ressources. */
  protected readonly hasResources = computed(() => this.selectedType() !== 'evenement');
  protected readonly resourceFields = [
    { control: 'resourcesBefore', label: 'Ressources avant : prérequis' },
    { control: 'resourcesDuring', label: 'Ressources pendant l’activité' },
    { control: 'resourcesAfter', label: 'Ressources après : pour aller plus loin' },
  ] as const;
  /** Lieux proposés pour le type choisi. */
  protected readonly places = computed(() => PLACES_BY_TYPE[this.selectedType()]);
  /** Un bootcamp ou un événement dure une journée, ou deux jours qui se suivent. */
  protected readonly canSpanTwoDays = computed(() =>
    ['bootcamp', 'evenement'].includes(this.selectedType()),
  );

  constructor() {
    // Changer de type garde le lieu s'il reste permis, sinon propose le premier lieu possible.
    this.form.controls.type.valueChanges.pipe(takeUntilDestroyed()).subscribe((type) => {
      const location = this.form.controls.location;
      if (!PLACES_BY_TYPE[type].includes(location.value)) {
        location.setValue(PLACES_BY_TYPE[type][0]);
      }
    });
  }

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
        sessions: activity.type === 'formation' ? activity.sessions.join('\n') : '',
        agenda: formatAgenda(activity.agenda, activity.type),
        resourcesBefore: formatResources(activity.resources, 'before'),
        resourcesDuring: formatResources(activity.resources, 'during'),
        resourcesAfter: formatResources(activity.resources, 'after'),
        twoDays: activity.type !== 'formation' && activity.sessions.length === 2,
      });
    } else {
      this.form.patchValue({ type: this.type(), date: this.date() ?? toIso(new Date()) });
    }
  }

  protected submit(): void {
    const { twoDays, resourcesBefore, resourcesDuring, resourcesAfter, ...value } =
      this.form.getRawValue();
    const payload: ActivityInput = {
      ...value,
      capacity: Number(value.capacity),
      startTime: fromTimeInput(value.startTime),
      endTime: fromTimeInput(value.endTime),
      outcomes: lines(value.outcomes),
      agenda: parseAgenda(value.agenda),
      resources:
        value.type === 'evenement'
          ? []
          : [
              ...parseResources(resourcesBefore, 'before'),
              ...parseResources(resourcesDuring, 'during'),
              ...parseResources(resourcesAfter, 'after'),
            ],
      sessions:
        value.type === 'formation'
          ? lines(value.sessions)
          : (value.type === 'bootcamp' || value.type === 'evenement') && twoDays
            ? [value.date, nextDay(value.date)]
            : [],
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
