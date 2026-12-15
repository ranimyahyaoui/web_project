import { Router } from 'express';
import * as activityController from '../controllers/activity.controller.js';

const router = Router();

/** Les données publiques changent peu : le navigateur peut les garder 30 secondes. */
const publicCache = (_req, res, next) => {
  res.set('Cache-Control', 'public, max-age=30');
  next();
};

/**
 * Accueil et actualités : le navigateur redemande toujours la page, mais reçoit un simple 304
 * (ETag) si rien n'a changé. Une actualité publiée par le bureau apparaît donc aussitôt.
 */
const revalidate = (_req, res, next) => {
  res.set('Cache-Control', 'no-cache');
  next();
};

router.get('/health', (_req, res) => res.json({ ok: true }));
router.get('/home', revalidate, activityController.home);
router.get('/stats', publicCache, activityController.stats);
router.get('/activities', publicCache, activityController.list);
router.get('/activities/:slug', activityController.detail);
router.get('/board', publicCache, activityController.board);
router.get('/news', revalidate, activityController.news);

export default router;
