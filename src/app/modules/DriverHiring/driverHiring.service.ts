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
import { emitToDriver, emitToUser } from "../../helpers/socketHelper";
import { calculateJourneyTimeEstimate } from "../../utils/googleMaps";

const createHiring = async (
  payload: ICreateHiringRequest,
): Promise<DriverHiring> => {
  try {
    const start = new Date(payload.startDateTime);
    const end = new Date(payload.endDateTime);
    const diffMs = end.getTime() - start.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(
      (diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
    );

    const baseDailyRate = 30000;
    const totalEstimatedCost =
      diffDays * baseDailyRate + diffHours * (baseDailyRate / 24);

    let journeyTimeEstimate = null;
    if (payload.pickupLat && payload.pickupLng && payload.destinationLat && payload.destinationLng) {
      journeyTimeEstimate = await calculateJourneyTimeEstimate(
        payload.pickupLat,
        payload.pickupLng,
        payload.destinationLat,
        payload.destinationLng,
        payload.stops
      );
    }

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
        journeyTimeEstimate: journeyTimeEstimate ?? null,
        vehicleOwnership: payload.vehicleOwnership,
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
        ...(payload.vehicleOwnership === "DRIVER_PROVIDES"
          ? {
              requestedVehicleType: payload.requestedVehicleType,
              requestedCarBrand: payload.requestedCarBrand,
              requestedCarModel: payload.requestedCarModel,
              requestedTransmission: payload.requestedTransmission,
            }
          : {}),
        dailyRate: baseDailyRate,
        totalEstimatedCost: totalEstimatedCost,
        offeredPrice: payload.offeredPrice || totalEstimatedCost,
        autoAcceptEnabled: payload.autoAcceptEnabled || false,
        autoAcceptPrice: payload.autoAcceptPrice,
        paymentMethod: payload.paymentMethod,
        specialRequests: payload.specialRequests,
        requestStatus: "PENDING",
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
};

const getAvailableHirings = async (
  driverId: string,
  page: number = 1,
  limit: number = 10,
) => {
  try {
    const skip = (page - 1) * limit;
    const [hirings, total] = await Promise.all([
      prisma.driverHiring.findMany({
        where: {
          requestStatus: "PENDING"
        },
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, profileImage: true },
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
          requestStatus: "PENDING",
          // hiredDriverId: null,
        },
      }),
    ]);

    return {
      total,
      page,
      limit,
      hirings,
    };
  } catch (error) {
    throw new ApiError(
      400,
      `Failed to fetch available hirings: ${(error as Error).message}`,
    );
  }
};

const acceptOffer = async (
  payload: IAcceptHiringOfferRequest,
): Promise<DriverHiring> => {
  try {
    const offer = await prisma.driverHiringOffer.findUnique({
      where: { id: payload.offerId },
    });

    if (!offer) {
      throw new ApiError(404, "Offer not found");
    }

    const hiring = await prisma.driverHiring.findUnique({
      where: { id: offer.hiringId },
    });

    if (!hiring) {
      throw new ApiError(404, "Hiring request not found");
    }

    if (hiring.userId !== payload.userId) {
      throw new ApiError(403, "Unauthorized to accept this offer");
    }

    if (hiring.requestStatus !== "PENDING") {
      throw new ApiError(400, "Hiring request is no longer available");
    }

    const updatedHiring = await prisma.driverHiring.update({
      where: { id: offer.hiringId },
      data: {
        hiredDriverId: offer.driverId,
        requestStatus: "ACCEPTED",
        finalPrice: offer.totalPrice,
        dailyRate: offer.dailyRate,
        acceptedAt: new Date(),
      },
    });

    await prisma.driverHiringOffer.updateMany({
      where: {
        hiringId: offer.hiringId,
        id: { not: payload.offerId },
      },
      data: { status: "REJECTED" },
    });

    await prisma.driverHiringOffer.update({
      where: { id: payload.offerId },
      data: { status: "ACCEPTED" },
    });

    emitToUser(hiring.userId, "offer-accepted", {
      success: true,
      message: "Offer accepted successfully",
      hiringId: hiring.id,
      status: updatedHiring.requestStatus,
    });

    emitToDriver(offer.driverId, "offer-accepted", {
      success: true,
      message: "Offer accepted successfully",
      hiringId: hiring.id,
      status: updatedHiring.requestStatus,
    });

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
};

const makeOffer = async (
  payload: IMakeHiringOfferRequest,
): Promise<DriverHiringOffer> => {
  try {
    const hiring = await prisma.driverHiring.findUnique({
      where: { id: payload.hiringId },
    });

    if (!hiring) {
      throw new ApiError(404, "Hiring request not found");
    }

    if (hiring.requestStatus !== "PENDING") {
      throw new ApiError(400, "Hiring request is no longer available");
    }

    const existingOffer = await prisma.driverHiringOffer.findFirst({
      where: {
        hiringId: payload.hiringId,
        driverId: payload.driverId,
      },
    });

    if (existingOffer) {
      // throw new ApiError(
      //   400,
      //   "You have already made an offer on this hiring request",
      // );
      return existingOffer;
    }

    const referenceRate = hiring.dailyRate || 30000;
    if (payload.dailyRate < referenceRate * 0.7) {
      throw new ApiError(
        400,
        `Offered daily rate is too low (must be at least 70% of base rate: ₦${referenceRate * 0.7})`,
      );
    }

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

    // if (
    //   hiring.autoAcceptEnabled &&
    //   hiring.autoAcceptPrice &&
    //   payload.totalPrice <= hiring.autoAcceptPrice
    // ) {
    //   await acceptOffer({
    //     offerId: offer.id,
    //     userId: hiring.userId,
    //   });
    // } else {
    //   // Fetch driver details to calculate optimal rating and experience
    //   const driverDetails = await prisma.driver.findUnique({
    //     where: { id: payload.driverId },
    //     include: {
    //       user: {
    //         select: {
    //           firstName: true,
    //           middleName: true,
    //           lastName: true,
    //           profileImage: true,
    //           createdAt: true,
    //         },
    //       },
    //       registration: {
    //         include: {
    //           personalInfo: true,
    //         },
    //       },
    //       rideRatings: { select: { rating: true } },
    //       hiringRatings: { select: { rating: true } },
    //       deliveryRatings: { select: { rating: true } },
    //       freightRatings: { select: { rating: true } },
    //     },
    //   });

    //   let averageRating = 0;
    //   let experience = "Less than 1 year";

    //   if (driverDetails) {
    //     const allRatings = [
    //       ...driverDetails.rideRatings.map((r) => r.rating),
    //       ...driverDetails.hiringRatings.map((r) => r.rating),
    //       ...driverDetails.deliveryRatings.map((r) => r.rating),
    //       ...driverDetails.freightRatings.map((r) => r.rating),
    //     ];

    //     averageRating =
    //       allRatings.length > 0
    //         ? parseFloat(
    //             (allRatings.reduce((sum, val) => sum + val, 0) / allRatings.length).toFixed(1)
    //           )
    //         : 0; // Default if no ratings

    //     if (driverDetails.registration?.personalInfo?.experience) {
    //       experience = driverDetails.registration.personalInfo.experience;
    //     } else {
    //       const joinedAt = driverDetails.user?.createdAt || driverDetails.createdAt;
    //       const diffMs = new Date().getTime() - new Date(joinedAt).getTime();
    //       const diffYears = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 365));
    //       if (diffYears > 0) {
    //         experience = `${diffYears} year${diffYears > 1 ? "s" : ""}`;
    //       }
    //     }
    //   }

    //   // PUSH real-time socket event to the User
    //   emitToUser(hiring.userId, "new-hiring-offer", {
    //     success: true,
    //     offer: offer,
    //     driver: driverDetails ? {
    //       firstName: driverDetails.user?.firstName,
    //       middleName: driverDetails.user?.middleName,
    //       lastName: driverDetails.user?.lastName,
    //       profileImage: driverDetails.user?.profileImage,
    //       averageRating,
    //       experience,
    //     } : null,
    //     message: `New offer received: ₦${payload.dailyRate}/day`,
    //     hiringId: payload.hiringId,
    //   });

    //   await NotificationService.sendSingleNotification(
    //     payload.driverId,
    //     hiring.userId,
    //     {
    //       title: "New Hiring Offer",
    //       body: `A driver has made an offer of ₦${payload.dailyRate}/day`,
    //       hiringId: payload.hiringId,
    //     },
    //   );
    // }

    const driverDetails = await prisma.driver.findUnique({
        where: { id: payload.driverId },
        include: {
          user: {
            select: {
              firstName: true,
              middleName: true,
              lastName: true,
              profileImage: true,
              createdAt: true,
            },
          },
          registration: {
            include: {
              personalInfo: true,
            },
          },
          rideRatings: { select: { rating: true } },
          hiringRatings: { select: { rating: true } },
          deliveryRatings: { select: { rating: true } },
          freightRatings: { select: { rating: true } },
        },
      });

      let averageRating = 0;
      let experience = "Less than 1 year";

      if (driverDetails) {
        const allRatings = [
          ...driverDetails.rideRatings.map((r) => r.rating),
          ...driverDetails.hiringRatings.map((r) => r.rating),
          ...driverDetails.deliveryRatings.map((r) => r.rating),
          ...driverDetails.freightRatings.map((r) => r.rating),
        ];

        averageRating =
          allRatings.length > 0
            ? parseFloat(
                (allRatings.reduce((sum, val) => sum + val, 0) / allRatings.length).toFixed(1)
              )
            : 0; // Default if no ratings

        if (driverDetails.registration?.personalInfo?.experience) {
          experience = driverDetails.registration.personalInfo.experience;
        } else {
          const joinedAt = driverDetails.user?.createdAt || driverDetails.createdAt;
          const diffMs = new Date().getTime() - new Date(joinedAt).getTime();
          const diffYears = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 365));
          if (diffYears > 0) {
            experience = `${diffYears} year${diffYears > 1 ? "s" : ""}`;
          }
        }
      }

      // PUSH real-time socket event to the User
      emitToUser(hiring.userId, "new-hiring-offer", {
        success: true,
        offer: offer,
        driver: driverDetails ? {
          firstName: driverDetails.user?.firstName,
          middleName: driverDetails.user?.middleName,
          lastName: driverDetails.user?.lastName,
          profileImage: driverDetails.user?.profileImage,
          averageRating,
          experience,
        } : null,
        message: `New offer received: ₦${payload.dailyRate}/day`,
        hiringId: payload.hiringId,
      });

      await NotificationService.sendSingleNotification(
        payload.driverId,
        hiring.userId,
        {
          title: "New Hiring Offer",
          body: `A driver has made an offer of ₦${payload.dailyRate}/day`,
          hiringId: payload.hiringId,
        },
      );

    return offer;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to make offer: ${(error as Error).message}`,
    );
  }
};

const getHiringDetails = async (hiringId: string, userId: string) => {
  try {
    const hiring = await prisma.driverHiring.findUnique({
      where: { id: hiringId },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, profileImage: true },
        },
        hiredDriver: {
          select: {
            id: true,
            user: {
              select: { phoneNumber: true, profileImage: true, firstName: true, lastName: true, email: true },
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
};

const startHiring = async (
  hiringId: string,
  driverId: string,
): Promise<DriverHiring> => {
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

    if (hiring.requestStatus !== "ACCEPTED") {
      throw new ApiError(400, "Hiring must be accepted before starting");
    }

    const startedHiring = await prisma.driverHiring.update({
      where: { id: hiringId },
      data: {
        requestStatus: "IN_PROGRESS",
        startedAt: new Date(),
      },
    });

    await NotificationService.sendSingleNotification(driverId, hiring.userId, {
      title: "Driver Service Started",
      body: "Your driver has arrived and service has started!",
      hiringId,
    });

    return startedHiring;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to start hiring: ${(error as Error).message}`,
    );
  }
};

const completeHiring = async (
  payload: ICompleteHiringRequest,
): Promise<DriverHiring> => {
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

    if (hiring.requestStatus !== "IN_PROGRESS") {
      throw new ApiError(400, "Hiring is not in progress");
    }

    const completedHiring = await prisma.driverHiring.update({
      where: { id: payload.hiringId },
      data: {
        requestStatus: "COMPLETED",
        completedAt: new Date(),
      },
    });

    await NotificationService.sendSingleNotification(payload.userId, hiring.hiredDriverId!, {
      title: "Service Completed",
      body: "The hiring service has been completed!",
      hiringId: hiring.id,
    });

    return completedHiring;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to complete hiring: ${(error as Error).message}`,
    );
  }
};

const rateHiring = async (
  payload: IRateHiringRequest,
  userId: string,
): Promise<HiringRating> => {
  try {
    const hiring = await prisma.driverHiring.findUnique({
      where: { id: payload.hiringId },
    });

    if (!hiring) {
      throw new ApiError(404, "Hiring request not found");
    }

    // if (hiring.userId !== userId) {
    //   throw new ApiError(403, "Unauthorized - only the user can rate");
    // }

    // if (hiring.requestStatus !== "COMPLETED") {
    //   throw new ApiError(400, "Hiring must be completed to rate");
    // }

    if (payload.rating < 1 || payload.rating > 5) {
      throw new ApiError(400, "Rating must be between 1 and 5");
    }

    const existingRating = await prisma.hiringRating.findUnique({
      where: { hiringId: payload.hiringId },
    });

    if (existingRating) {
      return existingRating;
    }

    if (!hiring.hiredDriverId) {
      throw new ApiError(400, "Cannot rate a hiring that has no driver assigned");
    }

    const rating = await prisma.hiringRating.create({
      data: {
        hiringId: payload.hiringId,
        userId: hiring.userId,
        driverId: hiring.hiredDriverId,
        rating: payload.rating,
        feedback: payload.feedback,
        tags: payload.tags || [],
      },
    });

    await NotificationService.sendSingleNotification(userId, hiring.hiredDriverId, {
      title: "Service Rated",
      body: `You received a ${payload.rating}-star rating for a hiring service`,
      hiringId: hiring.id,
    });

    return rating;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to rate hiring: ${(error as Error).message}`,
    );
  }
};

const getHiringTracking = async (hiringId: string, userId: string) => {
  try {
    const hiring = await prisma.driverHiring.findUnique({
      where: { id: hiringId },
      include: {
        hiredDriver: {
          select: {
            id: true,
            user: { select: { phoneNumber: true, firstName: true, lastName: true } },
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

    if (hiring.userId !== userId && hiring.hiredDriverId !== userId) {
      throw new ApiError(403, "Unauthorized to track this hiring");
    }

    const now = new Date();
    const endDate = new Date(hiring.endDateTime);
    const diffMs = endDate.getTime() - now.getTime();
    const daysRemaining = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const hoursRemaining = Math.floor(
      (diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60),
    );

    return {
      id: hiring.id,
      status: hiring.requestStatus,
      currentLocation: hiring.hiredDriverId
        ? {
            lat: hiring.pickupLat,
            lng: hiring.pickupLng,
          }
        : undefined,
      driver: hiring.hiredDriver
        ? {
          firstName: hiring.hiredDriver.user?.firstName,
          lastName: hiring.hiredDriver.user?.lastName,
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
};

const cancelHiring = async (
  hiringId: string,
  userId: string,
  reason: string,
): Promise<DriverHiring> => {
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

    if (!["PENDING", "ACCEPTED"].includes(hiring.requestStatus)) {
      throw new ApiError(400, "Cannot cancel hiring in this status");
    }

    const cancelledHiring = await prisma.driverHiring.update({
      where: { id: hiringId },
      data: {
        requestStatus: "CANCELLED",
        cancelledAt: new Date(),
        cancelReason: reason,
      },
    });

    if (hiring.hiredDriverId) {
      await NotificationService.sendSingleNotification(userId, hiring.hiredDriverId, {
        title: "Hiring Cancelled",
        body: `The user has cancelled the hiring. Reason: ${reason}`,
        hiringId,
      });
    }

    return cancelledHiring;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to cancel hiring: ${(error as Error).message}`,
    );
  }
};

const getUserHiringHistory = async (
  userId: string,
  page: number = 1,
  limit: number = 10,
) => {
  try {
    const skip = (page - 1) * limit;
    const [hirings, total] = await Promise.all([
      prisma.driverHiring.findMany({
        where: { userId },
        include: {
          hiredDriver: { select: { id: true, user: { select: { firstName: true, lastName: true } } } },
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
};

const getDriverActiveHirings = async (driverId: string) => {
  try {
    const hirings = await prisma.driverHiring.findMany({
      where: {
        hiredDriverId: driverId,
        requestStatus: { in: ["ACCEPTED", "IN_PROGRESS"] },
      },
      include: {
        user: { select: { firstName: true, lastName: true, phoneNumber: true } },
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
};

const raiseFare = async (
  hiringId: string,
  userId: string,
  offeredPrice: number,
  paymentMethod: "CASH" | "CARD" | "BANK_TRANSFER",
  autoAcceptEnabled: boolean,
  autoAcceptPrice: number,
): Promise<DriverHiring> => {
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

    if (hiring.requestStatus !== "PENDING") {
      throw new ApiError(400, "Can only raise fare for pending hirings");
    }

    const newTotalCost =
      hiring.durationDays * offeredPrice +
      hiring.durationHours * (offeredPrice / 24);

    const updatedHiring = await prisma.driverHiring.update({
      where: { id: hiringId },
      data: {
        dailyRate: offeredPrice,
        totalEstimatedCost: newTotalCost,
        offeredPrice: offeredPrice,
        paymentMethod: paymentMethod,
        autoAcceptPrice: autoAcceptPrice,
        autoAcceptEnabled: autoAcceptEnabled,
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
};

const driverArrived = async (
  hiringId: string,
  driverId: string,
): Promise<DriverHiring> => {
  try {
    if (!hiringId || !driverId) throw new ApiError(400, "hiringId and driverId are required");

    const hiring = await prisma.driverHiring.findUnique({
      where: { id: hiringId },
    });

    if (!hiring) {
      throw new ApiError(404, "Hiring request not found");
    }

    if (hiring.hiredDriverId !== driverId) {
      throw new ApiError(403, "Unauthorized to modify this hiring");
    }

    if (hiring.requestStatus !== "ACCEPTED") {
      throw new ApiError(400, "Can only mark as arrived for accepted hirings");
    }

    const updatedHiring = await prisma.driverHiring.update({
      where: { id: hiringId },
      data: {
        driverRideStatus: "ARRIVED",
      },
    });

    // PUSH real-time socket event to the User
      emitToUser(hiring.userId, "driver-arrived", {
        success: true,
        message: `Driver has arrived at the pickup location.`,  
      });

    return updatedHiring;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to mark as arrived: ${(error as Error).message}`,
    );
  }
};

const startRide = async (
  hiringId: string,
  driverId: string,
): Promise<DriverHiring> => {
  try {

    console.log("hiringId", hiringId);
    console.log("driverId", driverId);

    if (!hiringId || !driverId) throw new ApiError(400, "hiringId and driverId are required");

    const hiring = await prisma.driverHiring.findUnique({
      where: { id: hiringId },
    });

    if (!hiring) {
      throw new ApiError(404, "Hiring request not found");
    }

    if (hiring.hiredDriverId !== driverId) {
      throw new ApiError(403, "Unauthorized to modify this hiring");
    }

    if (hiring.requestStatus !== "ACCEPTED") {
      throw new ApiError(400, "Can only start hiring for accepted hirings");
    }

    const updatedHiring = await prisma.driverHiring.update({
      where: { id: hiringId },
      data: {
        driverRideStatus: "IN_RIDE",
        startedAt: new Date(),
      },
    });

    // PUSH real-time socket event to the User
      emitToUser(hiring.userId, "ride-started", {
        success: true,
        message: `Driver has started the ride.`,
      });

    return updatedHiring;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to start hiring: ${(error as Error).message}`,
    );
  }
};


const driverCompleteRide = async (
  hiringId: string,
  driverId: string,
): Promise<DriverHiring> => {
  try {
    if (!hiringId || !driverId) throw new ApiError(400, "hiringId and driverId are required");

    const hiring = await prisma.driverHiring.findUnique({
      where: { id: hiringId },
    });

    if (!hiring) {
      throw new ApiError(404, "Hiring request not found");
    }

    if (hiring.hiredDriverId !== driverId) {
      throw new ApiError(403, "Unauthorized to modify this hiring");
    }

    if (hiring.requestStatus !== "ACCEPTED") {
      throw new ApiError(400, "Can only complete hiring for accepted hirings");
    }

    const updatedHiring = await prisma.driverHiring.update({
      where: { id: hiringId },
      data: {
        driverRideStatus: "COMPLETED",
      },
    });

    // PUSH real-time socket event to the User
      emitToUser(hiring.userId, "ride-completed", {
        success: true,
        "ride-status": true,
        message: `Driver has completed the ride.`,
      });

    return updatedHiring;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to complete hiring: ${(error as Error).message}`,
    );
  }
};

const userCompleteRide = async (
  hiringId: string,
  userId: string,
): Promise<DriverHiring> => {
  try {
    if (!hiringId || !userId) throw new ApiError(400, "hiringId and userId are required");

    const hiring = await prisma.driverHiring.findUnique({
      where: { id: hiringId },
    });

    if (!hiring) {
      throw new ApiError(404, "Hiring request not found");
    }

    if (hiring.userId !== userId) {
      throw new ApiError(403, "Unauthorized to modify this hiring");
    }

    if (hiring.requestStatus !== "ACCEPTED") {
      throw new ApiError(400, "Can only complete hiring for accepted hirings");
    }

    const updatedHiring = await prisma.driverHiring.update({
      where: { id: hiringId },
      data: {
        driverRideStatus: "COMPLETED",
      },
    });

    // PUSH real-time socket event to the Driver
      emitToDriver(hiring.hiredDriverId || "", "ride-completed", {
        success: true,
        "ride-status": true,
        "payment-status": hiring.paymentStatus,
        message: `User has completed the ride.`,
      });


    return updatedHiring;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to complete hiring: ${(error as Error).message}`,
    );
  }
};


const paymentCompleted = async (
  hiringId: string,
  driverId: string,
): Promise<DriverHiring> => {
  try {
    if (!hiringId || !driverId) throw new ApiError(400, "hiringId and driverId are required");

    const hiring = await prisma.driverHiring.findUnique({
      where: { id: hiringId },
    });

    if (!hiring) {
      throw new ApiError(404, "Hiring request not found");
    }

    if (hiring.hiredDriverId !== driverId) {
      throw new ApiError(403, "Unauthorized to modify this hiring");
    }

    if (hiring.requestStatus !== "ACCEPTED") {
      throw new ApiError(400, "Can only complete hiring for accepted hirings");
    }

    const updatedHiring = await prisma.driverHiring.update({
      where: { id: hiringId },
      data: {
        driverRideStatus: "COMPLETED",
      },
    });

    // PUSH real-time socket event to the User
      emitToUser(hiring.userId, "driver-completed", {
        success: true,
        message: `Driver has completed the ride.`,
      });

    return updatedHiring;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to complete hiring: ${(error as Error).message}`,
    );
  }
};



const incrementViewRequest = async (hiringId: string) => {
  try {
    const existingHiring = await prisma.driverHiring.findUnique({
      where: { id: hiringId },
      select: { viewRequests: true, userId: true },
    });

    if (!existingHiring) {
      throw new ApiError(404, "Hiring request not found");
    }

    const currentViews = existingHiring.viewRequests || 0;
    const newViews = currentViews + 1;

    const updatedHiring = await prisma.driverHiring.update({
      where: { id: hiringId },
      data: {
        viewRequests: newViews,
      },
      select: { id: true, viewRequests: true, userId: true },
    });

    emitToUser(existingHiring.userId, "new-view-request", {
      hiringId: updatedHiring.id,
      viewRequests: updatedHiring.viewRequests,
    });

    return updatedHiring;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to update view request: ${(error as Error).message}`,
    );
  }
};

export const DriverHiringService = {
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
  driverArrived,
  startRide,
  userCompleteRide,
  driverCompleteRide,
  paymentCompleted,
  incrementViewRequest,
};
