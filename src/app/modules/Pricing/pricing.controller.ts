import { Request, Response } from "express"
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import ApiError from "../../../errors/ApiErrors"
import { pricingHelper } from "../../utils/pricingHelper"

/**
 * Get estimated base price for a ride (no auth)
 * GET /admin/pricing/quote
 */
const getBasePriceQuote = catchAsync(async (req: Request, res: Response) => {
  const { pickupLat, pickupLng, destinationLat, destinationLng, stops } =
    req.query

  // Basic validation
  if (
    pickupLat === undefined ||
    pickupLng === undefined ||
    destinationLat === undefined ||
    destinationLng === undefined
  ) {
    throw new ApiError(
      400,
      "pickupLat, pickupLng, destinationLat, destinationLng are required",
    )
  }

  const pickupLatNum = Number(pickupLat)
  const pickupLngNum = Number(pickupLng)
  const destinationLatNum = Number(destinationLat)
  const destinationLngNum = Number(destinationLng)

  if (
    Number.isNaN(pickupLatNum) ||
    Number.isNaN(pickupLngNum) ||
    Number.isNaN(destinationLatNum) ||
    Number.isNaN(destinationLngNum)
  ) {
    throw new ApiError(400, "All coordinates must be valid numbers")
  }

  // Optional stops (expects JSON array of { lat, lng, address? })
  let stopsParsed:
    | Array<{ lat: number; lng: number; address?: string }>
    | undefined
  if (stops) {
    try {
      const parsed = JSON.parse(stops as string)
      if (Array.isArray(parsed)) {
        stopsParsed = parsed
      } else {
        throw new Error("Stops must be an array")
      }
    } catch (err) {
      throw new ApiError(
        400,
        "Invalid stops format. Provide JSON array of {lat, lng, address?}",
      )
    }
  }

  const basePrice = await pricingHelper.calculateBasePrice(
    pickupLatNum,
    pickupLngNum,
    destinationLatNum,
    destinationLngNum,
    stopsParsed,
  )

  sendResponse(res, {
    statusCode: 200,
    message: "Base price estimated successfully",
    data: { basePrice },
  })
})

/**
 * Get current pricing configuration
 * GET /admin/pricing
 */
const getPricingConfig = catchAsync(async (req: Request, res: Response) => {
  const config = await pricingHelper.getPricingConfig()

  sendResponse(res, {
    statusCode: 200,
    message: "Pricing configuration retrieved successfully",
    data: config,
  })
})

/**
 * Update pricing configuration (updates DB and Redis cache)
 * PATCH /admin/pricing
 */
const updatePricingConfig = catchAsync(async (req: Request, res: Response) => {
  const { baseFare, perKmRate, perMinuteRate, averageSpeedKmh } = req.body

  // Validate input
  if (
    (baseFare !== undefined && baseFare <= 0) ||
    (perKmRate !== undefined && perKmRate <= 0) ||
    (perMinuteRate !== undefined && perMinuteRate <= 0) ||
    (averageSpeedKmh !== undefined && averageSpeedKmh <= 0)
  ) {
    throw new ApiError(400, "All pricing values must be greater than 0")
  }

  // Update pricing (updates DB and Redis cache)
  const config = await pricingHelper.updatePricingConfig({
    baseFare,
    perKmRate,
    perMinuteRate,
    averageSpeedKmh,
  })

  sendResponse(res, {
    statusCode: 200,
    message: "Pricing configuration updated successfully",
    data: config,
  })
})

export const PricingController = {
  getPricingConfig,
  updatePricingConfig,
  getBasePriceQuote,
}
