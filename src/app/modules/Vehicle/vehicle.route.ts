import express from 'express';
import { VehicleController } from './vehicle.controller';
import validateRequest from '../../middlewares/validateRequest';
import { VehicleValidation } from './vehicle.validation';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';

const router = express.Router();

router.get('/', VehicleController.getAllVehicles);
router.get('/:id', VehicleController.getSingleVehicle);

router.post(
  '/',
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(VehicleValidation.create),
  VehicleController.createVehicle,
);

router.patch(
  '/:id',
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(VehicleValidation.update),
  VehicleController.updateVehicle,
);

router.delete(
  '/:id',
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  VehicleController.deleteVehicle,
);

export const VehicleRoutes = router;
