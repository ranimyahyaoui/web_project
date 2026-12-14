import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { BoardMember } from '../../core/models';
import { createLoader } from '../../core/loader';
import { BreadcrumbComponent } from '../../components/breadcrumb.component';
import { IconComponent } from '../../components/icon.component';
import { ErrorStateComponent, LoadingComponent } from '../../components/states.component';

const TECHNICAL_TEAM = 'Équipe technique';

@Component({
  selector: 'app-board',
  styleUrl: './board.component.css',
  imports: [BreadcrumbComponent, IconComponent, LoadingComponent, ErrorStateComponent],
  templateUrl: './board.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BoardComponent {
  private readonly api = inject(ApiService);
  protected readonly board = createLoader(() => this.api.board());
  protected readonly gradients = ['gradient-d', 'gradient-b', 'gradient-c', 'gradient-a'];

  /** Deux sections : le bureau exécutif (direction et autres équipes) puis l'équipe technique. */
  protected readonly teams = computed(() => {
    const members = this.board.data() ?? [];
    const isTechnical = (member: BoardMember) => member.team === TECHNICAL_TEAM;
    return [
      { name: 'Bureau exécutif', members: members.filter((m) => !isTechnical(m)) },
      { name: TECHNICAL_TEAM, members: members.filter(isTechnical) },
    ].filter((section) => section.members.length);
  });

  /** "Responsable design · Équipe communauté" ; la direction et l'équipe technique n'ont que leur rôle. */
  protected roleOf(member: BoardMember): string {
    return member.team && member.team !== 'Direction' && member.team !== TECHNICAL_TEAM
      ? `${member.position} · ${member.team}`
      : member.position;
  }

  constructor() {
    this.board.load();
  }

  /** "Amine Gharbi" devient "AG". */
  protected initialsOf(name: string): string {
    return name
      .split(' ')
      .map((part) => part[0])
      .slice(0, 2)
      .join('');
  }
}
