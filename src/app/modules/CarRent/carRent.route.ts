import express from 'express';
import { CarRentController } from './carRent.controller';
import validateRequest from '../../middlewares/validateRequest';
import { CarRentValidation } from './carRent.validation';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';

const router = express.Router();

// User Routes
router.post(
  '/apply',
  auth(UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(CarRentValidation.create),
  CarRentController.applyCarRent,
);

router.get(
  '/my-rentals',
  auth(UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentController.getMyCarRentals,
);

router.patch(
  '/cancel/:id',
  auth(UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentController.cancelCarRentByUser,
);

router.post(
  '/rating',
  auth(UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentController.createRating,
);

// Admin Routes
router.get(
  '/all',
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentController.getAllCarRentals,
);

router.patch(
  '/status/:id',
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(CarRentValidation.updateStatus),
  CarRentController.updateCarRentStatus,
);

router.patch(
  '/admin-cancel/:id',
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  CarRentController.adminCancelCarRent,
);

export const CarRentRoutes = router;
