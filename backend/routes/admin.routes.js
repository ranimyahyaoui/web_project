import { Router } from 'express';
import { z } from 'zod';
import * as adminController from '../controllers/admin.controller.js';
import { PLACES_BY_TYPE } from '../lib/places.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date au format AAAA-MM-JJ.');
const daysBetween = (from, to) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const time = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3])h[0-5]\d$/, 'Heure au format 14h00.');

const activitySchema = z
  .object({
    type: z.enum(['workshop', 'bootcamp', 'formation', 'evenement'], {
      errorMap: () => ({ message: 'Choisissez un type d’activité.' }),
    }),
    title: z.string().trim().min(3, 'Indiquez un titre (3 caractères au moins).').max(120),
    summary: z.string().trim().min(10, 'Résumez l’activité en une phrase.').max(200),
    description: z
      .string()
      .trim()
      .min(20, 'Décrivez l’activité (20 caractères au moins).')
      .max(3000),
    date: isoDate,
    startTime: time,
    endTime: time,
    location: z.string().trim().min(2, 'Indiquez le lieu.').max(120),
    capacity: z
      .number({ invalid_type_error: 'Indiquez un nombre de places.' })
      .int('Nombre entier de places.')
      .min(1, 'Au moins une place.')
      .max(500, '500 places au plus.'),
    pole: z.string().trim().min(2, 'Choisissez un pôle.'),
    level: z.string().trim().max(60).default('Tous niveaux'),
    duration: z.string().trim().max(60).default(''),
    bring: z.string().trim().max(120).default(''),
    outcomes: z.array(z.string().trim().min(1).max(160)).max(12).default([]),
    sessions: z.array(isoDate).max(30).default([]),
    agenda: z
      .array(
        z.object({
          day: z.number().int().min(1).default(1),
          time: z
            .string()
            .regex(/^([01]\d|2[0-3])h[0-5]\d$/, 'Programme : une ligne par créneau, « 14h00 | Titre | Détail ».'),
          title: z.string().trim().min(2, 'Programme : chaque créneau a un titre.').max(120),
          detail: z.string().trim().max(300).default(''),
        }),
      )
      .max(40)
      .default([]),
    resources: z
      .array(
        z.object({
          stage: z.enum(['before', 'during', 'after']),
          title: z.string().trim().min(2, 'Ressources : chaque ligne a un titre.').max(120),
          url: z
            .string()
            .trim()
            .regex(/^(https?:\/\/\S+)?$/, 'Ressources : le lien doit commencer par https://.')
            .default(''),
          note: z.string().trim().max(200).default(''),
        }),
      )
      .max(30)
      .default([]),
  })
  .refine((activity) => activity.startTime < activity.endTime, {
    path: ['endTime'],
    message: 'L’heure de fin doit suivre l’heure de début.',
  })
  // Un workshop tient en une séance ; un bootcamp ou un événement dure une
  // journée, ou deux jours qui se suivent.
  .refine(
    ({ type, sessions }) =>
      type === 'formation' ||
      sessions.length === 0 ||
      (type !== 'workshop' &&
        sessions.length === 2 &&
        daysBetween(...[...sessions].sort()) === 1),
    {
      path: ['sessions'],
      message: 'Une journée, ou deux jours consécutifs au plus.',
    },
  )
  .refine(({ type, location }) => PLACES_BY_TYPE[type].includes(location), {
    path: ['location'],
    message: 'Choisissez un lieu disponible pour ce type d’activité.',
  })
  // Chaque créneau du programme tombe sur un jour ou une séance qui existe.
  .refine(
    ({ agenda, sessions }) =>
      agenda.every((item) => item.day <= Math.max(sessions.length, 1)),
    {
      path: ['agenda'],
      message: 'Programme : un créneau renvoie à un jour ou une séance qui n’existe pas.',
    },
  )
  // Une formation se déroule en plusieurs séances.
  .refine(({ type, sessions }) => type !== 'formation' || sessions.length >= 2, {
    path: ['sessions'],
    message: 'Une formation compte au moins deux séances.',
  });

const router = Router();
const decisionSchema = z.object({ decision: z.enum(['ACTIVE', 'REFUSED']) });
const paymentSchema = z.object({
  status: z.enum(['PAID', 'PENDING', 'UNPAID']),
});
const messageSchema = z.object({ handled: z.boolean() });
const newsSchema = z.object({
  title: z.string().trim().min(5, 'Indiquez un titre (5 caractères au moins).').max(120),
  excerpt: z
    .string()
    .trim()
    .min(10, 'Résumez l’actualité en une phrase (10 caractères au moins).')
    .max(240, '240 caractères au plus.'),
  tag: z.string().trim().min(2, 'Choisissez une catégorie.').max(30, '30 caractères au plus.'),
  date: isoDate,
});

router.use(requireAdmin);
router.get('/overview', adminController.overview);
router.patch(
  '/adhesions/:id',
  validate(decisionSchema),
  adminController.decideAdhesion,
);
router.patch(
  '/payments/:userId',
  validate(paymentSchema),
  adminController.setPayment,
);

router.post('/activities', validate(activitySchema), adminController.createActivity);
router.put(
  '/activities/:id',
  validate(activitySchema),
  adminController.updateActivity,
);
router.delete('/activities/:id', adminController.deleteActivity);

router.patch('/messages/:id', validate(messageSchema), adminController.setMessageHandled);
router.delete('/messages/:id', adminController.deleteMessage);

router.post('/news', validate(newsSchema), adminController.createNews);
router.put('/news/:id', validate(newsSchema), adminController.updateNews);
router.delete('/news/:id', adminController.deleteNews);

export default router;
