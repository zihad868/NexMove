import { Router } from "express";
import { RideController } from "./ride.controller";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";

const router = Router();

// User creates a ride request
router.post("/", auth(UserRole.USER), RideController.createRide);

// Get available rides for driver
router.get(
  "/available",
  auth(UserRole.DRIVER, UserRole.USER),
  RideController.getAvailableRides,
);

// Get user's rides
router.get("/user", auth(UserRole.USER), RideController.getUserRides);

// Get driver's rides
router.get(
  "/driver",
  auth(UserRole.DRIVER, UserRole.USER),
  RideController.getDriverRides,
);

// Driver makes counter-offer
router.post(
  "/:id/counter-offer",
  auth(UserRole.DRIVER, UserRole.USER),
  RideController.makeCounterOffer,
);

// User accepts counter-offer
router.post(
  "/accept-offer",
  auth(UserRole.USER),
  RideController.acceptCounterOffer,
);

// Driver accepts ride at original price
router.post(
  "/:id/accept",
  auth(UserRole.DRIVER, UserRole.USER),
  RideController.acceptRide,
);

// Driver starts the ride
router.patch(
  "/:id/start",
  auth(UserRole.USER),
  RideController.startRide,
);

// Driver completes the ride
router.patch(
  "/:id/complete",
  auth(UserRole.USER),
  RideController.driverCompleteRide,
);

// Driver rejects the ride
router.patch(
  "/:id/reject",
  auth(UserRole.DRIVER, UserRole.USER),
  RideController.rejectRide,
);

// User cancels the ride
router.patch(
  "/:id/cancel",
  auth(UserRole.USER, UserRole.DRIVER),
  RideController.cancelRide,
);

// User toggles auto-accept for ride
router.patch(
  "/:id/auto-accept",
  auth(UserRole.USER),
  RideController.toggleAutoAccept,
);

// Admin override - update ride status
router.patch(
  "/:id/status",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.USER),
  RideController.updateRideStatus,
);

// User rates driver after completed ride
router.post("/:id/rate", auth(UserRole.USER), RideController.rateRide);

// User makes counter-offer to drivers
router.post(
  "/:id/user-counter-offer",
  auth(UserRole.USER),
  RideController.userCounterOffer,
);

// User selects a driver from all offers
router.post(
  "/:id/select-driver",
  auth(UserRole.USER),
  RideController.selectDriver,
);

// User update  a ride
router.patch(
  "/update-ride/:id",
  auth(UserRole.USER),
  RideController.updateRide,
);

// Driver marks ride as in progress
router.patch(
  "/:id/in-progress",
  auth(UserRole.USER),
  RideController.driverInProgress,
);

// Driver marks arrival
router.patch(
  "/:id/arrived",
  auth(UserRole.USER, UserRole.DRIVER),
  RideController.driverArrived,
);

// Driver starts ride
router.patch(
  "/:id/start-ride",
  auth(UserRole.USER, UserRole.DRIVER),
  RideController.startRide,
);

// Driver completes ride
router.patch(
  "/:id/driver-complete",
  auth(UserRole.USER),
  RideController.driverCompleteRide,
);

// User completes ride
router.patch(
  "/:id/user-complete",
  auth(UserRole.USER),
  RideController.userCompleteRide,
);

// Driver marks payment completed
router.patch(
  "/:id/payment-completed",
  auth(UserRole.USER),
  RideController.paymentCompleted,
);

// Get ride by ID
router.get(
  "/:id",
  auth(
    UserRole.DRIVER,
    UserRole.USER,
    UserRole.ADMIN,
    UserRole.SUPER_ADMIN,
  ),
  RideController.getRideById,
);

// Increment view count for a ride
router.patch(
  "/:id/view-ride",
  auth(UserRole.DRIVER, UserRole.USER),
  RideController.incrementViewRide,
);

export const RideRoutes = router;
