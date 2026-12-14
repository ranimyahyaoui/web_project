import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ThemeService } from '../core/theme.service';
import { IconComponent } from './icon.component';

/** Bouton qui bascule entre le thème sombre et le thème clair. */
@Component({
  selector: 'app-theme-toggle',
  imports: [IconComponent],
  template: `
    <button
      type="button"
      class="theme-toggle"
      [attr.aria-label]="label()"
      [attr.title]="label()"
      (click)="themes.toggle()"
    >
      <app-icon [name]="themes.theme() === 'dark' ? 'sun' : 'moon'" [size]="18" />
    </button>
  `,
  styles: `
    .theme-toggle {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border: 1px solid var(--line);
      border-radius: 12px;
      background: var(--surface);
      color: var(--muted);
      transition:
        color 0.15s,
        border-color 0.15s,
        box-shadow 0.2s;
    }
    .theme-toggle:hover {
      color: var(--green-ink);
      border-color: color-mix(in srgb, var(--green) 55%, var(--line));
      box-shadow: 0 0 0 4px color-mix(in srgb, var(--green) 14%, transparent);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeToggleComponent {
  protected readonly themes = inject(ThemeService);
  protected readonly label = computed(() =>
    this.themes.theme() === 'dark' ? 'Passer au thème clair' : 'Passer au thème sombre',
  );
}
