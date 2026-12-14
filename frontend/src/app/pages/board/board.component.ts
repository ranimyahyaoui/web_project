import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { BoardMember } from '../../core/models';
import { createLoader } from '../../core/loader';
import { BreadcrumbComponent } from '../../components/breadcrumb.component';
import { IconComponent } from '../../components/icon.component';
import { ErrorStateComponent, LoadingComponent } from '../../components/states.component';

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

  /** Membres regroupés par équipe, dans l'ordre du bureau (l'API les renvoie déjà triés). */
  protected readonly teams = computed(() => {
    const teams: { name: string; members: BoardMember[] }[] = [];
    for (const member of this.board.data() ?? []) {
      const name = member.team || 'Bureau';
      const team = teams.find((t) => t.name === name);
      if (team) team.members.push(member);
      else teams.push({ name, members: [member] });
    }
    return teams;
  });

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
