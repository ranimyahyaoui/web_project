import { Router } from 'express';
import { z } from 'zod';
import * as adminController from '../controllers/admin.controller.js';
import { requireAdmin } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date au format AAAA-MM-JJ.');
const time = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3])h[0-5]\d$/, 'Heure au format 14h00.');

const activitySchema = z
  .object({
    type: z.enum(['workshop', 'formation', 'evenement'], {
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
  })
  .refine((activity) => activity.startTime < activity.endTime, {
    path: ['endTime'],
    message: 'L’heure de fin doit suivre l’heure de début.',
  });

const router = Router();
const decisionSchema = z.object({ decision: z.enum(['ACTIVE', 'REFUSED']) });
const paymentSchema = z.object({
  status: z.enum(['PAID', 'PENDING', 'UNPAID']),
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

export default router;
