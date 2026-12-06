import { Router } from 'express';
import { z } from 'zod';
import * as memberController from '../controllers/member.controller.js';
import { requireMember } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';

const seatNumber = z
  .number({ invalid_type_error: 'Choisissez une place.' })
  .int('Choisissez une place.')
  .min(1, 'Choisissez une place.');

// La place est facultative : sans choix, la première place libre est attribuée.
const reserveSchema = z.object({ seat: seatNumber.optional() });
const seatSchema = z.object({ seat: seatNumber });

const router = Router();

router.post(
  '/activities/:slug/reservations',
  requireMember,
  validate(reserveSchema),
  memberController.reserve,
);
router.patch(
  '/me/reservations/:id/seat',
  requireMember,
  validate(seatSchema),
  memberController.changeSeat,
);
router.delete(
  '/me/reservations/:id',
  requireMember,
  memberController.cancelReservation,
);
router.get('/me/dashboard', requireMember, memberController.dashboard);

export default router;
