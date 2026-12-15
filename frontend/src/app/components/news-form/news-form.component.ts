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
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { createFieldErrors } from '../../core/field-errors';
import { toIso } from '../../core/format';
import { ApiError, News } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { IconComponent } from '../icon.component';
import { FieldErrorComponent } from '../states.component';

/** Catégories proposées ; le bureau peut en saisir une autre. */
const TAGS = ['Compétition', 'Formation', 'Vie du club', 'Partenariat', 'Événement'];

/** Formulaire d'ajout ou de modification d'une actualité de l'accueil. */
@Component({
  selector: 'app-news-form',
  imports: [ReactiveFormsModule, IconComponent, FieldErrorComponent],
  templateUrl: './news-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewsFormComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  /** Actualité à modifier ; absente pour une création. */
  readonly news = input<News | null>(null);
  readonly saved = output<News>();
  readonly closed = output<void>();

  protected readonly tags = TAGS;
  protected readonly saving = signal(false);
  protected readonly editing = computed(() => this.news() !== null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: '',
    tag: TAGS[0],
    date: toIso(new Date()),
    excerpt: '',
  });
  protected readonly errors = createFieldErrors(this.form);

  ngOnInit(): void {
    const news = this.news();
    if (news) {
      const { id: _id, ...values } = news;
      this.form.setValue(values);
    }
  }

  protected submit(): void {
    const current = this.news();
    const value = this.form.getRawValue();
    const request = current ? this.api.updateNews(current.id, value) : this.api.createNews(value);

    this.saving.set(true);
    request.subscribe({
      next: ({ message, news }) => {
        this.toast.success(message);
        this.saving.set(false);
        this.saved.emit(news);
      },
      error: (failure: ApiError) => {
        this.errors.set(failure.fields);
        this.toast.error(failure.message);
        this.saving.set(false);
      },
    });
  }
}
