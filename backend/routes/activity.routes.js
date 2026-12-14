import { Router } from 'express';
import * as activityController from '../controllers/activity.controller.js';

const router = Router();

/** Les données publiques changent peu : le navigateur peut les garder 30 secondes. */
const publicCache = (_req, res, next) => {
  res.set('Cache-Control', 'public, max-age=30');
  next();
};

router.get('/health', (_req, res) => res.json({ ok: true }));
router.get('/home', publicCache, activityController.home);
router.get('/stats', publicCache, activityController.stats);
router.get('/activities', publicCache, activityController.list);
router.get('/activities/:slug', activityController.detail);
router.get('/board', publicCache, activityController.board);
router.get('/news', publicCache, activityController.news);

export default router;
