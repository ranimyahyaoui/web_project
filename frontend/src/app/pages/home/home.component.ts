import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { shortDate } from '../../core/format';
import { createLoader } from '../../core/loader';
import { IconComponent, IconName } from '../../components/icon.component';
import { ErrorStateComponent, LoadingComponent } from '../../components/states.component';
import { ActivityCardComponent } from '../../components/activity-card/activity-card.component';

@Component({
  selector: 'app-home',
  styleUrl: './home.component.css',
  imports: [
    RouterLink,
    IconComponent,
    ActivityCardComponent,
    LoadingComponent,
    ErrorStateComponent,
  ],
  templateUrl: './home.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  private readonly api = inject(ApiService);
  protected readonly shortDate = shortDate;

  // Une seule requête agrégée pour le premier affichage.
  protected readonly page = createLoader(() => this.api.home());

  protected readonly upcoming = computed(() =>
    (this.page.data()?.activities ?? []).filter((a) => a.status !== 'started'),
  );
  protected readonly featured = computed(() => this.upcoming().find((a) => a.status === 'open'));
  protected readonly stats = computed(() => {
    const stats = this.page.data()?.stats;
    return stats
      ? [
          { value: stats.members, label: 'membres actifs' },
          { value: stats.activities, label: 'activités cette année' },
          { value: stats.poles, label: 'pôles techniques' },
        ]
      : [];
  });

  protected readonly poles: { icon: IconName; name: string; text: string }[] = [
    {
      icon: 'code-xml',
      name: 'Web & pentest',
      text: 'Injections SQL, XSS et contrôle d’accès, sur des applications prévues pour s’entraîner.',
    },
    {
      icon: 'key-round',
      name: 'Cryptographie',
      text: 'Des chiffrements historiques à RSA, et les erreurs qui les rendent cassables.',
    },
    {
      icon: 'search',
      name: 'Forensics & réseau',
      text: 'Analyse de trafic avec Wireshark, investigation numérique et réponse à incident.',
    },
    {
      icon: 'cpu',
      name: 'Reverse & pwn',
      text: 'Assembleur, Ghidra et GDB pour comprendre un binaire, puis l’exploiter.',
    },
  ];

  protected readonly steps = [
    {
      title: 'Créez votre compte',
      text: 'Avec votre adresse universitaire, en moins d’une minute.',
    },
    {
      title: 'Envoyez votre demande',
      text: 'Indiquez vos pôles préférés : le bureau vous répond par e-mail.',
    },
    {
      title: 'Réglez la cotisation et réservez',
      text: 'Une fois membre, réservez vos places et accédez aux cours.',
    },
  ];

  /** Couleur de l'étiquette dans l'en-tête terminal de chaque actualité. */
  protected readonly newsAccents = ['term-green', 'term-blue', 'term-violet'];

  // Réseau de nœuds reliés, motif de fond de la charte.
  protected readonly nodes = [
    [60, 80],
    [210, 190],
    [130, 380],
    [430, 60],
    [560, 250],
    [380, 430],
    [760, 120],
    [900, 330],
    [1080, 90],
    [1180, 400],
  ];
  protected readonly edges = [
    [0, 1],
    [1, 2],
    [1, 3],
    [3, 4],
    [4, 5],
    [4, 6],
    [6, 7],
    [6, 8],
    [7, 9],
    [2, 5],
  ];

  constructor() {
    this.page.load();
  }
}
