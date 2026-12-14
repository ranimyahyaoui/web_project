import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  Router,
  UrlTree,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withViewTransitions,
} from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';

/** Chemin de la page, sans les paramètres de requête ni l'ancre : "/activites". */
const pagePath = (url: UrlTree) =>
  (url.root.children['primary']?.segments ?? []).map((segment) => segment.path).join('/');

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Les paramètres de route (:slug) et de requête arrivent comme entrées des composants.
      withComponentInputBinding(),
      // Chaque nouvelle page s'affiche depuis le haut ; les ancres (#section) fonctionnent.
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      // Fondu entre les pages (API View Transitions du navigateur, styles dans styles.css).
      // Pas de fondu quand seule l'ancre (#section) ou les filtres (?type=…) changent.
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition }) => {
          const navigation = inject(Router).currentNavigation();
          const from = navigation?.previousNavigation?.finalUrl;
          const to = navigation?.finalUrl;
          if (from && to && pagePath(from) === pagePath(to)) transition.skipTransition();
        },
      }),
    ),
    provideHttpClient(withInterceptors([authInterceptor])),
  ],
};
