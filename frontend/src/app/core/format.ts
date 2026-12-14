// Mise en forme des dates et des libellés, en français.

/** Convertit "AAAA-MM-JJ" en date locale (sans décalage de fuseau). */
export function parseDate(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function toIso(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Sam. 21 novembre" */
export function shortDate(iso: string): string {
  return capitalize(
    parseDate(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' }),
  );
}

/** "Samedi 21 novembre 2026" */
export function longDate(iso: string): string {
  return capitalize(
    parseDate(iso).toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  );
}

/**
 * Date d'une activité ; un bootcamp ou un événement sur deux jours affiche les deux :
 * "Samedi 14 novembre 2026 et dimanche 15 novembre 2026".
 */
export function activityDates(
  activity: { type: string; date: string; sessions: string[] },
  format: (iso: string) => string = longDate,
): string {
  const [first, second] = activity.sessions;
  return activity.type !== 'formation' && activity.sessions.length === 2
    ? `${format(first)} et ${format(second).toLowerCase()}`
    : format(activity.date);
}

/** "Novembre 2026" */
export function monthLabel(date: Date): string {
  return capitalize(date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }));
}

/** Nombre de jours entre aujourd'hui et la date donnée. */
export function daysUntil(iso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parseDate(iso).getTime() - today.getTime()) / 86_400_000);
}

export const initials = (firstName: string, lastName: string) =>
  `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase();

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** "Pentest web : les failles essentielles (5 séances)" devient "Pentest web : les failles essentielles". */
export const shortTitle = (title: string) => title.split(' (')[0];

/** "14h00" (format de l'API) devient "14:00" (champ <input type="time">). */
export const toTimeInput = (time: string) => time.replace('h', ':');
/** "14:00" devient "14h00". */
export const fromTimeInput = (time: string) => time.replace(':', 'h');

export const TYPE_LABELS: Record<'workshop' | 'bootcamp' | 'formation' | 'evenement', string> = {
  workshop: 'Workshop',
  bootcamp: 'Bootcamp',
  formation: 'Formation',
  evenement: 'Événement',
};

/** Les seuls lieux auxquels le club a accès, selon le type d'activité. */
const AMPHIS = ['Amphi Ibn Al-Haytham', 'Amphi Al-Khawarizmi', 'Amphi Ibn Rochd'];
export const PLACES_BY_TYPE: Record<'workshop' | 'bootcamp' | 'formation' | 'evenement', string[]> = {
  workshop: [...AMPHIS, 'Salle B315', 'Salle A301'],
  bootcamp: AMPHIS,
  formation: AMPHIS,
  evenement: ['Bibliothèque', ...AMPHIS],
};

export const POLES =['Web & pentest', 'Cryptographie', 'Forensics & réseau', 'Reverse & pwn'];
export const LEVELS = [
  '1re année Tronc commun',
  '2e année Télécom',
  '2e année Informatique',
  '3e année Télécom',
  '3e année Réseaux',
];
