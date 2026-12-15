import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { daysUntil, initials, plural, shortDate, shortTitle } from '../../core/format';
import { createLoader } from '../../core/loader';
import {
  Activity,
  ActivityType,
  AdhesionRequest,
  AdminOverview,
  ApiError,
  ContactMessage,
  News,
  PaymentStatus,
  Student,
} from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AppShellComponent, ShellLink } from '../../components/app-shell.component';
import { ActivityFormComponent } from '../../components/activity-form/activity-form.component';
import { NewsFormComponent } from '../../components/news-form/news-form.component';
import { PaymentBadgeComponent, TypeBadgeComponent } from '../../components/badges.component';
import { IconComponent, IconName } from '../../components/icon.component';
import { ErrorStateComponent, LoadingComponent } from '../../components/states.component';

type MessageFilter = 'todo' | 'done' | 'all';

const BAR: Record<ActivityType, string> = {
  workshop: 'bg-green',
  bootcamp: 'bg-amber',
  formation: 'bg-blue',
  evenement: 'bg-violet',
};

@Component({
  selector: 'app-admin-dashboard',
  styleUrl: './admin-dashboard.component.css',
  imports: [
    RouterLink,
    AppShellComponent,
    ActivityFormComponent,
    NewsFormComponent,
    TypeBadgeComponent,
    IconComponent,
    PaymentBadgeComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  templateUrl: './admin-dashboard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDashboardComponent {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  protected readonly links: ShellLink[] = [
    { fragment: 'indicateurs', label: 'Tableau de bord', icon: 'layout-dashboard' },
    { fragment: 'etudiants', label: 'Étudiants et paiements', icon: 'users' },
    { fragment: 'adhesions', label: 'Adhésions', icon: 'user-plus' },
    { fragment: 'messages', label: 'Messages', icon: 'message-square' },
    { fragment: 'actualites', label: 'Actualités', icon: 'megaphone' },
    { fragment: 'activites', label: 'Activités', icon: 'calendar' },
    { fragment: 'reservations', label: 'Réservations', icon: 'ticket' },
  ];
  protected readonly paymentFilters: { value: PaymentStatus | ''; label: string }[] = [
    { value: '', label: 'Tous' },
    { value: 'PAID', label: 'Payé' },
    { value: 'PENDING', label: 'En attente' },
    { value: 'UNPAID', label: 'Non payé' },
  ];
  protected readonly paymentOptions = this.paymentFilters.slice(1);
  protected readonly messageFilters: { value: MessageFilter; label: string }[] = [
    { value: 'todo', label: 'À traiter' },
    { value: 'done', label: 'Traités' },
    { value: 'all', label: 'Tous' },
  ];
  protected readonly bar = BAR;
  protected readonly initials = initials;
  protected readonly shortTitle = shortTitle;
  protected readonly shortDate = shortDate;

  /** Formulaire d'activité : fermé, création ('new') ou modification d'une activité. */
  protected readonly activityForm = signal<Activity | 'new' | null>(null);
  protected readonly editedActivity = computed(() => {
    const form = this.activityForm();
    return form === 'new' ? null : form;
  });

  /** Formulaire d'actualité : fermé, création ('new') ou modification d'une actualité. */
  protected readonly newsForm = signal<News | 'new' | null>(null);
  protected readonly editedNews = computed(() => {
    const form = this.newsForm();
    return form === 'new' ? null : form;
  });
  /** Nombre d'actualités affichées sur l'accueil (les plus récentes). */
  protected readonly newsOnHome = 3;

  protected readonly overview = createLoader(() => this.api.adminOverview());
  protected readonly paymentFilter = signal<PaymentStatus | ''>('');
  protected readonly search = signal('');
  protected readonly messageFilter = signal<MessageFilter>('todo');

  protected readonly messages = computed(() => {
    const filter = this.messageFilter();
    return (this.overview.data()?.messages ?? []).filter(
      (message) => filter === 'all' || message.handled === (filter === 'done'),
    );
  });

  protected readonly cards = computed<
    { icon: IconName; label: string; value: string | number; detail: string }[]
  >(() => {
    const data = this.overview.data();
    if (!data) return [];
    const { stats } = data;
    return [
      {
        icon: 'users',
        label: 'Membres actifs',
        value: stats.members,
        detail: 'adhésions validées',
      },
      {
        icon: 'user-plus',
        label: 'Demandes à traiter',
        value: stats.pendingRequests,
        detail: 'en attente de décision',
      },
      {
        icon: 'wallet',
        label: 'Cotisations payées',
        value: `${stats.paidRate} %`,
        detail: `${stats.paid} payées, ${stats.pending} en attente, ${stats.unpaid} non payées`,
      },
      {
        icon: 'ticket',
        label: 'Remplissage moyen',
        value: `${stats.fillRate} %`,
        detail: `sur ${plural(data.activities.length, 'activité', 'activités')} à venir`,
      },
    ];
  });

  // Filtrage côté navigateur : la liste est déjà chargée, la réponse est immédiate.
  protected readonly students = computed(() => {
    const needle = this.search().trim().toLowerCase();
    const status = this.paymentFilter();
    return (this.overview.data()?.students ?? []).filter(
      (s) =>
        (!status || s.paymentStatus === status) &&
        (!needle || `${s.firstName} ${s.lastName} ${s.email}`.toLowerCase().includes(needle)),
    );
  });
  protected readonly studentCount = computed(() =>
    plural(this.students().length, 'étudiant', 'étudiants'),
  );

  constructor() {
    this.overview.load();
  }

  /** "il y a 3 jours" */
  protected age(item: { createdAt: string }): string {
    const days = -daysUntil(item.createdAt);
    return days <= 0 ? 'aujourd’hui' : `il y a ${plural(days, 'jour', 'jours')}`;
  }

  protected decide(request: AdhesionRequest, decision: 'ACTIVE' | 'REFUSED'): void {
    this.run(this.api.decideAdhesion(request.id, decision));
  }

  protected setPayment(student: Student, status: string): void {
    this.run(this.api.setPayment(student.id, status as PaymentStatus));
  }

  protected newActivity(): void {
    this.activityForm.set('new');
  }

  /** Charge l'activité complète avant d'ouvrir le formulaire. */
  protected editActivity(item: AdminOverview['activities'][number]): void {
    this.api.activity(item.slug).subscribe({
      next: (activity) => this.activityForm.set(activity),
      error: (failure: ApiError) => this.toast.error(failure.message),
    });
  }

  protected deleteActivity(item: AdminOverview['activities'][number]): void {
    const warning = item.taken
      ? ` Les ${plural(item.taken, 'réservation', 'réservations')} seront annulées.`
      : '';
    if (!confirm(`Supprimer « ${item.title} » ?${warning}`)) return;
    this.run(this.api.deleteActivity(item.id));
  }

  /** Lien « Répondre » : ouvre la messagerie avec l'adresse et le sujet déjà remplis. */
  protected replyLink(message: ContactMessage): string {
    return `mailto:${message.email}?subject=${encodeURIComponent(`Re : ${message.subject}`)}`;
  }

  protected toggleHandled(message: ContactMessage): void {
    this.run(this.api.setMessageHandled(message.id, !message.handled));
  }

  protected deleteMessage(message: ContactMessage): void {
    if (!confirm(`Supprimer le message de ${message.name} ?`)) return;
    this.run(this.api.deleteMessage(message.id));
  }

  protected deleteNews(news: News): void {
    if (!confirm(`Supprimer l’actualité « ${news.title} » ?`)) return;
    this.run(this.api.deleteNews(news.id));
  }

  protected newsSaved(): void {
    this.newsForm.set(null);
    this.overview.load();
  }

  protected activitySaved(): void {
    this.activityForm.set(null);
    this.overview.load();
  }

  private run(action: Observable<{ message: string }>): void {
    action.subscribe({
      next: ({ message }) => {
        this.toast.success(message);
        this.overview.load();
      },
      error: (failure: ApiError) => this.toast.error(failure.message),
    });
  }
}
