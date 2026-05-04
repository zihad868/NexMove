import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import ApiError from "../../../errors/ApiErrors";
import { CourierServices } from "./courier.service";

const createDelivery = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const result = await CourierServices.createDelivery({
    ...req.body,
    userId,
  });

  sendResponse(res, {
    statusCode: 201,
    message: "Delivery request created successfully",
    data: result,
  });
});

const getAvailableDeliveries = catchAsync(
  async (req: Request, res: Response) => {
    const courierId = req.user?.userId;
    const { page, limit } = req.query;

    if (!courierId) {
      throw new ApiError(401, "Courier not authenticated");
    }

    const result = await CourierServices.getAvailableDeliveries(
      courierId,
      page ? parseInt(page as string) : 1,
      limit ? parseInt(limit as string) : 10,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Available deliveries fetched successfully",
      data: result,
    });
  },
);

const makeOffer = catchAsync(async (req: Request, res: Response) => {
  const courierId = req.user?.userId;

  if (!courierId) {
    throw new ApiError(401, "Courier not authenticated");
  }

  const offerData = {
    ...req.body,
    courierId,
  };

  const result = await CourierServices.makeOffer(offerData);

  sendResponse(res, {
    statusCode: 201,
    message: "Offer made successfully",
    data: result,
  });
});

const acceptOffer = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const acceptData = {
    ...req.body,
    userId,
  };

  const result = await CourierServices.acceptOffer(acceptData);

  sendResponse(res, {
    statusCode: 200,
    message: "Offer accepted successfully",
    data: result,
  });
});

const getDeliveryDetails = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const result = await CourierServices.getDeliveryDetails(deliveryId, userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Delivery details fetched successfully",
    data: result,
  });
});

const confirmDelivery = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const courierId = req.user?.userId;

  if (!courierId) {
    throw new ApiError(401, "Courier not authenticated");
  }

  const result = await CourierServices.confirmDelivery({
    deliveryId,
    courierId,
    pin: req.body.pin,
  });

  sendResponse(res, {
    statusCode: 200,
    message: "Delivery confirmed successfully",
    data: result,
  });
});

const rateDelivery = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const result = await CourierServices.rateDelivery(
    {
      deliveryId,
      rating: req.body.rating,
      feedback: req.body.feedback,
    },
    userId,
  );

  sendResponse(res, {
    statusCode: 201,
    message: "Delivery rated successfully",
    data: result,
  });
});

const getDeliveryTracking = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const result = await CourierServices.getDeliveryTracking(deliveryId, userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Delivery tracking fetched successfully",
    data: result,
  });
});

const cancelDelivery = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const { reason } = req.body;
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const result = await CourierServices.cancelDelivery(
    deliveryId,
    userId,
    reason,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Delivery cancelled successfully",
    data: result,
  });
});

const startDelivery = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const courierId = req.user?.userId;

  if (!courierId) {
    throw new ApiError(401, "Courier not authenticated");
  }

  const result = await CourierServices.startDelivery(deliveryId, courierId);

  sendResponse(res, {
    statusCode: 200,
    message: "Delivery started successfully",
    data: result,
  });
});

const getUserDeliveryHistory = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    const { page, limit } = req.query;

    if (!userId) {
      throw new ApiError(401, "User not authenticated");
    }

    const result = await CourierServices.getUserDeliveryHistory(
      userId,
      page ? parseInt(page as string) : 1,
      limit ? parseInt(limit as string) : 10,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "User delivery history fetched successfully",
      data: result,
    });
  },
);

const getCourierActiveDeliveries = catchAsync(
  async (req: Request, res: Response) => {
    const courierId = req.user?.userId;

    if (!courierId) {
      throw new ApiError(401, "Courier not authenticated");
    }

    const result = await CourierServices.getCourierActiveDeliveries(courierId);

    sendResponse(res, {
      statusCode: 200,
      message: "Active deliveries fetched successfully",
      data: result,
    });
  },
);

const findDriver = catchAsync(async (req: Request, res: Response) => {
  const result = await CourierServices.findDriver(req.body);

  sendResponse(res, {
    statusCode: 200,
    message: "Driver search initiated successfully",
    data: result,
  });
});

const userCompleteDelivery = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "User not authenticated");
  }

  const result = await CourierServices.userCompleteDelivery(deliveryId, userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Delivery completed successfully",
    data: result,
  });
});

const arriveDelivery = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const courierId = req.user?.userId;

  if (!courierId) {
    throw new ApiError(401, "Courier not authenticated");
  }

  const result = await CourierServices.arriveDelivery(deliveryId, courierId);

  sendResponse(res, {
    statusCode: 200,
    message: "Courier arrived successfully",
    data: result,
  });
});

const driverConfirmPayment = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;
  const courierId = req.user?.userId;

  if (!courierId) {
    throw new ApiError(401, "Courier not authenticated");
  }

  const result = await CourierServices.driverConfirmPayment(
    deliveryId,
    courierId,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Payment confirmed successfully",
    data: result,
  });
});

const incrementViewRequest = catchAsync(async (req: Request, res: Response) => {
  const { deliveryId } = req.params;

  const result = await CourierServices.incrementViewRequest(deliveryId);

  sendResponse(res, {
    statusCode: 200,
    message: "View request incremented successfully",
    data: result,
  });
});

export const CourierController = {
  createDelivery,
  getAvailableDeliveries,
  makeOffer,
  acceptOffer,
  getDeliveryDetails,
  confirmDelivery,
  rateDelivery,
  getDeliveryTracking,
  cancelDelivery,
  startDelivery,
  getUserDeliveryHistory,
  getCourierActiveDeliveries,
  findDriver,
  userCompleteDelivery,
  arriveDelivery,
  driverConfirmPayment,
  incrementViewRequest,
};
