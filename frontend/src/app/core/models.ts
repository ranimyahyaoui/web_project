// Types des données échangées avec l'API.

export type ActivityType = 'workshop' | 'bootcamp' | 'formation' | 'evenement';
/** open : places libres · full : complet · started : formation en cours · past : terminée */
export type ActivityStatus = 'open' | 'full' | 'started' | 'past';
export type PaymentStatus = 'PAID' | 'PENDING' | 'UNPAID';
export type RegistrationStatus = 'CONFIRMED' | 'WAITLIST';

export interface Activity {
  id: number;
  slug: string;
  type: ActivityType;
  title: string;
  summary: string;
  description: string;
  date: string; // AAAA-MM-JJ
  startTime: string;
  endTime: string;
  location: string;
  capacity: number;
  pole: string;
  level: string;
  duration: string;
  bring: string;
  outcomes: string[];
  sessions: string[];
  agenda: AgendaItem[];
  resources: Resource[];
  taken: number;
  remaining: number;
  status: ActivityStatus;
}

export interface Registration {
  id: number;
  code: string;
  status: RegistrationStatus;
}

export interface ActivityDetail extends Activity {
  myRegistration: Registration | null;
}

/** Un créneau du programme ; day = jour (bootcamp, événement) ou séance (formation), à partir de 1. */
export interface AgendaItem {
  day: number;
  time: string; // "14h00"
  title: string;
  detail: string;
}

/** before : prérequis · during : pendant l'activité · after : pour aller plus loin */
export type ResourceStage = 'before' | 'during' | 'after';

/** Ressource en ligne d'une activité ; url vide pour un support distribué sur place. */
export interface Resource {
  stage: ResourceStage;
  title: string;
  url: string;
  note: string;
}

/** Champs envoyés par le bureau pour créer ou modifier une activité. */
export interface ActivityInput {
  type: ActivityType;
  title: string;
  summary: string;
  description: string;
  date: string;
  startTime: string; // "14h00"
  endTime: string;
  location: string;
  capacity: number;
  pole: string;
  level: string;
  duration: string;
  bring: string;
  outcomes: string[];
  sessions: string[];
  agenda: AgendaItem[];
  resources: Resource[];
}

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: 'MEMBER' | 'ADMIN';
  membershipStatus: 'PENDING' | 'ACTIVE' | 'REFUSED';
  level: string;
  poles: string;
  memberNumber: string | null;
  createdAt: string;
}

export interface Payment {
  academicYear: string;
  amount: number;
  status: PaymentStatus;
}

export interface Reservation extends Registration {
  activity: Activity;
}

export interface Dashboard {
  user: User;
  payment: Payment | null;
  reservations: Reservation[];
}

export interface Stats {
  members: number;
  activities: number;
  poles: number;
}

export interface BoardMember {
  id: number;
  name: string;
  position: string;
  description: string;
  email: string;
  team: string;
  /** Chemin de la photo, vide si le membre n'en a pas. */
  photo: string;
}

export interface News {
  id: number;
  title: string;
  excerpt: string;
  tag: string;
  date: string;
}

/** Données du formulaire d'actualité de l'administrateur. */
export type NewsInput = Omit<News, 'id'>;

export interface Student {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  level: string;
  memberNumber: string | null;
  paymentStatus: PaymentStatus;
}

export interface AdhesionRequest {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  level: string;
  poles: string;
  motivation: string;
  createdAt: string;
}

/** Message reçu par le formulaire de contact. */
export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  handled: boolean;
  createdAt: string;
}

export interface AdminOverview {
  stats: {
    members: number;
    pendingRequests: number;
    paid: number;
    pending: number;
    unpaid: number;
    paidRate: number;
    fillRate: number;
    unhandledMessages: number;
  };
  students: Student[];
  requests: AdhesionRequest[];
  messages: ContactMessage[];
  news: News[];
  activities: Pick<
    Activity,
    'id' | 'slug' | 'title' | 'type' | 'date' | 'startTime' | 'taken' | 'capacity'
  >[];
}

export interface ActivityFilters {
  type?: string;
  pole?: string;
  q?: string;
  available?: string;
  /** "1" : inclure les activités terminées (calendrier). */
  past?: string;
}

export interface AdhesionForm {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  level: string;
  poles: string[];
  motivation: string;
}

export interface ContactForm {
  name: string;
  email: string;
  subject: string;
  message: string;
}

/** Erreur renvoyée par l'API : message lisible et erreurs par champ. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}
