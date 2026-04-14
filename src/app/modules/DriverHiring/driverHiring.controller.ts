import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { DriverHiringService } from "./driverHiring.service";
import ApiError from "../../../errors/ApiErrors";
import { uploadImageToSpaces } from "../../utils/uploadImage";

export class DriverHiringController {
  /**
   * Create a new driver hiring request
   */
  static createHiring = catchAsync(async (req: Request, res: Response) => {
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

    console.log("-->",uploadedCarPictures)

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

  /**
   * Get available hiring requests (for drivers)
   */
  static getAvailableHirings = catchAsync(
    async (req: Request, res: Response) => {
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
    },
  );

  /**
   * Make an offer on a hiring request (driver action)
   */
  static makeOffer = catchAsync(async (req: Request, res: Response) => {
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

  /**
   * Accept a driver's offer (user action)
   */
  static acceptOffer = catchAsync(async (req: Request, res: Response) => {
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

  /**
   * Get hiring details
   */
  static getHiringDetails = catchAsync(async (req: Request, res: Response) => {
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

  /**
   * Start the hiring service (driver action)
   */
  static startHiring = catchAsync(async (req: Request, res: Response) => {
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

  /**
   * Complete the hiring (user action)
   */
  static completeHiring = catchAsync(async (req: Request, res: Response) => {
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

  /**
   * Rate a completed hiring (user action)
   */
  static rateHiring = catchAsync(async (req: Request, res: Response) => {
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

  /**
   * Get hiring tracking information
   */
  static getHiringTracking = catchAsync(async (req: Request, res: Response) => {
    const userId = req.user?.userId;
    const { hiringId } = req.params;

    if (!userId) {
      throw new ApiError(401, "Unauthorized - user ID missing");
    }

    const result = await DriverHiringService.getHiringTracking(
      hiringId,
      userId,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Hiring tracking fetched successfully",
      data: result,
    });
  });

  /**
   * Cancel a hiring
   */
  static cancelHiring = catchAsync(async (req: Request, res: Response) => {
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

  /**
   * Get user's hiring history
   */
  static getUserHiringHistory = catchAsync(
    async (req: Request, res: Response) => {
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
    },
  );

  /**
   * Get driver's active hirings
   */
  static getDriverActiveHirings = catchAsync(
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

  /**
   * Raise fare for a hiring request
   */
  static raiseFare = catchAsync(async (req: Request, res: Response) => {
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
}
