import { Router } from 'express';
import { uploadCredential, uploadProfileImage } from '../../config/multer.js';
import { authenticateJWT } from '../../middlewares/auth.middleware.js';
import { createRateLimiter } from '../../middlewares/rate-limit.middleware.js';
import { AuthController } from './auth.controller.js';

const router = Router();
const authController = new AuthController();

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
  message: 'Demasiados intentos de inicio de sesión desde esta red. Espere unos minutos e intente nuevamente.',
});

const registerRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Demasiadas solicitudes de registro desde esta red. Espere unos minutos e intente nuevamente.',
});

const forgotPasswordRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  message: 'Demasiadas solicitudes de restablecimiento desde esta red. Espere unos minutos e intente nuevamente.',
});

router.post('/register', registerRateLimiter, uploadCredential.single('credencial'), authController.register);
router.post('/login', loginRateLimiter, authController.login);
router.post('/forgot-password', forgotPasswordRateLimiter, authController.forgotPassword);
router.post('/logout', authController.logout);
router.get('/me', authenticateJWT, authController.me);
router.get('/verify', authenticateJWT, authController.verify);
router.post('/change-password', authenticateJWT, authController.changePassword);
router.put(
  '/profile',
  authenticateJWT,
  uploadProfileImage.single('avatar'),
  authController.updateProfile,
);

export default router;
