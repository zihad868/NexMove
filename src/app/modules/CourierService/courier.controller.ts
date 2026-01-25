import { Request, Response, NextFunction } from "express"
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import ApiError from "../../../errors/ApiErrors"
import { CourierService } from "./courier.service"

export class CourierController {
  /**
   * POST /courier/create-request
   * Create a new delivery request
   */
  static createDelivery = catchAsync(
    async (req, res: Response) => {
      const { body } = req
      const userId = req.user?.userId

      if (!userId) {
        throw new ApiError(401, "User not authenticated")
      }

      const delivery = await CourierService.createDelivery({
        ...body,
        userId,
      })

      sendResponse(res, {
        statusCode: 201,
        message: "Delivery request created successfully",
        data: delivery,
      })
    },
  )

  /**
   * GET /courier/available-deliveries
   * Get available deliveries for courier
   */
  static getAvailableDeliveries = catchAsync(
    async (req: Request, res: Response) => {
      const courierId = req.user?.userId
      const { page = 1, limit = 10 } = req.query

      if (!courierId) {
        throw new ApiError(401, "Courier not authenticated")
      }

      const result = await CourierService.getAvailableDeliveries(
        courierId,
        parseInt(page as string),
        parseInt(limit as string),
      )

      sendResponse(res, {
        statusCode: 200,
        message: "Available deliveries fetched successfully",
        data: result,
      })
    },
  )

  /**
   * POST /courier/make-offer
   * Make an offer on a delivery
   */
  static makeOffer = catchAsync(async (req: Request, res: Response) => {
    const { deliveryId, offeredPrice, estimatedTimeMin, message } = req.body
    const courierId = req.user?.userId

    if (!courierId) {
      throw new ApiError(401, "Courier not authenticated")
    }

    const offer = await CourierService.makeOffer({
      deliveryId,
      courierId,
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
   * POST /courier/accept-offer
   * Accept a courier's offer
   */
  static acceptOffer = catchAsync(async (req: Request, res: Response) => {
    const { offerId } = req.body
    const userId = req.user?.userId

    if (!userId) {
      throw new ApiError(401, "User not authenticated")
    }

    const delivery = await CourierService.acceptOffer({
      offerId,
      userId,
    })

    sendResponse(res, {
      statusCode: 200,
      message: "Offer accepted successfully",
      data: delivery,
    })
  })

  /**
   * GET /courier/:deliveryId
   * Get delivery details
   */
  static getDeliveryDetails = catchAsync(
    async (req: Request, res: Response) => {
      const { deliveryId } = req.params
      const userId = req.user?.userId

      if (!userId) {
        throw new ApiError(401, "User not authenticated")
      }

      const delivery = await CourierService.getDeliveryDetails(
        deliveryId,
        userId,
      )

      sendResponse(res, {
        statusCode: 200,
        message: "Delivery details fetched successfully",
        data: delivery,
      })
    },
  )

  /**
   * POST /courier/:deliveryId/confirm
   * Confirm delivery with PIN
   */
  static confirmDelivery = catchAsync(
    async (req: Request, res: Response) => {
      const { deliveryId } = req.params
      const { pin } = req.body
      const courierId = req.user?.userId

      if (!courierId) {
        throw new ApiError(401, "Courier not authenticated")
      }

      const delivery = await CourierService.confirmDelivery({
        deliveryId,
        courierId,
        pin,
      })

      sendResponse(res, {
        statusCode: 200,
        message: "Delivery confirmed successfully",
        data: delivery,
      })
    },
  )

  /**
   * POST /courier/:deliveryId/rate
   * Rate a completed delivery
   */
  static rateDelivery = catchAsync(async (req: Request, res: Response) => {
    const { deliveryId } = req.params
    const { rating, feedback } = req.body
    const userId = req.user?.userId

    if (!userId) {
      throw new ApiError(401, "User not authenticated")
    }

    const ratingResponse = await CourierService.rateDelivery(
      {
        deliveryId,
        rating,
        feedback,
      },
      userId,
    )

    sendResponse(res, {
      statusCode: 201,
      message: "Delivery rated successfully",
      data: ratingResponse,
    })
  })

  /**
   * GET /courier/:deliveryId/tracking
   * Get real-time delivery tracking
   */
  static getDeliveryTracking = catchAsync(
    async (req: Request, res: Response) => {
      const { deliveryId } = req.params
      const userId = req.user?.userId

      if (!userId) {
        throw new ApiError(401, "User not authenticated")
      }

      const tracking = await CourierService.getDeliveryTracking(
        deliveryId,
        userId,
      )

      sendResponse(res, {
        statusCode: 200,
        message: "Delivery tracking fetched successfully",
        data: tracking,
      })
    },
  )

  /**
   * PATCH /courier/:deliveryId/cancel
   * Cancel a delivery
   */
  static cancelDelivery = catchAsync(
    async (req: Request, res: Response) => {
      const { deliveryId } = req.params
      const { reason } = req.body
      const userId = req.user?.userId

      if (!userId) {
        throw new ApiError(401, "User not authenticated")
      }

      const delivery = await CourierService.cancelDelivery(
        deliveryId,
        userId,
        reason,
      )

      sendResponse(res, {
        statusCode: 200,
        message: "Delivery cancelled successfully",
        data: delivery,
      })
    },
  )

  /**
   * POST /courier/:deliveryId/start
   * Start delivery (courier begins route)
   */
  static startDelivery = catchAsync(
    async (req: Request, res: Response) => {
      const { deliveryId } = req.params
      const courierId = req.user?.userId

      if (!courierId) {
        throw new ApiError(401, "Courier not authenticated")
      }

      const delivery = await CourierService.startDelivery(deliveryId, courierId)

      sendResponse(res, {
        statusCode: 200,
        message: "Delivery started successfully",
        data: delivery,
      })
    },
  )

  /**
   * GET /courier/history/user
   * Get user's delivery history
   */
  static getUserDeliveryHistory = catchAsync(
    async (req: Request, res: Response) => {
      const userId = req.user?.userId
      const { page = 1, limit = 10 } = req.query

      if (!userId) {
        throw new ApiError(401, "User not authenticated")
      }

      const result = await CourierService.getUserDeliveryHistory(
        userId,
        parseInt(page as string),
        parseInt(limit as string),
      )

      sendResponse(res, {
        statusCode: 200,
        message: "User delivery history fetched successfully",
        data: result,
      })
    },
  )

  /**
   * GET /courier/active/courier
   * Get courier's active deliveries
   */
  static getCourierActiveDeliveries = catchAsync(
    async (req: Request, res: Response) => {
      const courierId = req.user?.userId

      if (!courierId) {
        throw new ApiError(401, "Courier not authenticated")
      }

      const deliveries =
        await CourierService.getCourierActiveDeliveries(courierId)

      sendResponse(res, {
        statusCode: 200,
        message: "Active deliveries fetched successfully",
        data: deliveries,
      })
    },
  )
}
