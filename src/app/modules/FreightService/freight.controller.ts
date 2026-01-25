import { Request, Response } from "express"
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import ApiError from "../../../errors/ApiErrors"
import { FreightService } from "./freight.service"

export class FreightController {
  /**
   * POST /freight/create-request
   * Create a new freight delivery request
   */
  static createFreight = catchAsync(async (req: Request, res: Response) => {
    const { body } = req
    const userId = req.user?.userId

    if (!userId) {
      throw new ApiError(401, "User not authenticated")
    }

    const freight = await FreightService.createFreight({
      ...body,
      userId,
    })

    sendResponse(res, {
      statusCode: 201,
      message: "Freight request created successfully",
      data: freight,
    })
  })

  /**
   * GET /freight/available
   * Get available freight requests for drivers
   */
  static getAvailableFreight = catchAsync(
    async (req: Request, res: Response) => {
      const driverId = req.user?.userId
      const { page = 1, limit = 10 } = req.query

      if (!driverId) {
        throw new ApiError(401, "Driver not authenticated")
      }

      const result = await FreightService.getAvailableFreight(
        driverId,
        parseInt(page as string),
        parseInt(limit as string),
      )

      sendResponse(res, {
        statusCode: 200,
        message: "Available freight fetched successfully",
        data: result,
      })
    },
  )

  /**
   * POST /freight/make-offer
   * Make an offer on a freight request
   */
  static makeOffer = catchAsync(async (req: Request, res: Response) => {
    const { freightId, offeredPrice, estimatedTimeMin, message } = req.body
    const driverId = req.user?.userId

    if (!driverId) {
      throw new ApiError(401, "Driver not authenticated")
    }

    const offer = await FreightService.makeOffer({
      freightId,
      driverId,
      offeredPrice,
      estimatedTimeMin,
      message,
    })

    sendResponse(res, {
      statusCode: 201,
      message: "Offer made successfully",
      data: offer,
    })
  })

  /**
   * POST /freight/accept-offer
   * Accept a driver's offer
   */
  static acceptOffer = catchAsync(async (req: Request, res: Response) => {
    const { offerId } = req.body
    const userId = req.user?.userId

    if (!userId) {
      throw new ApiError(401, "User not authenticated")
    }

    const freight = await FreightService.acceptOffer({
      offerId,
      userId,
    })

    sendResponse(res, {
      statusCode: 200,
      message: "Offer accepted successfully",
      data: freight,
    })
  })

  /**
   * GET /freight/:freightId
   * Get freight details
   */
  static getFreightDetails = catchAsync(async (req: Request, res: Response) => {
    const { freightId } = req.params
    const userId = req.user?.userId

    if (!userId) {
      throw new ApiError(401, "User not authenticated")
    }

    const freight = await FreightService.getFreightDetails(freightId, userId)

    sendResponse(res, {
      statusCode: 200,
      message: "Freight details fetched successfully",
      data: freight,
    })
  })

  /**
   * POST /freight/:freightId/start
   * Start freight delivery
   */
  static startFreight = catchAsync(async (req: Request, res: Response) => {
    const { freightId } = req.params
    const driverId = req.user?.userId

    if (!driverId) {
      throw new ApiError(401, "Driver not authenticated")
    }

    const freight = await FreightService.startFreight(freightId, driverId)

    sendResponse(res, {
      statusCode: 200,
      message: "Freight started successfully",
      data: freight,
    })
  })

  /**
   * POST /freight/:freightId/confirm
   * Confirm freight delivery with PIN
   */
  static confirmDelivery = catchAsync(async (req: Request, res: Response) => {
    const { freightId } = req.params
    const { pin } = req.body
    const driverId = req.user?.userId

    if (!driverId) {
      throw new ApiError(401, "Driver not authenticated")
    }

    const freight = await FreightService.confirmDelivery({
      freightId,
      driverId,
      pin,
    })

    sendResponse(res, {
      statusCode: 200,
      message: "Freight confirmed successfully",
      data: freight,
    })
  })

  /**
   * POST /freight/:freightId/rate
   * Rate a completed freight delivery
   */
  static rateFreight = catchAsync(async (req: Request, res: Response) => {
    const { freightId } = req.params
    const { rating, feedback, tags } = req.body
    const userId = req.user?.userId

    if (!userId) {
      throw new ApiError(401, "User not authenticated")
    }

    const ratingResponse = await FreightService.rateFreight(
      {
        freightId,
        rating,
        feedback,
        tags,
      },
      userId,
    )

    sendResponse(res, {
      statusCode: 201,
      message: "Freight rated successfully",
      data: ratingResponse,
    })
  })

  /**
   * PATCH /freight/:freightId/cancel
   * Cancel a freight request
   */
  static cancelFreight = catchAsync(async (req: Request, res: Response) => {
    const { freightId } = req.params
    const { reason } = req.body
    const userId = req.user?.userId

    if (!userId) {
      throw new ApiError(401, "User not authenticated")
    }

    const freight = await FreightService.cancelFreight(freightId, userId, {
      reason,
    })

    sendResponse(res, {
      statusCode: 200,
      message: "Freight cancelled successfully",
      data: freight,
    })
  })

  /**
   * GET /freight/:freightId/tracking
   * Get real-time freight tracking
   */
  static getTracking = catchAsync(async (req: Request, res: Response) => {
    const { freightId } = req.params
    const userId = req.user?.userId

    if (!userId) {
      throw new ApiError(401, "User not authenticated")
    }

    const tracking = await FreightService.getTracking(freightId, userId)

    sendResponse(res, {
      statusCode: 200,
      message: "Tracking data fetched successfully",
      data: tracking,
    })
  })

  /**
   * GET /freight/history/user
   * Get user's freight history
   */
  static getUserHistory = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId

    if (!userId) {
      throw new ApiError(401, "User not authenticated")
    }

    const history = await FreightService.getUserHistory(userId)

    sendResponse(res, {
      statusCode: 200,
      message: "Freight history fetched successfully",
      data: history,
    })
  })

  /**
   * GET /freight/active/driver
   * Get driver's active freight deliveries
   */
  static getDriverActive = catchAsync(async (req: Request, res: Response) => {
    const driverId = req.user?.userId

    if (!driverId) {
      throw new ApiError(401, "Driver not authenticated")
    }

    const active = await FreightService.getDriverActiveFreight(driverId)

    sendResponse(res, {
      statusCode: 200,
      message: "Active freight fetched successfully",
      data: active,
    })
  })
}
