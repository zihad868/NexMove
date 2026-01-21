import { Request, Response } from "express"
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import ApiError from "../../../errors/ApiErrors"
import { pricingHelper } from "../../utils/pricingHelper"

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
}
