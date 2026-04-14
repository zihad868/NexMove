import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { DriverHiringService } from "./driverHiring.service";
import ApiError from "../../../errors/ApiErrors";
import { uploadImageToSpaces } from "../../utils/uploadImage";

const createHiring = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "Unauthorized - user ID missing");
  }

  const uploadedFiles = req.files as Express.Multer.File[] | undefined;
  const uploadedCarPictures: string[] = [];

  console.log("Uploaded files:", uploadedFiles);

  if (uploadedFiles && uploadedFiles.length > 0) {
    for (const file of uploadedFiles) {
      if (!file.mimetype.startsWith("image/")) {
        throw new ApiError(
          400,
          "Only image files are accepted for carPictures",
        );
      }
      const imageUrl = await uploadImageToSpaces(file);
      uploadedCarPictures.push(imageUrl);
    }
  }

  console.log("-->", uploadedCarPictures);

  const userVehicleData = req.body.userVehicle
    ? {
        ...req.body.userVehicle,
        carImages: [
          ...(Array.isArray(req.body.userVehicle?.carImages)
            ? req.body.userVehicle.carImages
            : []),
          ...uploadedCarPictures,
        ].filter(Boolean),
      }
    : undefined;

  const hiringData = {
    ...req.body,
    userId,
    carPictures: uploadedCarPictures,
    userVehicle: userVehicleData,
  };

  const result = await DriverHiringService.createHiring(hiringData);

  sendResponse(res, {
    statusCode: 201,
    message: "Driver hiring request created successfully",
    data: result,
  });
});

const getAvailableHirings = catchAsync(async (req: Request, res: Response) => {
  const driverId = req.user?.userId;

  if (!driverId) {
    throw new ApiError(401, "Unauthorized - driver ID missing");
  }

  const { page, limit } = req.query;

  const result = await DriverHiringService.getAvailableHirings(
    driverId,
    page ? parseInt(page as string) : 1,
    limit ? parseInt(limit as string) : 10,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Available hiring requests fetched successfully",
    data: result,
  });
});

const makeOffer = catchAsync(async (req: Request, res: Response) => {
  const driverId = req.user?.userId;

  if (!driverId) {
    throw new ApiError(401, "Unauthorized - driver ID missing");
  }

  const offerData = {
    ...req.body,
    driverId,
  };

  const result = await DriverHiringService.makeOffer(offerData);

  sendResponse(res, {
    statusCode: 201,
    message: "Offer submitted successfully",
    data: result,
  });
});

const acceptOffer = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "Unauthorized - user ID missing");
  }

  const acceptData = {
    ...req.body,
    userId,
  };

  const result = await DriverHiringService.acceptOffer(acceptData);

  sendResponse(res, {
    statusCode: 200,
    message: "Offer accepted successfully",
    data: result,
  });
});

const getHiringDetails = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  const { hiringId } = req.params;

  if (!userId) {
    throw new ApiError(401, "Unauthorized - user ID missing");
  }

  const result = await DriverHiringService.getHiringDetails(hiringId, userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Hiring details fetched successfully",
    data: result,
  });
});

const startHiring = catchAsync(async (req: Request, res: Response) => {
  const driverId = req.user?.userId;
  const { hiringId } = req.params;

  if (!driverId) {
    throw new ApiError(401, "Unauthorized - driver ID missing");
  }

  const result = await DriverHiringService.startHiring(hiringId, driverId);

  sendResponse(res, {
    statusCode: 200,
    message: "Hiring service started successfully",
    data: result,
  });
});

const completeHiring = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "Unauthorized - user ID missing");
  }

  const completeData = {
    ...req.body,
    userId,
  };

  const result = await DriverHiringService.completeHiring(completeData);

  sendResponse(res, {
    statusCode: 200,
    message: "Hiring completed successfully",
    data: result,
  });
});

const rateHiring = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "Unauthorized - user ID missing");
  }

  const result = await DriverHiringService.rateHiring(req.body, userId);

  sendResponse(res, {
    statusCode: 201,
    message: "Hiring rated successfully",
    data: result,
  });
});

const getHiringTracking = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  const { hiringId } = req.params;

  if (!userId) {
    throw new ApiError(401, "Unauthorized - user ID missing");
  }

  const result = await DriverHiringService.getHiringTracking(hiringId, userId);

  sendResponse(res, {
    statusCode: 200,
    message: "Hiring tracking fetched successfully",
    data: result,
  });
});

const cancelHiring = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  const { hiringId } = req.params;
  const { reason } = req.body;

  if (!userId) {
    throw new ApiError(401, "Unauthorized - user ID missing");
  }

  if (!reason) {
    throw new ApiError(400, "Cancel reason is required");
  }

  const result = await DriverHiringService.cancelHiring(
    hiringId,
    userId,
    reason,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Hiring cancelled successfully",
    data: result,
  });
});

const getUserHiringHistory = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;

  if (!userId) {
    throw new ApiError(401, "Unauthorized - user ID missing");
  }

  const { page, limit } = req.query;

  const result = await DriverHiringService.getUserHiringHistory(
    userId,
    page ? parseInt(page as string) : 1,
    limit ? parseInt(limit as string) : 10,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Hiring history fetched successfully",
    data: result,
  });
});

const getDriverActiveHirings = catchAsync(
  async (req: Request, res: Response) => {
    const driverId = req.user?.userId;

    if (!driverId) {
      throw new ApiError(401, "Unauthorized - driver ID missing");
    }

    const result = await DriverHiringService.getDriverActiveHirings(driverId);

    sendResponse(res, {
      statusCode: 200,
      message: "Active hirings fetched successfully",
      data: result,
    });
  },
);

const raiseFare = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  const { hiringId } = req.params;
  const { newDailyRate } = req.body;

  if (!userId) {
    throw new ApiError(401, "Unauthorized - user ID missing");
  }

  if (!newDailyRate) {
    throw new ApiError(400, "New daily rate is required");
  }

  const result = await DriverHiringService.raiseFare(
    hiringId,
    userId,
    newDailyRate,
  );

  sendResponse(res, {
    statusCode: 200,
    message: "Fare raised successfully",
    data: result,
  });
});

export const DriverHiringController = {
  createHiring,
  getAvailableHirings,
  makeOffer,
  acceptOffer,
  getHiringDetails,
  startHiring,
  completeHiring,
  rateHiring,
  getHiringTracking,
  cancelHiring,
  getUserHiringHistory,
  getDriverActiveHirings,
  raiseFare,
};
