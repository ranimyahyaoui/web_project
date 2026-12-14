import { Injectable, signal } from '@angular/core';

export type Theme = 'dark' | 'light';

/** Clé partagée avec le script de démarrage d'index.html, qui applique le thème avant l'affichage. */
export const THEME_KEY = 'sc2.theme';

/** Thème de l'interface : sombre par défaut, clair sur demande. Le choix est mémorisé. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = document.documentElement;
  readonly theme = signal<Theme>(this.root.dataset['theme'] === 'light' ? 'light' : 'dark');

  toggle(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(next);
    this.root.dataset['theme'] = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Stockage indisponible (navigation privée stricte) : le thème vaut pour cette visite.
    }
  }
}
