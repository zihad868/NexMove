import { Request, Response } from "express"
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { locationTrackingService } from "./location-tracking.service"
import { RideServices } from "./ride.service"
import ApiError from "../../../errors/ApiErrors"

/**
 * Update driver's real-time location
 */
const updateDriverLocation = catchAsync(async (req: Request, res: Response) => {
  const { driverId, lat, lng, rideId } = req.body

  if (!driverId || lat === undefined || lng === undefined) {
    throw new ApiError(400, "Missing required fields: driverId, lat, lng")
  }

  const result = await locationTrackingService.updateDriverLocation(
    driverId,
    lat,
    lng,
    rideId
  )

  sendResponse(res, {
    statusCode: 200,
    message: "Location updated successfully",
    data: result,
  })
})

/**
 * Get driver's current location
 */
const getDriverLocation = catchAsync(async (req: Request, res: Response) => {
  const { driverId } = req.params

  const location = await locationTrackingService.getDriverLocation(driverId)

  if (!location) {
    throw new ApiError(404, "Driver location not found")
  }

  sendResponse(res, {
    statusCode: 200,
    message: "Location retrieved successfully",
    data: location,
  })
})

/**
 * Find nearby drivers
 */
const getNearbyDrivers = catchAsync(async (req: Request, res: Response) => {
  const { lat, lng } = req.query
  const radius = req.query.radius ? parseInt(req.query.radius as string) : 7000
  const limit = req.query.limit ? parseInt(req.query.limit as string) : 20

  if (!lat || !lng) {
    throw new ApiError(400, "Missing required parameters: lat, lng")
  }

  const drivers = await locationTrackingService.getNearbyDrivers(
    parseFloat(lat as string),
    parseFloat(lng as string),
    radius,
    limit
  )

  sendResponse(res, {
    statusCode: 200,
    message: "Nearby drivers retrieved successfully",
    data: {
      count: drivers.length,
      drivers,
    },
  })
})

/**
 * Set driver online
 */
const setOnline = catchAsync(async (req: Request, res: Response) => {
  const { driverId, lat, lng } = req.body

  if (!driverId || lat === undefined || lng === undefined) {
    throw new ApiError(400, "Missing required fields: driverId, lat, lng")
  }

  const result = await locationTrackingService.setDriverOnline(
    driverId,
    lat,
    lng
  )

  sendResponse(res, {
    statusCode: 200,
    message: "Driver is now online",
    data: result,
  })
})

/**
 * Set driver offline
 */
const setOffline = catchAsync(async (req: Request, res: Response) => {
  const { driverId } = req.body

  if (!driverId) {
    throw new ApiError(400, "Missing required field: driverId")
  }

  await locationTrackingService.setDriverOffline(driverId)

  sendResponse(res, {
    statusCode: 200,
    message: "Driver is now offline",
    data: null,
  })
})

/**
 * Get driver's online status
 */
const getOnlineStatus = catchAsync(async (req: Request, res: Response) => {
  const { driverId } = req.params

  const isOnline = await locationTrackingService.isDriverOnline(driverId)

  sendResponse(res, {
    statusCode: 200,
    message: "Online status retrieved",
    data: { driverId, isOnline },
  })
})

export const locationController = {
  updateDriverLocation,
  getDriverLocation,
  getNearbyDrivers,
  setOnline,
  setOffline,
  getOnlineStatus,
}
