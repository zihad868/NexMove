import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { DriverServices } from "./driver.service";
import ApiError from "../../../errors/ApiErrors";

/**
 * Create a new driver (user + driver profile)
 */
const createDriver = catchAsync(async (req: Request, res: Response) => {
  const driver = await DriverServices.createDriver(req.body);

  sendResponse(res, {
    statusCode: 201,
    message: "OTP sent to email successfully!",
    data: driver,
  });
});

/**
 * Get list of all drivers
 */
const getAllDrivers = catchAsync(async (req: Request, res: Response) => {
  const drivers = await DriverServices.getAllDrivers();

  sendResponse(res, {
    statusCode: 200,
    message: "Drivers fetched successfully",
    data: drivers,
  });
});

/**
 * Update driver's current location (called frequently by driver app)
 */
const updateDriverLocation = catchAsync(async (req: Request, res: Response) => {
  const { driverId, location } = req.body;

  // Optional: You can also get driverId from auth middleware (req.user.id)
  // if you're using JWT authentication

  await DriverServices.updateDriverLocation({
    driverId: driverId || req.user?.id, // fallback to authenticated user if available
    location,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Driver location updated successfully",
    data: null,
  });
});

/**
 * Find nearby available drivers (used by passengers)
 * Query params: latitude, longitude, radiusMeters (optional), limit (optional)
 */
const findNearbyDrivers = catchAsync(async (req: Request, res: Response) => {
  const { latitude, longitude, radiusMeters, limit } = req.query;

  // Convert query params to numbers
  const lat = parseFloat(latitude as string);
  const lng = parseFloat(longitude as string);
  const radius = radiusMeters
    ? parseInt(radiusMeters as string, 10)
    : undefined;
  const maxLimit = limit ? parseInt(limit as string, 10) : undefined;

  if (isNaN(lat) || isNaN(lng)) {
    throw new ApiError(400, "Invalid or missing latitude/longitude parameters");
  }

  const result = await DriverServices.findNearbyDrivers({
    latitude: lat,
    longitude: lng,
    radiusMeters: radius,
    limit: maxLimit,
  });

  sendResponse(res, {
    statusCode: 200,
    message:
      result.count > 0
        ? "Nearby drivers found"
        : "No nearby drivers available at the moment",
    data: result,
  });
});

const getDriverById = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const driver = await DriverServices.getDriverById(id);

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  sendResponse(res, {
    statusCode: 200,
    message: "Driver found",
    data: driver,
  });
});

/**
 * Get driver's performance stats
 * Query params: period (daily | monthly)
 */
const getDriverPerformance = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const period = (req.query.period as "daily" | "monthly") || "daily";

  if (period !== "daily" && period !== "monthly") {
    throw new ApiError(400, "Invalid period. Use 'daily' or 'monthly'");
  }

  const performance = await DriverServices.getDriverPerformance(userId, period);

  sendResponse(res, {
    statusCode: 200,
    message: "Driver performance fetched successfully",
    data: performance,
  });
});

/**
 * Get driver's earnings
 * Query params: period (daily | weekly | monthly)
 */
const getDriverEarnings = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const period =
    (req.query.period as "daily" | "weekly" | "monthly") || "daily";

  if (period !== "daily" && period !== "weekly" && period !== "monthly") {
    throw new ApiError(
      400,
      "Invalid period. Use 'daily', 'weekly', or 'monthly'",
    );
  }

  const earnings = await DriverServices.getDriverEarnings(userId, period);

  sendResponse(res, {
    statusCode: 200,
    message: "Driver earnings fetched successfully",
    data: earnings,
  });
});

const getTodayRide = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const result = await DriverServices.getTodayRideStats(userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Today's ride stats fetched successfully",
    data: result,
  });
});

const getRidePerformance = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const result = await DriverServices.getRidePerformance(userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride performance stats fetched successfully",
    data: result,
  });
});

const getEarningOverview = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const result = await DriverServices.getEarningOverview(userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride earning overview fetched successfully",
    data: result,
  });
});

const getRideMetrics = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const result = await DriverServices.getRideMetrics(userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Ride metrics fetched successfully",
    data: result,
  });
});

export const DriverController = {
  createDriver,
  getAllDrivers,
  updateDriverLocation,
  findNearbyDrivers,
  getDriverById,
  getDriverPerformance,
  getDriverEarnings,
  getTodayRide,
  getRidePerformance,
  getEarningOverview,
  getRideMetrics,
};

