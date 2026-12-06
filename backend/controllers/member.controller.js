import { randomInt } from 'node:crypto';
import { findActivity, toActivity } from '../lib/activities.js';
import { prisma } from '../lib/prisma.js';
import { publicUser } from '../middlewares/auth.middleware.js';

const PREFIX = { workshop: 'WS', formation: 'FO', evenement: 'EV' };
const ACADEMIC_YEAR = '2026-2027';

async function newCode(tx, type) {
  for (;;) {
    const code = `SC2-${PREFIX[type]}-${randomInt(1000, 10000)}`;
    const exists = await tx.registration.findUnique({
      where: { code },
      select: { id: true },
    });
    if (!exists) return code;
  }
}

/** Erreur métier renvoyée telle quelle au client depuis une transaction. */
class ReservationError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const SEAT_TAKEN = 'Cette place vient d’être prise. Choisissez-en une autre.';

/** Places occupées d'une activité (réservations confirmées). */
async function occupiedSeats(tx, activityId) {
  const rows = await tx.registration.findMany({
    where: { activityId, status: 'CONFIRMED', seat: { not: null } },
    select: { seat: true },
  });
  return new Set(rows.map((row) => row.seat));
}

/** Première place libre, ou null si la salle est pleine. */
function firstFreeSeat(capacity, occupied) {
  for (let seat = 1; seat <= capacity; seat += 1) {
    if (!occupied.has(seat)) return seat;
  }
  return null;
}

/** Vérifie qu'une place demandée existe et qu'elle est libre. */
function checkSeat(seat, capacity, occupied) {
  if (seat > capacity) {
    throw new ReservationError(400, `Cette salle compte ${capacity} places.`);
  }
  if (occupied.has(seat)) throw new ReservationError(409, SEAT_TAKEN);
}

function isSeatConflict(error) {
  const target = error?.meta?.target;
  return (
    error?.code === 'P2002' &&
    (Array.isArray(target) ? target.includes('seat') : String(target).includes('seat'))
  );
}

export const reserve = async (req, res, next) => {
  try {
    const activity = await findActivity(req.params.slug);
    if (!activity)
      return res.status(404).json({ error: 'Activité introuvable.' });
    if (activity.status === 'past' || activity.status === 'started') {
      return res
        .status(409)
        .json({ error: 'Les inscriptions à cette activité sont closes.' });
    }

    const requestedSeat = req.body.seat ?? null;

    // Le calcul des places et la réservation sont faits dans la même transaction.
    const registration = await prisma.$transaction(async (tx) => {
      const occupied = await occupiedSeats(tx, activity.id);
      const taken = await tx.registration.count({
        where: { activityId: activity.id, status: 'CONFIRMED' },
      });

      let status = 'WAITLIST';
      let seat = null;
      if (taken < activity.capacity) {
        status = 'CONFIRMED';
        if (requestedSeat) {
          checkSeat(requestedSeat, activity.capacity, occupied);
          seat = requestedSeat;
        } else {
          seat = firstFreeSeat(activity.capacity, occupied);
        }
      }

      return tx.registration.create({
        data: {
          userId: req.user.id,
          activityId: activity.id,
          code: await newCode(tx, activity.type),
          status,
          seat,
        },
        select: { id: true, code: true, status: true, seat: true },
      });
    });

    return res.status(201).json({
      registration,
      message:
        registration.status === 'CONFIRMED'
          ? `Place n° ${registration.seat} confirmée. Votre code : ${registration.code}`
          : 'Activité complète : vous êtes sur la liste d’attente.',
    });
  } catch (error) {
    if (error instanceof ReservationError) {
      return res.status(error.status).json({ error: error.message });
    }
    if (isSeatConflict(error)) return res.status(409).json({ error: SEAT_TAKEN });
    if (error.code === 'P2002') {
      return res
        .status(409)
        .json({ error: 'Vous avez déjà une place pour cette activité.' });
    }
    return next(error);
  }
};

export const changeSeat = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { seat } = req.body;

    const registration = await prisma.registration.findFirst({
      where: { id, userId: req.user.id },
      include: { activity: true },
    });
    if (!registration)
      return res.status(404).json({ error: 'Réservation introuvable.' });
    if (registration.status !== 'CONFIRMED') {
      return res.status(409).json({
        error: 'Vous pourrez choisir une place dès que votre réservation sera confirmée.',
      });
    }
    const activity = await findActivity(registration.activity.slug);
    if (activity.status === 'past' || activity.status === 'started') {
      return res
        .status(409)
        .json({ error: 'Cette activité a commencé : la place ne peut plus changer.' });
    }
    if (registration.seat === seat) {
      return res.json({ message: `Vous êtes déjà à la place n° ${seat}.` });
    }

    await prisma.$transaction(async (tx) => {
      const occupied = await occupiedSeats(tx, registration.activityId);
      checkSeat(seat, activity.capacity, occupied);
      await tx.registration.update({
        where: { id: registration.id },
        data: { seat },
      });
    });

    return res.json({ message: `Nouvelle place : n° ${seat}.` });
  } catch (error) {
    if (error instanceof ReservationError) {
      return res.status(error.status).json({ error: error.message });
    }
    if (isSeatConflict(error)) return res.status(409).json({ error: SEAT_TAKEN });
    return next(error);
  }
};

export const cancelReservation = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const registration = await prisma.registration.findFirst({
      where: { id, userId: req.user.id },
    });
    if (!registration)
      return res.status(404).json({ error: 'Réservation introuvable.' });

    // La place libérée revient à la première personne de la liste d'attente.
    await prisma.$transaction(async (tx) => {
      await tx.registration.delete({ where: { id: registration.id } });
      if (registration.status !== 'CONFIRMED') return;

      const next = await tx.registration.findFirst({
        where: { activityId: registration.activityId, status: 'WAITLIST' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      });
      if (next) {
        await tx.registration.update({
          where: { id: next.id },
          data: { status: 'CONFIRMED', seat: registration.seat },
        });
      }
    });

    return res.json({ message: 'Réservation annulée.' });
  } catch (error) {
    return next(error);
  }
};

export const dashboard = async (req, res, next) => {
  try {
    const [payment, rows] = await Promise.all([
      prisma.payment.findUnique({
        where: {
          userId_academicYear: {
            userId: req.user.id,
            academicYear: ACADEMIC_YEAR,
          },
        },
        select: { academicYear: true, amount: true, status: true },
      }),
      prisma.registration.findMany({
        where: { userId: req.user.id },
        include: {
          activity: {
            include: {
              _count: {
                select: { registrations: { where: { status: 'CONFIRMED' } } },
              },
            },
          },
        },
        orderBy: { activity: { date: 'asc' } },
      }),
    ]);

    const reservations = rows.map((row) => ({
      id: row.id,
      code: row.code,
      status: row.status,
      seat: row.seat,
      activity: toActivity(row.activity),
    }));
    return res.json({ user: publicUser(req.user), payment, reservations });
  } catch (error) {
    return next(error);
  }
};
