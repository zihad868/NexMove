import express, { NextFunction, Request, Response } from 'express';
import { VehicleController } from './vehicle.controller';
import validateRequest from '../../middlewares/validateRequest';
import { VehicleValidation } from './vehicle.validation';
import auth from '../../middlewares/auth';
import { UserRole } from '@prisma/client';
import { upload } from '../../utils/multer';
import ApiError from '../../../errors/ApiErrors';
import httpStatus from 'http-status';

const router = express.Router();

const parseBody = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (req.body.data && typeof req.body.data === 'string') {
    try {
      req.body = JSON.parse(req.body.data);
    } catch (err) {
      console.error('Failed to parse req.body.data:', req.body.data);
      return next(
        new ApiError(
          httpStatus.BAD_REQUEST,
          "Invalid JSON format in 'data' field. Please ensure it is a valid JSON string.",
        ),
      );
    }
  } else if (req.body.body && typeof req.body.body === 'string') {
    try {
      req.body = JSON.parse(req.body.body);
    } catch (err) {
      console.error('Failed to parse req.body.body:', req.body.body);
      return next(
        new ApiError(
          httpStatus.BAD_REQUEST,
          "Invalid JSON format in 'body' field. Please ensure it is a valid JSON string.",
        ),
      );
    }
  }
  next();
};

router.get('/', VehicleController.getAllVehicles);
router.get('/:id', VehicleController.getSingleVehicle);

router.post(
  '/',
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.RENT_CAR, UserRole.USER),
  upload.fields([
    { name: 'vehiclePictures', maxCount: 10 },
    { name: 'performancePictures', maxCount: 10 },
    { name: 'functionalityPictures', maxCount: 10 },
    { name: 'thumbnail', maxCount: 1 },
  ]),
  parseBody,
  validateRequest(VehicleValidation.create),
  VehicleController.createVehicle,
);

router.patch(
  '/:id',
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.RENT_CAR),
  upload.fields([
    { name: 'vehiclePictures', maxCount: 10 },
    { name: 'performancePictures', maxCount: 10 },
    { name: 'functionalityPictures', maxCount: 10 },
    { name: 'thumbnail', maxCount: 1 },
  ]),
  parseBody,
  validateRequest(VehicleValidation.update),
  VehicleController.updateVehicle,
);

router.delete(
  '/:id',
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.RENT_CAR),
  VehicleController.deleteVehicle,
);

export const VehicleRoutes = router;
