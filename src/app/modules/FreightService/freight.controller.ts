import { Request, Response } from "express"
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import ApiError from "../../../errors/ApiErrors"
import { FreightService } from "./freight.service"
import { uploadImageToSpaces } from "../../utils/uploadImage"

const createFreight = catchAsync(async (req: Request, res: Response) => {
  const { body } = req
  const userId = req.user?.userId

  if (!userId) {
    throw new ApiError(401, "User not authenticated")
  }

  const uploadedFiles = req.files as Express.Multer.File[] | undefined;
  const uploadedCargoPhotos: string[] = [];

  if (uploadedFiles && uploadedFiles.length > 0) {
    for (const file of uploadedFiles) {
      if (!file.mimetype.startsWith("image/")) {
        throw new ApiError(
          400,
          "Only image files are accepted for cargoPhotos",
        );
      }
      const imageUrl = await uploadImageToSpaces(file);
      uploadedCargoPhotos.push(imageUrl);
    }
  }

  const freightData = {
    ...body,
    userId,
    cargoPhotos: [
      ...(Array.isArray(body.cargoPhotos) ? body.cargoPhotos : []),
      ...uploadedCargoPhotos,
    ].filter(Boolean),
  };

  const freight = await FreightService.createFreight(freightData)

  sendResponse(res, {
    statusCode: 201,
    message: "Freight request created successfully",
    data: freight,
  })
})

const getAvailableFreight = catchAsync(async (req: Request, res: Response) => {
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
})

const findDriver = catchAsync(async (req: Request, res: Response) => {
  const { body } = req;
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const freight = await FreightService.findDriver(body, userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Driver search initiated successfully",
    data: freight,
  });
});

const makeOffer = catchAsync(async (req: Request, res: Response) => {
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

const acceptOffer = catchAsync(async (req: Request, res: Response) => {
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

const getFreightDetails = catchAsync(async (req: Request, res: Response) => {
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

const startFreight = catchAsync(async (req: Request, res: Response) => {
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

const arriveFreight = catchAsync(async (req: Request, res: Response) => {
  const { freightId } = req.params
  const driverId = req.user?.userId

  if (!driverId) {
    throw new ApiError(401, "Driver not authenticated")
  }

  const freight = await FreightService.arriveFreight(freightId, driverId)

  sendResponse(res, {
    statusCode: 200,
    message: "Driver arrived at pickup successfully",
    data: freight,
  })
})



const confirmDelivery = catchAsync(async (req: Request, res: Response) => {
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

const rateFreight = catchAsync(async (req: Request, res: Response) => {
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

const cancelFreight = catchAsync(async (req: Request, res: Response) => {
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

const getTracking = catchAsync(async (req: Request, res: Response) => {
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

const getUserHistory = catchAsync(async (req: Request, res: Response) => {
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

const getDriverActive = catchAsync(async (req: Request, res: Response) => {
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

const userCompleteFreight = catchAsync(async (req: Request, res: Response) => {
  const { freightId } = req.params
  const userId = req.user?.userId

  if (!userId) {
    throw new ApiError(401, "User not authenticated")
  }

  const freight = await FreightService.userCompleteFreight(freightId, userId)

  sendResponse(res, {
    statusCode: 200,
    message: "Freight completed successfully",
    data: freight,
  })
})

const driverConfirmPayment = catchAsync(async (req: Request, res: Response) => {
  const { freightId } = req.params
  const driverId = req.user?.userId

  if (!driverId) {
    throw new ApiError(401, "Driver not authenticated")
  }

  const freight = await FreightService.driverConfirmPayment(freightId, driverId)

  sendResponse(res, {
    statusCode: 200,
    message: "Payment confirmed successfully",
    data: freight,
  })
})

const incrementViewRequest = catchAsync(async (req: Request, res: Response) => {
  const { freightId } = req.params

  const freight = await FreightService.incrementViewRequest(freightId)

  sendResponse(res, {
    statusCode: 200,
    message: "View request incremented successfully",
    data: freight,
  })
})

export const FreightController = {
  createFreight,
  findDriver,
  getAvailableFreight,
  makeOffer,
  acceptOffer,
  getFreightDetails,
  startFreight,
  arriveFreight,
  confirmDelivery,
  rateFreight,
  cancelFreight,
  getTracking,
  getUserHistory,
  getDriverActive,
  userCompleteFreight,
  driverConfirmPayment,
  incrementViewRequest,
}
