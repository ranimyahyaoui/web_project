import { findActivity, listActivities } from '../lib/activities.js';
import { ACADEMIC_YEAR, MEMBERSHIP_FEE } from '../lib/membership.js';
import { prisma } from '../lib/prisma.js';
import { normalize } from '../lib/text.js';

function calculateFillRate(activities) {
  if (activities.length === 0) return 0;

  const totalFillRate = activities.reduce(
    (total, activity) => total + activity.taken / activity.capacity,
    0,
  );
  return Math.round((totalFillRate / activities.length) * 100);
}

export const overview = async (_req, res, next) => {
  try {
    const [students, requests, allActivities, messages, unhandledMessages, news] = await Promise.all([
      // Les membres du bureau ne paient pas de cotisation : seuls les membres sont suivis ici.
      prisma.user.findMany({
        where: { membershipStatus: 'ACTIVE', role: 'MEMBER' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          level: true,
          memberNumber: true,
          createdAt: true,
          payments: {
            where: { academicYear: ACADEMIC_YEAR },
            select: { status: true },
            take: 1,
          },
        },
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      }),
      prisma.user.findMany({
        where: { membershipStatus: 'PENDING' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          level: true,
          poles: true,
          motivation: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      listActivities(),
      // Messages du formulaire de contact : ceux à traiter d'abord, les plus récents en tête.
      prisma.contactMessage.findMany({
        orderBy: [{ handled: 'asc' }, { createdAt: 'desc' }],
        take: 200,
      }),
      prisma.contactMessage.count({ where: { handled: false } }),
      // Actualités de la page d'accueil, les plus récentes en tête.
      prisma.news.findMany({ orderBy: [{ date: 'desc' }, { id: 'desc' }] }),
    ]);

    const normalizedStudents = students.map(({ payments, ...student }) => ({
      ...student,
      paymentStatus: payments[0]?.status ?? 'UNPAID',
    }));
    const upcoming = allActivities.filter(
      (activity) => activity.status !== 'past',
    );
    const paid = normalizedStudents.filter(
      (student) => student.paymentStatus === 'PAID',
    ).length;
    const fillRate = calculateFillRate(upcoming);

    return res.json({
      stats: {
        members: normalizedStudents.length,
        pendingRequests: requests.length,
        paid,
        pending: normalizedStudents.filter(
          (student) => student.paymentStatus === 'PENDING',
        ).length,
        unpaid: normalizedStudents.filter(
          (student) => student.paymentStatus === 'UNPAID',
        ).length,
        paidRate: normalizedStudents.length
          ? Math.round((paid / normalizedStudents.length) * 100)
          : 0,
        fillRate,
        unhandledMessages,
      },
      messages,
      news,
      students: normalizedStudents,
      requests,
      activities: upcoming.map(
        ({ id, slug, title, type, date, startTime, taken, capacity }) => ({
          id,
          slug,
          title,
          type,
          date,
          startTime,
          taken,
          capacity,
        }),
      ),
    });
  } catch (error) {
    return next(error);
  }
};

export const decideAdhesion = async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    const { decision } = req.body;

    // L'adhésion et la création de la première cotisation doivent réussir ensemble.
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findFirst({
        where: { id: userId, membershipStatus: 'PENDING' },
        select: { id: true, firstName: true },
      });
      if (!user) return null;

      if (decision === 'REFUSED') {
        await tx.user.update({
          where: { id: user.id },
          data: { membershipStatus: 'REFUSED' },
        });
      } else {
        await tx.user.update({
          where: { id: user.id },
          data: {
            membershipStatus: 'ACTIVE',
            memberNumber: `SC2-${String(1000 + user.id)}`,
          },
        });
        await tx.payment.upsert({
          where: {
            userId_academicYear: {
              userId: user.id,
              academicYear: ACADEMIC_YEAR,
            },
          },
          create: {
            userId: user.id,
            academicYear: ACADEMIC_YEAR,
            amount: MEMBERSHIP_FEE,
            status: 'PENDING',
          },
          update: {},
        });
      }
      return user;
    });

    if (!result)
      return res
        .status(404)
        .json({ error: 'Demande introuvable ou déjà traitée.' });
    return res.json({
      message:
        decision === 'ACTIVE'
          ? `Adhésion de ${result.firstName} validée.`
          : `Demande de ${result.firstName} refusée.`,
    });
  } catch (error) {
    return next(error);
  }
};

export const setPayment = async (req, res, next) => {
  try {
    const userId = Number(req.params.userId);
    const user = await prisma.user.findFirst({
      where: { id: userId, membershipStatus: 'ACTIVE' },
      select: { id: true, role: true },
    });
    if (!user) return res.status(404).json({ error: 'Membre introuvable.' });
    if (user.role === 'ADMIN') {
      return res
        .status(400)
        .json({ error: 'Les membres du bureau ne paient pas de cotisation.' });
    }

    await prisma.payment.upsert({
      where: {
        userId_academicYear: { userId: user.id, academicYear: ACADEMIC_YEAR },
      },
      create: {
        userId: user.id,
        academicYear: ACADEMIC_YEAR,
        amount: MEMBERSHIP_FEE,
        status: req.body.status,
      },
      update: { status: req.body.status },
    });
    return res.json({ message: 'Statut de cotisation mis à jour.' });
  } catch (error) {
    return next(error);
  }
};

// ---------------------------------------------------------------------------
// Activités : création et modification par le bureau (workshops, formations,
// événements du calendrier).

const slugify = (text) =>
  normalize(text)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'activite';

/** Slug unique : "git-github", puis "git-github-2", "git-github-3"… */
async function uniqueSlug(title, ignoreId) {
  const base = slugify(title);
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const existing = await prisma.activity.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!existing || existing.id === ignoreId) return slug;
  }
}

/** Données du formulaire au format de la base. */
function toRecord(body) {
  const sessions = [...new Set(body.sessions)].sort();
  return {
    type: body.type,
    title: body.title,
    summary: body.summary,
    description: body.description,
    // Pour une formation, la date de l'activité est celle de la première séance.
    date: sessions.length ? sessions[0] : body.date,
    startTime: body.startTime,
    endTime: body.endTime,
    location: body.location,
    capacity: body.capacity,
    pole: body.pole,
    level: body.level,
    duration: body.duration,
    bring: body.bring,
    outcomes: JSON.stringify(body.outcomes),
    sessions: JSON.stringify(sessions),
    agenda: JSON.stringify(
      [...body.agenda].sort((a, b) => a.day - b.day || a.time.localeCompare(b.time)),
    ),
    // Les événements n'ont pas de ressources.
    resources: JSON.stringify(body.type === 'evenement' ? [] : body.resources),
  };
}

export const createActivity = async (req, res, next) => {
  try {
    const data = toRecord(req.body);
    const created = await prisma.activity.create({
      data: { ...data, slug: await uniqueSlug(data.title) },
      select: { slug: true },
    });
    const activity = await findActivity(created.slug);
    return res.status(201).json({
      activity,
      message: `« ${activity.title} » a été ajoutée au calendrier.`,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateActivity = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const current = await prisma.activity.findUnique({
      where: { id },
      select: { id: true, title: true },
    });
    if (!current)
      return res.status(404).json({ error: 'Activité introuvable.' });

    const data = toRecord(req.body);

    // La salle ne peut pas devenir plus petite que les places déjà réservées.
    const minimum = await prisma.registration.count({
      where: { activityId: id, status: 'CONFIRMED' },
    });
    if (data.capacity < minimum) {
      return res.status(400).json({
        error: 'Certains champs sont à corriger.',
        fields: {
          capacity: `${minimum} places sont déjà réservées : la capacité doit être d’au moins ${minimum}.`,
        },
      });
    }

    const slug =
      data.title === current.title ? undefined : await uniqueSlug(data.title, id);
    const updated = await prisma.activity.update({
      where: { id },
      data: { ...data, ...(slug ? { slug } : {}) },
      select: { slug: true },
    });

    // Des places se sont peut-être libérées : la liste d'attente avance.
    await promoteWaitlist(id, data.capacity);

    const activity = await findActivity(updated.slug);
    return res.json({ activity, message: `« ${activity.title} » a été modifiée.` });
  } catch (error) {
    return next(error);
  }
};

/** Confirme les personnes en attente tant qu'il reste des places libres. */
async function promoteWaitlist(activityId, capacity) {
  await prisma.$transaction(async (tx) => {
    const confirmed = await tx.registration.count({
      where: { activityId, status: 'CONFIRMED' },
    });
    const free = capacity - confirmed;
    if (free <= 0) return;

    const waiting = await tx.registration.findMany({
      where: { activityId, status: 'WAITLIST' },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: free,
      select: { id: true },
    });
    await tx.registration.updateMany({
      where: { id: { in: waiting.map((registration) => registration.id) } },
      data: { status: 'CONFIRMED' },
    });
  });
}

export const deleteActivity = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const activity = await prisma.activity.findUnique({
      where: { id },
      select: { id: true, title: true },
    });
    if (!activity)
      return res.status(404).json({ error: 'Activité introuvable.' });

    // Les réservations liées sont supprimées avec l'activité (onDelete: Cascade).
    await prisma.activity.delete({ where: { id } });
    return res.json({ message: `« ${activity.title} » a été supprimée.` });
  } catch (error) {
    return next(error);
  }
};

// ---------------------------------------------------------------------------
// Messages du formulaire de contact.

export const setMessageHandled = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { handled } = req.body;
    const { count } = await prisma.contactMessage.updateMany({
      where: { id },
      data: { handled },
    });
    if (count === 0) return res.status(404).json({ error: 'Message introuvable.' });
    return res.json({
      message: handled ? 'Message marqué comme traité.' : 'Message remis à traiter.',
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteMessage = async (req, res, next) => {
  try {
    const { count } = await prisma.contactMessage.deleteMany({
      where: { id: Number(req.params.id) },
    });
    if (count === 0) return res.status(404).json({ error: 'Message introuvable.' });
    return res.json({ message: 'Message supprimé.' });
  } catch (error) {
    return next(error);
  }
};

// ---------------------------------------------------------------------------
// Actualités de la page d'accueil.

export const createNews = async (req, res, next) => {
  try {
    const news = await prisma.news.create({ data: req.body });
    return res.status(201).json({ message: 'Actualité publiée.', news });
  } catch (error) {
    return next(error);
  }
};

export const updateNews = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { count } = await prisma.news.updateMany({ where: { id }, data: req.body });
    if (count === 0) return res.status(404).json({ error: 'Actualité introuvable.' });
    const news = await prisma.news.findUnique({ where: { id } });
    return res.json({ message: 'Actualité modifiée.', news });
  } catch (error) {
    return next(error);
  }
};

export const deleteNews = async (req, res, next) => {
  try {
    const { count } = await prisma.news.deleteMany({
      where: { id: Number(req.params.id) },
    });
    if (count === 0) return res.status(404).json({ error: 'Actualité introuvable.' });
    return res.json({ message: 'Actualité supprimée.' });
  } catch (error) {
    return next(error);
  }
};
