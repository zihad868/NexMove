import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { RideServices } from "./ride.service";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";

/**
 * User creates a ride request
 * POST /rides
 */
const createRide = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }
  const result = await RideServices.createRide({ ...req.body, userId });

  sendResponse(res, {
    statusCode: 201,
    message: "Ride request created successfully",
    data: result,
  });
});

/**
 * Driver views available rides nearby
 * GET /rides/available?page=1&limit=10
 */
const getAvailableRides = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  console.log("get available rides");

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const driver = await prisma.driver.findUnique({
    where: { userId },
  });

  const driverId = driver?.id;

  if (!driverId || typeof driverId !== "string") {
    throw new ApiError(400, "Driver ID is required");
  }

  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;

  console.log(driverId, "page:", page, "limit:", limit);

  const result = await RideServices.getAvailableRidesForDriver(
    driverId,
    page,
    limit,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Available rides fetched successfully",
    data: result.data,
    meta: {
      total: result.total,
      page: result.page,
      limit: result.limit,
    },
  });
});

/**
 * Driver makes a counter-offer
 * POST /rides/:id/counter-offer
 */
const makeCounterOffer = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const { id: rideId } = req.params;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  // Get driver from authenticated user
  const driver = await prisma.driver.findUnique({
    where: { userId },
  });

  if (!driver) {
    throw new ApiError(404, "Driver profile not found");
  }

  const payload = { ...req.body, rideId, driverId: driver.id };

  const offer = await RideServices.makeCounterOffer(payload);

  sendResponse(res, {
    statusCode: 201,
    message: "Counter-offer submitted successfully",
    data: offer,
  });
});

/**
 * User accepts a counter-offer
 * POST /rides/:id/accept-offer
 */
const acceptCounterOffer = catchAsync(async (req: Request, res: Response) => {
  const { offerId, rideId } = req.body;
  const userId = req.user.id;

  const ride = await RideServices.acceptCounterOffer({
    userId,
    offerId,
    rideId,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Offer accepted successfully",
    data: ride,
  });
});

/**
 * Driver accepts ride at original price
 * POST /rides/:id/accept
 */
const acceptRide = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const driver = await prisma.driver.findUnique({
    where: { userId },
  });

  const driverId = driver?.id;

  if (!driverId || typeof driverId !== "string") {
    throw new ApiError(400, "Driver ID is required");
  }

  const ride = await RideServices.acceptRideDirectly({ driverId, rideId });

  sendResponse(res, {
    statusCode: 200,
    message: "Ride accepted successfully",
    data: ride,
  });
});

/**
 * Get ride details by ID
 * GET /rides/:id
 */
const getRideById = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const requesterId = req.user.id;

  if (!requesterId || typeof requesterId !== "string") {
    throw new ApiError(400, "Requester ID is required");
  }

  const ride = await RideServices.getRideById(rideId, requesterId);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride details fetched successfully",
    data: ride,
  });
});

/**
 * Get user's rides
 * GET /rides/user/:userId
 */
const getUserRides = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const rides = await RideServices.getUserRides(userId, req.query);

  sendResponse(res, {
    statusCode: 200,
    message: "User rides fetched successfully",
    data: rides,
  });
});

/**
 * Get driver's rides
 * GET /rides/driver/:driverId
 */
const getDriverRides = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const driver = await prisma.driver.findUnique({
    where: { userId },
  });

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  const rides = await RideServices.getDriverRides(driver?.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Driver rides fetched successfully",
    data: rides,
  });
});

/**
 * Update ride status (start, complete, cancel)
 * PATCH /rides/:id/status
 */
const updateRideStatus = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const { status, cancelReason } = req.body;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const ride = await RideServices.updateRideStatus(
    rideId,
    status,
    userId,
    cancelReason,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Ride status updated successfully",
    data: ride,
  });
});

/**
 * Reject a ride
 * PATCH /rides/:id/reject
 */
const rejectRide = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const { reason } = req.body;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const ride = await RideServices.rejectRide(rideId, userId, reason);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride rejected successfully",
    data: ride,
  });
});

/**
 * Cancel a ride
 * PATCH /rides/:id/cancel
 */
const cancelRide = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const { reason } = req.body;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const ride = await RideServices.cancelRide(rideId, userId, reason);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride cancelled successfully",
    data: ride,
  });
});

/**
 * Toggle auto-accept for a ride
 * PATCH /rides/:id/auto-accept
 */
const toggleAutoAccept = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const { id: rideId } = req.params;
  const { autoAcceptEnabled, autoAcceptPrice } = req.body;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  if (typeof autoAcceptEnabled !== "boolean") {
    throw new ApiError(400, "autoAcceptEnabled must be a boolean");
  }

  if (autoAcceptEnabled && !autoAcceptPrice) {
    throw new ApiError(
      400,
      "autoAcceptPrice is required when enabling auto-accept",
    );
  }

  const ride = await RideServices.toggleAutoAccept(
    rideId,
    userId,
    autoAcceptEnabled,
    autoAcceptPrice,
  );

  sendResponse(res, {
    statusCode: 200,
    message: `Auto-accept ${autoAcceptEnabled ? "enabled" : "disabled"} successfully`,
    data: ride,
  });
});

/**
 * User rates a driver after a completed ride
 * POST /rides/:id/rate
 */
const rateRide = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const { id: rideId } = req.params;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const result = await RideServices.rateRide({
    rideId,
    userId,
    ...req.body,
  });

  sendResponse(res, {
    statusCode: 201,
    message: "Driver rated successfully",
    data: result,
  });
});

/**
 * User makes counter-offer to selected drivers
 * POST /rides/:id/user-counter-offer
 */
const userCounterOffer = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const { id: rideId } = req.params;
  const { driverIds, offeredPrice, message } = req.body;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  if (!driverIds || !Array.isArray(driverIds) || driverIds.length === 0) {
    throw new ApiError(400, "driverIds must be a non-empty array");
  }

  if (!offeredPrice || typeof offeredPrice !== "number") {
    throw new ApiError(400, "offeredPrice is required and must be a number");
  }

  const result = await RideServices.userCounterOffer({
    userId,
    rideId,
    driverIds,
    offeredPrice,
    message,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Counter-offer sent to drivers successfully",
    data: result,
  });
});

/**
 * User selects a driver from all available offers
 * POST /rides/:id/select-driver
 */
const selectDriver = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const { id: rideId } = req.params;
  const { driverId } = req.body;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  if (!driverId || typeof driverId !== "string") {
    throw new ApiError(400, "driverId is required");
  }

  const ride = await RideServices.selectDriver({
    userId,
    rideId,
    driverId,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Driver selected successfully",
    data: ride,
  });
});

/**
 * User updates a ride
 * PATCH /rides/update-ride/:id
 */
const updateRide = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const { id: rideId } = req.params;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const result = await RideServices.updateRide({
    ...req.body,
    rideId,
    userId,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Ride update successfully",
    data: result,
  });
});

const driverInProgress = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const driver = await prisma.driver.findUnique({
    where: { userId },
  });

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  const ride = await RideServices.driverInProgress(rideId, driver.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride status updated to IN_PROGRESS",
    data: ride,
  });
});

const driverArrived = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const driver = await prisma.driver.findUnique({
    where: { userId },
  });

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  const ride = await RideServices.driverArrived(rideId, driver.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride status updated to ARRIVED",
    data: ride,
  });
});

const startRide = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const driver = await prisma.driver.findUnique({
    where: { userId },
  });

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  const ride = await RideServices.startRide(rideId, driver.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride started successfully",
    data: ride,
  });
});

const driverCompleteRide = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const driver = await prisma.driver.findUnique({
    where: { userId },
  });

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  const ride = await RideServices.driverCompleteRide(rideId, driver.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride completed by driver successfully",
    data: ride,
  });
});

const userCompleteRide = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const ride = await RideServices.userCompleteRide(rideId, userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride completed by user successfully",
    data: ride,
  });
});

const paymentCompleted = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "Unauthorized");
  }

  const driver = await prisma.driver.findUnique({
    where: { userId },
  });

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  const result = await RideServices.paymentCompleted(rideId, driver.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Payment completed successfully",
    data: result,
  });
});

const incrementViewRide = catchAsync(async (req: Request, res: Response) => {
  const { id: rideId } = req.params;

  const result = await RideServices.incrementViewRide(rideId);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride view incremented successfully",
    data: result,
  });
});

export const RideController = {
  createRide,
  getAvailableRides,
  makeCounterOffer,
  acceptCounterOffer,
  acceptRide,
  getRideById,
  getUserRides,
  getDriverRides,
  updateRideStatus,
  rejectRide,
  cancelRide,
  toggleAutoAccept,
  rateRide,
  userCounterOffer,
  selectDriver,
  updateRide,
  driverInProgress,
  driverArrived,
  startRide,
  driverCompleteRide,
  userCompleteRide,
  paymentCompleted,
  incrementViewRide,
};
