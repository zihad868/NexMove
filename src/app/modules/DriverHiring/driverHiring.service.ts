import { DriverHiring, DriverHiringOffer, HiringRating } from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";
import {
  ICreateHiringRequest,
  IMakeHiringOfferRequest,
  IAcceptHiringOfferRequest,
  ICompleteHiringRequest,
  IRateHiringRequest,
} from "./driverHiring.interface";
import { NotificationService } from "../Notification/notification.service";

export class DriverHiringService {
  /**
   * Create a new driver hiring request
   */
  static async createHiring(
    payload: ICreateHiringRequest,
  ): Promise<DriverHiring> {
    try {
      // Calculate duration
      const start = new Date(payload.startDateTime);
      const end = new Date(payload.endDateTime);
      const diffMs = end.getTime() - start.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const diffHours = Math.floor(
        (diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
      );

      // Calculate pricing (base daily rate example: ₦30,000/day)
      const baseDailyRate = 30000;
      const totalEstimatedCost =
        diffDays * baseDailyRate + diffHours * (baseDailyRate / 24);

      // Create hiring request
      const hiring = await prisma.driverHiring.create({
        data: {
          userId: payload.userId,

          startDateTime: start,
          endDateTime: end,
          durationDays: diffDays,
          durationHours: diffHours,

          pickupLat: payload.pickupLat,
          pickupLng: payload.pickupLng,
          pickupAddress: payload.pickupAddress,

          destinationLat: payload.destinationLat,
          destinationLng: payload.destinationLng,
          destinationAddress: payload.destinationAddress,

          vehicleOwnership: payload.vehicleOwnership,

          // If user provides vehicle, create nested record
          ...(payload.vehicleOwnership === "USER_PROVIDES" &&
          payload.userVehicle
            ? {
                userVehicle: {
                  create: {
                    vehicleType: payload.userVehicle.vehicleType,
                    carBrand: payload.userVehicle.carBrand,
                    carModel: payload.userVehicle.carModel,
                    transmission: payload.userVehicle.transmission,
                    licensePlate: payload.userVehicle.licensePlate,
                    carColor: payload.userVehicle.carColor,
                    carImages: payload.userVehicle.carImages || [],
                  },
                },
              }
            : {}),

          // If driver provides vehicle
          ...(payload.vehicleOwnership === "DRIVER_PROVIDES"
            ? {
                requestedVehicleType: payload.requestedVehicleType,
                requestedCarBrand: payload.requestedCarBrand,
                requestedCarModel: payload.requestedCarModel,
                requestedTransmission: payload.requestedTransmission,
              }
            : {}),
           // Sifat
          // dailyRate: baseDailyRate,
          // totalEstimatedCost,
          dailyRate: 0,
          totalEstimatedCost: 0,
          offeredPrice: payload.offeredPrice || totalEstimatedCost,
          autoAcceptEnabled: payload.autoAcceptEnabled || false,
          autoAcceptPrice: payload.autoAcceptPrice,

          paymentMethod: payload.paymentMethod,
          specialRequests: payload.specialRequests,

          status: "PENDING",

          // Create stops if provided
          ...(payload.stops && payload.stops.length > 0
            ? {
                stops: {
                  create: payload.stops.map((stop) => ({
                    sequence: stop.sequence,
                    lat: stop.lat,
                    lng: stop.lng,
                    address: stop.address,
                    status: "PENDING",
                  })),
                },
              }
            : {}),
        },
        include: {
          userVehicle: true,
          stops: true,
        },
      });

      return hiring;
    } catch (error) {
      throw new ApiError(
        400,
        `Failed to create hiring: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Get available driver hiring requests for drivers
   */
  static async getAvailableHirings(
    driverId: string,
    page: number = 1,
    limit: number = 10,
  ) {
    try {
      const skip = (page - 1) * limit;

      const [hirings, total] = await Promise.all([
        prisma.driverHiring.findMany({
          where: {
            status: "PENDING",
            hiredDriverId: null,
          },
          include: {
            user: {
              select: { id: true, name: true, profileImage: true },
            },
            userVehicle: true,
            stops: {
              orderBy: { sequence: "asc" },
            },
            offers: {
              where: { driverId },
            },
          },
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
        }),
        prisma.driverHiring.count({
          where: {
            status: "PENDING",
            hiredDriverId: null,
          },
        }),
      ]);

      return {
        hirings,
        total,
        page,
        limit,
      };
    } catch (error) {
      throw new ApiError(
        400,
        `Failed to fetch available hirings: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Make an offer on a hiring request
   */
  static async makeOffer(
    payload: IMakeHiringOfferRequest,
  ): Promise<DriverHiringOffer> {
    try {
      // Check if hiring exists
      const hiring = await prisma.driverHiring.findUnique({
        where: { id: payload.hiringId },
      });

      if (!hiring) {
        throw new ApiError(404, "Hiring request not found");
      }

      if (hiring.status !== "PENDING") {
        throw new ApiError(400, "Hiring request is no longer available");
      }

      // Check if driver already made an offer
      const existingOffer = await prisma.driverHiringOffer.findFirst({
        where: {
          hiringId: payload.hiringId,
          driverId: payload.driverId,
        },
      });

      if (existingOffer) {
        throw new ApiError(
          400,
          "You have already made an offer on this hiring request",
        );
      }

      // Validate offered price
      if (payload.dailyRate < hiring.dailyRate * 0.7) {
        throw new ApiError(
          400,
          "Offered daily rate is too low (must be at least 70% of base rate)",
        );
      }

      // Create offer
      const offer = await prisma.driverHiringOffer.create({
        data: {
          hiringId: payload.hiringId,
          driverId: payload.driverId,
          dailyRate: payload.dailyRate,
          totalPrice: payload.totalPrice,
          message: payload.message,
          driverProvidesVehicle: payload.driverProvidesVehicle || false,
          vehicleDetails: payload.vehicleDetails,
          status: "PENDING",
        },
      });

      // Check if auto-accept is enabled
      if (
        hiring.autoAcceptEnabled &&
        hiring.autoAcceptPrice &&
        payload.totalPrice <= hiring.autoAcceptPrice
      ) {
        // Auto-accept the offer
        await this.acceptOffer({
          offerId: offer.id,
          userId: hiring.userId,
        });
      } else {
        // Send notification to user
        await NotificationService.sendSingleNotification(
          payload.driverId,
          hiring.userId,
          {
            title: "New Hiring Offer",
            body: `A driver has made an offer of ₦${payload.dailyRate}/day`,
            hiringId: payload.hiringId,
          },
        );
      }

      return offer;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        400,
        `Failed to make offer: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Accept a driver's offer
   */
  static async acceptOffer(
    payload: IAcceptHiringOfferRequest,
  ): Promise<DriverHiring> {
    try {
      // Check if offer exists
      const offer = await prisma.driverHiringOffer.findUnique({
        where: { id: payload.offerId },
      });

      if (!offer) {
        throw new ApiError(404, "Offer not found");
      }

      // Check if user owns the hiring
      const hiring = await prisma.driverHiring.findUnique({
        where: { id: offer.hiringId },
      });

      if (!hiring) {
        throw new ApiError(404, "Hiring request not found");
      }

      if (hiring.userId !== payload.userId) {
        throw new ApiError(403, "Unauthorized to accept this offer");
      }

      if (hiring.status !== "PENDING") {
        throw new ApiError(400, "Hiring request is no longer available");
      }

      // Update hiring with accepted offer
      const updatedHiring = await prisma.driverHiring.update({
        where: { id: offer.hiringId },
        data: {
          hiredDriverId: offer.driverId,
          status: "ACCEPTED",
          finalPrice: offer.totalPrice,
          dailyRate: offer.dailyRate,
          acceptedAt: new Date(),
        },
      });

      // Update all offers
      await prisma.driverHiringOffer.updateMany({
        where: {
          hiringId: offer.hiringId,
          id: { not: payload.offerId },
        },
        data: { status: "REJECTED" },
      });

      // Update accepted offer
      await prisma.driverHiringOffer.update({
        where: { id: payload.offerId },
        data: { status: "ACCEPTED" },
      });

      // Send notification to accepted driver
      await NotificationService.sendSingleNotification(
        payload.userId,
        offer.driverId,
        {
          title: "Offer Accepted",
          body: "Your offer for driver hiring has been accepted!",
          hiringId: offer.hiringId,
        },
      );

      return updatedHiring;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        400,
        `Failed to accept offer: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Get hiring details
   */
  static async getHiringDetails(hiringId: string, userId: string) {
    try {
      const hiring = await prisma.driverHiring.findUnique({
        where: { id: hiringId },
        include: {
          user: {
            select: { id: true, name: true, profileImage: true },
          },
          hiredDriver: {
            select: {
              id: true,
              name: true,
              email: true,
              user: {
                select: { phoneNumber: true, profileImage: true },
              },
            },
          },
          userVehicle: true,
          offers: {
            select: {
              id: true,
              dailyRate: true,
              totalPrice: true,
              status: true,
              message: true,
              driverProvidesVehicle: true,
              vehicleDetails: true,
              createdAt: true,
            },
            orderBy: { createdAt: "desc" },
          },
          stops: {
            orderBy: { sequence: "asc" },
          },
          rating: true,
        },
      });

      if (!hiring) {
        throw new ApiError(404, "Hiring request not found");
      }

      // Check authorization (user or hired driver)
      if (hiring.userId !== userId && hiring.hiredDriverId !== userId) {
        throw new ApiError(403, "Unauthorized to view this hiring request");
      }

      return hiring;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        400,
        `Failed to fetch hiring details: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Start the hiring service
   */
  static async startHiring(
    hiringId: string,
    driverId: string,
  ): Promise<DriverHiring> {
    try {
      const hiring = await prisma.driverHiring.findUnique({
        where: { id: hiringId },
      });

      if (!hiring) {
        throw new ApiError(404, "Hiring request not found");
      }

      if (hiring.hiredDriverId !== driverId) {
        throw new ApiError(403, "Unauthorized - driver mismatch");
      }

      if (hiring.status !== "ACCEPTED") {
        throw new ApiError(400, "Hiring must be accepted before starting");
      }

      const startedHiring = await prisma.driverHiring.update({
        where: { id: hiringId },
        data: {
          status: "IN_PROGRESS",
          startedAt: new Date(),
        },
      });

      // Send notification to user
      await NotificationService.sendSingleNotification(
        driverId,
        hiring.userId,
        {
          title: "Driver Service Started",
          body: "Your driver has arrived and service has started!",
          hiringId: hiringId,
        },
      );

      return startedHiring;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        400,
        `Failed to start hiring: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Complete the hiring
   */
  static async completeHiring(
    payload: ICompleteHiringRequest,
  ): Promise<DriverHiring> {
    try {
      const hiring = await prisma.driverHiring.findUnique({
        where: { id: payload.hiringId },
      });

      if (!hiring) {
        throw new ApiError(404, "Hiring request not found");
      }

      if (hiring.userId !== payload.userId) {
        throw new ApiError(403, "Unauthorized - only the user can complete");
      }

      if (hiring.status !== "IN_PROGRESS") {
        throw new ApiError(400, "Hiring is not in progress");
      }

      const completedHiring = await prisma.driverHiring.update({
        where: { id: payload.hiringId },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
        },
      });

      // Send notification to driver
      await NotificationService.sendSingleNotification(
        payload.userId,
        hiring.hiredDriverId!,
        {
          title: "Service Completed",
          body: "The hiring service has been completed!",
          hiringId: hiring.id,
        },
      );

      return completedHiring;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        400,
        `Failed to complete hiring: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Rate a completed hiring
   */
  static async rateHiring(
    payload: IRateHiringRequest,
    userId: string,
  ): Promise<HiringRating> {
    try {
      const hiring = await prisma.driverHiring.findUnique({
        where: { id: payload.hiringId },
      });

      if (!hiring) {
        throw new ApiError(404, "Hiring request not found");
      }

      if (hiring.userId !== userId) {
        throw new ApiError(403, "Unauthorized - only the user can rate");
      }

      if (hiring.status !== "COMPLETED") {
        throw new ApiError(400, "Hiring must be completed to rate");
      }

      if (payload.rating < 1 || payload.rating > 5) {
        throw new ApiError(400, "Rating must be between 1 and 5");
      }

      // Check if already rated
      const existingRating = await prisma.hiringRating.findUnique({
        where: { hiringId: payload.hiringId },
      });

      if (existingRating) {
        throw new ApiError(400, "Hiring already rated");
      }

      // Create rating
      const rating = await prisma.hiringRating.create({
        data: {
          hiringId: payload.hiringId,
          userId: hiring.userId,
          driverId: hiring.hiredDriverId!,
          rating: payload.rating,
          feedback: payload.feedback,
          tags: payload.tags || [],
        },
      });

      // Send notification to driver
      await NotificationService.sendSingleNotification(
        userId,
        hiring.hiredDriverId!,
        {
          title: "Service Rated",
          body: `You received a ${payload.rating}-star rating for a hiring service`,
          hiringId: hiring.id,
        },
      );

      return rating;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        400,
        `Failed to rate hiring: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Get hiring tracking information
   */
  static async getHiringTracking(hiringId: string, userId: string) {
    try {
      const hiring = await prisma.driverHiring.findUnique({
        where: { id: hiringId },
        include: {
          hiredDriver: {
            select: {
              id: true,
              name: true,
              user: { select: { phoneNumber: true } },
            },
          },
          stops: {
            orderBy: { sequence: "asc" },
          },
          rating: true,
        },
      });

      if (!hiring) {
        throw new ApiError(404, "Hiring request not found");
      }

      // Check authorization
      if (hiring.userId !== userId && hiring.hiredDriverId !== userId) {
        throw new ApiError(403, "Unauthorized to track this hiring");
      }

      // Calculate remaining time
      const now = new Date();
      const endDate = new Date(hiring.endDateTime);
      const diffMs = endDate.getTime() - now.getTime();
      const daysRemaining = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      const hoursRemaining = Math.floor(
        (diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
      );

      return {
        id: hiring.id,
        status: hiring.status,
        currentLocation: hiring.hiredDriverId
          ? {
              lat: hiring.pickupLat,
              lng: hiring.pickupLng,
            }
          : undefined,
        driver: hiring.hiredDriver
          ? {
              name: hiring.hiredDriver.name,
              phone: hiring.hiredDriver.user?.phoneNumber,
              rating: hiring.rating?.rating,
            }
          : undefined,
        stops: hiring.stops,
        startDateTime: hiring.startDateTime,
        endDateTime: hiring.endDateTime,
        daysRemaining: Math.max(0, daysRemaining),
        hoursRemaining: Math.max(0, hoursRemaining),
      };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        400,
        `Failed to fetch tracking: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Cancel a hiring
   */
  static async cancelHiring(
    hiringId: string,
    userId: string,
    reason: string,
  ): Promise<DriverHiring> {
    try {
      const hiring = await prisma.driverHiring.findUnique({
        where: { id: hiringId },
      });

      if (!hiring) {
        throw new ApiError(404, "Hiring request not found");
      }

      if (hiring.userId !== userId) {
        throw new ApiError(403, "Unauthorized to cancel this hiring");
      }

      if (!["PENDING", "ACCEPTED"].includes(hiring.status)) {
        throw new ApiError(400, "Cannot cancel hiring in this status");
      }

      const cancelledHiring = await prisma.driverHiring.update({
        where: { id: hiringId },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancelReason: reason,
        },
      });

      // Notify hired driver if assigned
      if (hiring.hiredDriverId) {
        await NotificationService.sendSingleNotification(
          userId,
          hiring.hiredDriverId,
          {
            title: "Hiring Cancelled",
            body: `The user has cancelled the hiring. Reason: ${reason}`,
            hiringId: hiringId,
          },
        );
      }

      return cancelledHiring;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        400,
        `Failed to cancel hiring: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Get user's hiring history
   */
  static async getUserHiringHistory(
    userId: string,
    page: number = 1,
    limit: number = 10,
  ) {
    try {
      const skip = (page - 1) * limit;

      const [hirings, total] = await Promise.all([
        prisma.driverHiring.findMany({
          where: { userId },
          include: {
            hiredDriver: {
              select: { id: true, name: true },
            },
            rating: true,
            userVehicle: true,
          },
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
        }),
        prisma.driverHiring.count({ where: { userId } }),
      ]);

      return {
        hirings,
        total,
        page,
        limit,
      };
    } catch (error) {
      throw new ApiError(
        400,
        `Failed to fetch hiring history: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Get driver's active hirings
   */
  static async getDriverActiveHirings(driverId: string) {
    try {
      const hirings = await prisma.driverHiring.findMany({
        where: {
          hiredDriverId: driverId,
          status: { in: ["ACCEPTED", "IN_PROGRESS"] },
        },
        include: {
          user: { select: { name: true, phoneNumber: true } },
          stops: { orderBy: { sequence: "asc" } },
          userVehicle: true,
        },
      });

      return hirings;
    } catch (error) {
      throw new ApiError(
        400,
        `Failed to fetch active hirings: ${(error as Error).message}`,
      );
    }
  }

  /**
   * Raise fare for a hiring request (if no offers received)
   */
  static async raiseFare(
    hiringId: string,
    userId: string,
    newDailyRate: number,
  ): Promise<DriverHiring> {
    try {
      const hiring = await prisma.driverHiring.findUnique({
        where: { id: hiringId },
      });

      if (!hiring) {
        throw new ApiError(404, "Hiring request not found");
      }

      if (hiring.userId !== userId) {
        throw new ApiError(403, "Unauthorized to modify this hiring");
      }

      if (hiring.status !== "PENDING") {
        throw new ApiError(400, "Can only raise fare for pending hirings");
      }

      const newTotalCost =
        hiring.durationDays * newDailyRate +
        hiring.durationHours * (newDailyRate / 24);

      const updatedHiring = await prisma.driverHiring.update({
        where: { id: hiringId },
        data: {
          dailyRate: newDailyRate,
          totalEstimatedCost: newTotalCost,
          offeredPrice: newTotalCost,
        },
      });

      return updatedHiring;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        400,
        `Failed to raise fare: ${(error as Error).message}`,
      );
    }
  }
}
