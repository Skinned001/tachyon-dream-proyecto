import { Router } from 'express';
import { authenticateJWT } from '../../middlewares/auth.middleware.js';
import { createRateLimiter } from '../../middlewares/rate-limit.middleware.js';
import { requireRole } from '../../middlewares/role.middleware.js';
import { MetricasController } from './metricas.controller.js';

const router = Router();
const controller = new MetricasController();

const trackRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
  message: 'Límite de eventos alcanzado temporalmente.',
});

router.post('/track', trackRateLimiter, controller.track);
router.get(
  '/overview',
  authenticateJWT,
  requireRole(['ADMIN', 'EDITOR']),
  controller.overview,
);

export default router;
