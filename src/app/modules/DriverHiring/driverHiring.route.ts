import express from "express";
import { DriverHiringController } from "./driverHiring.controller";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";
import validateRequest from "../../middlewares/validateRequest";
import { upload } from "../../utils/multer";
import { DriverHiringValidation } from "./driverHiring.validation";

import { NextFunction, Request, Response } from "express";
import ApiError from "../../../errors/ApiErrors";

const router = express.Router();

const parseBody = (req: Request, res: Response, next: NextFunction) => {
  if (req.body.data && typeof req.body.data === "string") {
    try {
      req.body = JSON.parse(req.body.data);
    } catch (err) {
      console.error("Failed to parse req.body.data:", req.body.data);
      return next(new ApiError(400, "Invalid JSON format in 'data' field. Please ensure it is a valid JSON string."));
    }
  } else if (req.body.body && typeof req.body.body === "string") {
    try {
      req.body = JSON.parse(req.body.body);
    } catch (err) {
      console.error("Failed to parse req.body.body:", req.body.body);
      return next(new ApiError(400, "Invalid JSON format in 'body' field. Please ensure it is a valid JSON string."));
    }
  }
  next();
};

// User routes
router.post(
  "/create",
  auth(UserRole.USER),
  upload.array("carPictures", 10),
  parseBody,
  validateRequest(DriverHiringValidation.createHiringSchema),
  DriverHiringController.createHiring,
);

router.post(
  "/accept-offer",
  auth(UserRole.USER),
  validateRequest(DriverHiringValidation.acceptOfferSchema),
  DriverHiringController.acceptOffer,
);

router.post(
  "/complete",
  auth(UserRole.USER),
  validateRequest(DriverHiringValidation.completeHiringSchema),
  DriverHiringController.completeHiring,
);

router.post(
  "/rate",
  auth(UserRole.USER),
  validateRequest(DriverHiringValidation.rateHiringSchema),
  DriverHiringController.rateHiring,
);

router.patch(
  "/:hiringId/cancel",
  auth(UserRole.USER),
  validateRequest(DriverHiringValidation.cancelHiringSchema),
  DriverHiringController.cancelHiring,
);

router.patch(
  "/:hiringId/raise-fare",
  auth(UserRole.USER),
  validateRequest(DriverHiringValidation.raiseFareSchema),
  DriverHiringController.raiseFare,
);

router.get(
  "/history",
  auth(UserRole.USER),
  DriverHiringController.getUserHiringHistory,
);

// Driver routes
router.get(
  "/available",
  auth(UserRole.USER),
  DriverHiringController.getAvailableHirings,
);

router.post(
  "/make-offer",
  auth(UserRole.USER),
  validateRequest(DriverHiringValidation.makeOfferSchema),
  DriverHiringController.makeOffer,
);

router.patch(
  "/:hiringId/start",
  auth(UserRole.USER),
  DriverHiringController.startHiring,
);

router.get(
  "/active",
  auth(UserRole.USER),
  DriverHiringController.getDriverActiveHirings,
);

// Shared routes (both user and driver)
router.get(
  "/:hiringId",
  auth(UserRole.USER, UserRole.USER),
  DriverHiringController.getHiringDetails,
);

router.get(
  "/:hiringId/tracking",
  auth(UserRole.USER, UserRole.USER),
  DriverHiringController.getHiringTracking,
);

export const DriverHiringRoutes = router;
