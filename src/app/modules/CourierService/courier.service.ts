import {
  CourierDelivery,
  CourierOffer,
  DeliveryRating,
  PaymentStatus,
  DeliveryStatus,
} from "@prisma/client";
import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";
import { pricingHelper } from "../../utils/pricingHelper";
import {
  ICreateDeliveryRequest,
  IMakeOfferRequest,
  IAcceptOfferRequest,
  IConfirmDeliveryRequest,
  IRateDeliveryRequest,
  IFindDriverRequest,
} from "./courier.interface";
import { calculateJourneyTimeEstimate } from "../../utils/googleMaps";
import { NotificationService } from "../Notification/notification.service";
import redis from "../../../redis";
import courierPinEmailQueue from "../../../queues/courierPinEmailQueue";
import { emitToUser, emitToDrivers, emitToDriver } from "../../helpers/socketHelper";
import { locationTrackingService } from "../Location/location-tracking.service";

// ============ HELPER FUNCTIONS ============

const getVehicleMultiplier = (vehicleType: string): number => {
  const multipliers: Record<string, number> = {
    MOTORCYCLE: 1.0,
    CAR: 1.3,
    VAN: 1.5,
  };
  return multipliers[vehicleType] || 1.0;
};

const generateDeliveryPin = (): string => {
  return Math.floor(1000 + Math.random() * 9000).toString();
};

// ============ SERVICE FUNCTIONS ============

const createDelivery = async (
  payload: ICreateDeliveryRequest,
): Promise<CourierDelivery> => {
  try {
    const basePriceGenerated = await pricingHelper.calculateBasePrice(
      payload.pickupLat,
      payload.pickupLng,
      payload.destinationLat,
      payload.destinationLng,
    );

    const vehicleMultiplier = getVehicleMultiplier(payload.vehicleType);
    const adjustedPrice = basePriceGenerated * vehicleMultiplier;

    let journeyTimeEstimate = null;
    if (payload.pickupLat && payload.pickupLng && payload.destinationLat && payload.destinationLng) {
      journeyTimeEstimate = await calculateJourneyTimeEstimate(
        payload.pickupLat,
        payload.pickupLng,
        payload.destinationLat,
        payload.destinationLng,
      );
    }

    const delivery = await prisma.courierDelivery.create({
      data: {
        userId: payload.userId,
        deliveryType: payload.deliveryType,
        vehicleType: payload.vehicleType,
        paymentMethod: payload.paymentMethod,

        pickupLat: payload.pickupLat,
        pickupLng: payload.pickupLng,
        pickupAddress: payload.pickupAddress,

        destinationLat: payload.destinationLat,
        destinationLng: payload.destinationLng,
        destinationAddress: payload.destinationAddress,

        basePriceGenerated: adjustedPrice,
        offeredPrice: payload.offeredPrice || adjustedPrice,
        autoAcceptEnabled: payload.autoAcceptEnabled || false,
        autoAcceptPrice: payload.autoAcceptPrice,
        journeyTimeEstimate: journeyTimeEstimate,

        packageDescription: payload.packageDescription,
        estimatedWeight: payload.estimatedWeight,
        specialInstructions: payload.specialInstructions,

        senderName: payload.senderName,
        senderPhone: payload.senderPhone,
        senderEmail: payload.senderEmail,

        receiverName: payload.receiverName,
        receiverPhone: payload.receiverPhone,
        receiverEmail: payload.receiverEmail,
      },
    });

    return delivery;
  } catch (error) {
    throw new ApiError(
      400,
      `Failed to create delivery: ${(error as Error).message}`,
    );
  }
};

const getAvailableDeliveries = async (
  courierId: string,
  page: number = 1,
  limit: number = 10,
) => {
  try {
    const skip = (page - 1) * limit;

    const [deliveries, total] = await Promise.all([
      prisma.courierDelivery.findMany({
        where: {
          status: "PENDING",
          // courierId: null,
        },
        include: {
          offers: {
            where: { courierId },
          },
        },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.courierDelivery.count({
        where: {
          status: "PENDING",
          courierId: null,
        },
      }),
    ]);

    return {
      deliveries,
      total,
      page,
      limit,
    };
  } catch (error) {
    throw new ApiError(
      400,
      `Failed to fetch available deliveries: ${(error as Error).message}`,
    );
  }
};

const makeOffer = async (
  payload: IMakeOfferRequest,
): Promise<CourierOffer> => {
  try {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: payload.deliveryId },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    // if (delivery.status !== "PENDING") {
    //   throw new ApiError(400, "Delivery is no longer available");
    // }

    const existingOffer = await prisma.courierOffer.findFirst({
      where: {
        deliveryId: payload.deliveryId,
        courierId: payload.courierId,
      },
    });

    if (existingOffer) {
      throw new ApiError(400, "You have already made an offer on this delivery");
    }

    const basePriceGenerated = delivery.basePriceGenerated;
    if (payload.offeredPrice < basePriceGenerated * 0.8) {
      throw new ApiError(400, "Offered price is too low");
    }

    const offer = await prisma.courierOffer.create({
      data: {
        deliveryId: payload.deliveryId,
        courierId: payload.courierId,
        offeredPrice: payload.offeredPrice,
        estimatedTimeMin: payload.estimatedTimeMin,
        message: payload.message,
        status: "PENDING",
      },
    });

    const driverDetails = await prisma.driver.findUnique({
      where: { id: payload.courierId },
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
    })

    let averageRating = 0
    let experience = "0"

    if (driverDetails) {
      const allRatings = [
        ...driverDetails.rideRatings.map((r) => r.rating),
        ...driverDetails.hiringRatings.map((r) => r.rating),
        ...driverDetails.deliveryRatings.map((r) => r.rating),
        ...driverDetails.freightRatings.map((r) => r.rating),
      ]

      averageRating =
        allRatings.length > 0
          ? parseFloat(
            (
              allRatings.reduce((sum, val) => sum + val, 0) /
              allRatings.length
            ).toFixed(1),
          )
          : 0 // Default if no ratings

      if (driverDetails.registration?.personalInfo?.experience) {
        experience = driverDetails.registration.personalInfo.experience
      } else {
        const joinedAt =
          driverDetails.user?.createdAt || driverDetails.createdAt
        const diffMs = new Date().getTime() - new Date(joinedAt).getTime()
        const diffYears = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 365))
        if (diffYears > 0) {
          experience = `${diffYears} year${diffYears > 1 ? "s" : ""}`
        }
      }
    }

    emitToUser(delivery.userId, "new-courier-offer", {
      success: true,
      offer: offer,
      driver: driverDetails
        ? {
          firstName: driverDetails.user?.firstName,
          middleName: driverDetails.user?.middleName,
          lastName: driverDetails.user?.lastName,
          profileImage: driverDetails.user?.profileImage,
          averageRating,
          experience,
        }
        : null,
      message: `New delivery offer received: ₦${payload.offeredPrice}`,
      deliveryId: payload.deliveryId,
    })

    await NotificationService.sendSingleNotification(
      payload.courierId,
      delivery.userId,
      {
        title: "New Delivery Offer",
        body: `A courier made an offer of ₦${payload.offeredPrice.toFixed(2)}`,
        deliveryId: payload.deliveryId,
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

const acceptOffer = async (
  payload: IAcceptOfferRequest,
): Promise<CourierDelivery> => {
  try {
    const offer = await prisma.courierOffer.findUnique({
      where: { id: payload.offerId },
    });

    if (!offer) {
      throw new ApiError(404, "Offer not found");
    }

    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: offer.deliveryId },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    if (delivery.userId !== payload.userId) {
      throw new ApiError(403, "Unauthorized to accept this offer");
    }

    // if (delivery.status !== "PENDING") {
    //   throw new ApiError(400, "Delivery is no longer available");
    // }

    let pin = delivery.deliveryPin || delivery.pin;
    if (!pin) {
      pin = generateDeliveryPin();
    }

    const updatedDelivery = await prisma.courierDelivery.update({
      where: { id: offer.deliveryId },
      data: {
        courierId: offer.courierId,
        status: "ACCEPTED",
        finalPrice: offer.offeredPrice,
        deliveryPin: pin,
        pin: pin,
        offers: {
          updateMany: {
            where: { id: { not: payload.offerId } },
            data: { status: "REJECTED" },
          },
        },
      },
    });

    await prisma.courierOffer.update({
      where: { id: payload.offerId },
      data: { status: "ACCEPTED" },
    });

    console.log("here i am", updatedDelivery.courierId, offer.courierId);


    // Driver send notification via socket
    emitToUser(updatedDelivery.courierId!, "courier-offer-accepted", {
      success: true,
      message: "Offer accepted successfully",
      deliveryId: offer.deliveryId,
      courierId: offer.courierId,
    });

    await NotificationService.sendSingleNotification(
      delivery.userId,
      offer.courierId,
      {
        title: "Offer Accepted",
        body: `Your offer for delivery has been accepted!`,
        deliveryId: offer.deliveryId,
      },
    );
    await locationTrackingService.setDriverStatus(offer.courierId, "IN_RIDE");

    return updatedDelivery;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to accept offer: ${(error as Error).message}`,
    );
  }
};

const getDeliveryDetails = async (deliveryId: string, userId: string) => {
  try {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: deliveryId },
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, profileImage: true },
        },
        courier: {
          select: { id: true },
          include: {
            user: {
              select: {
                phoneNumber: true,
                profileImage: true,
                firstName: true,
                lastName: true,
                email: true,
              },
            },
          },
        },
        offers: {
          select: {
            id: true,
            offeredPrice: true,
            estimatedTimeMin: true,
            status: true,
            createdAt: true,
          },
        },
        stops: {
          orderBy: { sequence: "asc" },
        },
        rating: true,
      },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    if (delivery.userId !== userId && delivery.courierId !== userId) {
      throw new ApiError(403, "Unauthorized to view this delivery");
    }

    return delivery;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to fetch delivery details: ${(error as Error).message}`,
    );
  }
};

const confirmDelivery = async (
  payload: IConfirmDeliveryRequest,
): Promise<CourierDelivery> => {
  try {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: payload.deliveryId },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    if (delivery.courierId !== payload.courierId) {
      throw new ApiError(403, "Unauthorized - courier mismatch");
    }

    if (delivery.deliveryPin !== payload.pin) {
      throw new ApiError(400, "Invalid delivery PIN");
    }

    // if (delivery.status !== DeliveryStatus.IN_PROGRESS) {
    //   throw new ApiError(400, "Delivery is not in progress");
    // }

    const completedDelivery = await prisma.courierDelivery.update({
      where: { id: payload.deliveryId },
      data: {
        status: DeliveryStatus.COMPLETED,
        completedAt: new Date(),
      },
    });

    emitToUser(delivery.userId, "complete-delivery", {
      success: true,
      message: "Delivery completed successfully",
      status: DeliveryStatus.COMPLETED,
    });

    await NotificationService.sendSingleNotification(
      delivery.courierId!,
      delivery.userId,
      {
        title: "Delivery Completed",
        body: `Your delivery has been completed successfully!`,
        deliveryId: delivery.id,
      },
    );

    await locationTrackingService.setDriverStatus(delivery.courierId!, "ONLINE_AVAILABLE");

    return completedDelivery;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to confirm delivery: ${(error as Error).message}`,
    );
  }
};

const rateDelivery = async (
  payload: IRateDeliveryRequest,
  userId: string,
): Promise<DeliveryRating> => {
  try {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: payload.deliveryId },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    if (delivery.userId !== userId) {
      throw new ApiError(403, "Unauthorized - only the user can rate");
    }

    if (delivery.status !== "COMPLETED") {
      throw new ApiError(400, "Delivery must be completed to rate");
    }

    if (payload.rating < 1 || payload.rating > 5) {
      throw new ApiError(400, "Rating must be between 1 and 5");
    }

    const existingRating = await prisma.deliveryRating.findUnique({
      where: { deliveryId: payload.deliveryId },
    });

    if (existingRating) {
      throw new ApiError(400, "Delivery already rated");
    }

    const rating = await prisma.deliveryRating.create({
      data: {
        deliveryId: payload.deliveryId,
        userId: delivery.userId,
        courierId: delivery.courierId!,
        rating: payload.rating,
        feedback: payload.feedback,
      },
    });

    await NotificationService.sendSingleNotification(
      delivery.userId,
      delivery.courierId!,
      {
        title: "Delivery Rated",
        body: `You received a ${payload.rating}-star rating for a delivery`,
      },
    );

    return rating;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to rate delivery: ${(error as Error).message}`,
    );
  }
};

const getDeliveryTracking = async (deliveryId: string, userId: string) => {
  try {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: deliveryId },
      include: {
        courier: {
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

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    if (delivery.userId !== userId && delivery.courierId !== userId) {
      throw new ApiError(403, "Unauthorized to track this delivery");
    }

    return {
      id: delivery.id,
      status: delivery.status,
      currentLocation: delivery.courierId
        ? {
          lat: delivery.pickupLat,
          lng: delivery.pickupLng,
        }
        : undefined,
      estimatedArrival:
        delivery.status === "ACCEPTED"
          ? new Date(Date.now() + 30 * 60000)
          : undefined,
      courier: delivery.courier
        ? {
          firstName: delivery.courier.user?.firstName,
          lastName: delivery.courier.user?.lastName,
          phone: delivery.courier.user?.phoneNumber,
          rating: delivery.rating?.rating,
        }
        : undefined,
      stops: delivery.stops,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to fetch tracking: ${(error as Error).message}`,
    );
  }
};

const arriveDelivery = async (
  deliveryId: string,
  courierId: string,
): Promise<CourierDelivery> => {
  try {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: deliveryId },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    if (delivery.courierId !== courierId) {
      throw new ApiError(403, "Unauthorized - courier mismatch");
    }

    emitToUser(delivery.userId, "arrive-delivery", {
      success: true,
      message: "Courier has arrived at the pickup location",
      deliveryId,
      status: DeliveryStatus.ARRIVED,
    });

    await NotificationService.sendSingleNotification(
      courierId,
      delivery.userId,
      {
        title: "Courier Arrived",
        body: `Courier has arrived at your pickup location`,
        deliveryId: delivery.id,
      },
    );

    const updated = await prisma.courierDelivery.update({
      where: { id: deliveryId },
      data: { status: DeliveryStatus.ARRIVED },
    });

    return updated;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to arrive at delivery: ${(error as Error).message}`,
    );
  }
};

const cancelDelivery = async (
  deliveryId: string,
  userId: string,
  reason: string,
): Promise<CourierDelivery> => {
  try {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: deliveryId },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    if (delivery.userId !== userId) {
      throw new ApiError(403, "Unauthorized to cancel this delivery");
    }

    if (!["PENDING", "ACCEPTED"].includes(delivery.status)) {
      throw new ApiError(400, "Cannot cancel delivery in this status");
    }

    const cancelledDelivery = await prisma.courierDelivery.update({
      where: { id: deliveryId },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelReason: reason,
      },
    });

    if (delivery.courierId) {
      await locationTrackingService.setDriverStatus(delivery.courierId, "ONLINE_AVAILABLE");
      await NotificationService.sendSingleNotification(
        delivery.userId,
        delivery.courierId,
        {
          title: "Delivery Cancelled",
          body: `The user has cancelled the delivery. Reason: ${reason}`,
          deliveryId: deliveryId,
        },
      );
    }

    return cancelledDelivery;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to cancel delivery: ${(error as Error).message}`,
    );
  }
};

const startDelivery = async (
  deliveryId: string,
  courierId: string,
): Promise<CourierDelivery> => {
  try {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: deliveryId },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    if (delivery.courierId !== courierId) {
      throw new ApiError(403, "Unauthorized - courier mismatch");
    }

    const allowedStatuses: DeliveryStatus[] = [
      DeliveryStatus.ACCEPTED,
      DeliveryStatus.ARRIVED,
    ];
    if (!allowedStatuses.includes(delivery.status)) {
      throw new ApiError(
        400,
        "Delivery must be accepted or arrived before starting",
      );
    }

    emitToUser(delivery.userId, "start-delivery", {
      success: true,
      message: "Delivery started successfully",
      deliveryId,
      status: DeliveryStatus.STARTED,
    });

    await NotificationService.sendSingleNotification(
      courierId,
      delivery.userId,
      {
        title: "Delivery Started",
        body: "Your delivery is on its way!",
        deliveryId: deliveryId,
      },
    );

    const startedDelivery = await prisma.courierDelivery.update({
      where: { id: deliveryId },
      data: {
        status: DeliveryStatus.IN_PROGRESS,
        startedAt: new Date(),
      },
    });

    await locationTrackingService.setDriverStatus(courierId, "IN_RIDE");

    return startedDelivery;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to start delivery: ${(error as Error).message}`,
    );
  }
};

const getUserDeliveryHistory = async (
  userId: string,
  page: number = 1,
  limit: number = 10,
) => {
  try {
    const skip = (page - 1) * limit;

    const [deliveries, total] = await Promise.all([
      prisma.courierDelivery.findMany({
        where: { userId },
        include: {
          courier: {
            select: {
              id: true,
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  email: true,
                  phoneNumber: true,
                  profileImage: true,
                },
              },
            },
          },
          rating: true,
        },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.courierDelivery.count({ where: { userId } }),
    ]);

    return {
      deliveries,
      total,
      page,
      limit,
    };
  } catch (error) {
    throw new ApiError(
      400,
      `Failed to fetch delivery history: ${(error as Error).message}`,
    );
  }
};

const getCourierActiveDeliveries = async (courierId: string) => {
  try {
    const deliveries = await prisma.courierDelivery.findMany({
      where: {
        courierId,
        status: { in: ["ACCEPTED", "IN_PROGRESS"] },
      },
      include: {
        user: { select: { firstName: true, lastName: true, phoneNumber: true } },
        stops: { orderBy: { sequence: "asc" } },
      },
    });

    return deliveries;
  } catch (error) {
    throw new ApiError(
      400,
      `Failed to fetch active deliveries: ${(error as Error).message}`,
    );
  }
};

const userCompleteDelivery = async (
  deliveryId: string,
  userId: string,
): Promise<CourierDelivery> => {
  const delivery = await prisma.courierDelivery.findUnique({
    where: { id: deliveryId },
  });

  if (!delivery) {
    throw new ApiError(404, "Delivery not found");
  }

  if (delivery.userId !== userId) {
    throw new ApiError(403, "Not authorized to complete this delivery");
  }

  const updated = await prisma.courierDelivery.update({
    where: { id: deliveryId },
    data: {
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });

  if (delivery.courierId) {
    emitToUser(delivery.courierId, "delivery-completed", {
      success: true,
      deliveryId,
      status: "COMPLETED",
    });
  }

  return updated;
};

const driverConfirmPayment = async (
  deliveryId: string,
  courierId: string,
) => {
  const delivery = await prisma.courierDelivery.findUnique({
    where: { id: deliveryId },
  });

  if (!delivery) {
    throw new ApiError(404, "Delivery not found");
  }

  if (delivery.courierId !== courierId) {
    throw new ApiError(403, "Not authorized to confirm payment for this delivery");
  }

  const updated = await prisma.courierDelivery.update({
    where: { id: deliveryId },
    data: { paymentStatus: PaymentStatus.PAID },
  });

  emitToUser(delivery.userId, "payment-completed", {
    success: true,
    deliveryId,
    paymentStatus: PaymentStatus.PAID,
  });

  return updated;
};

const incrementViewRequest = async (deliveryId: string) => {
  try {
    const existingDelivery = await prisma.courierDelivery.findUnique({
      where: { id: deliveryId },
      select: { viewRequests: true, userId: true },
    });

    if (!existingDelivery) {
      throw new ApiError(404, "Delivery not found");
    }

    const currentViews = existingDelivery.viewRequests || 0;
    const newViews = currentViews + 1;

    const updatedDelivery = await prisma.courierDelivery.update({
      where: { id: deliveryId },
      data: {
        viewRequests: newViews,
      },
      select: { id: true, viewRequests: true, userId: true },
    });

    emitToUser(existingDelivery.userId, "view-delivery-request", {
      deliveryId: updatedDelivery.id,
      viewRequests: updatedDelivery.viewRequests,
    });

    return updatedDelivery;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to update view request: ${(error as Error).message}`,
    );
  }
};

const findDriver = async (
  payload: IFindDriverRequest,
): Promise<CourierDelivery> => {
  try {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: payload.deliveryId },
    });

    if (!delivery) {
      throw new ApiError(404, "Delivery not found");
    }

    // ── PIN: Use existing, check Redis, or generate ────────────────────────
    let pin = delivery.deliveryPin;
    const redisPinKey = `courier:pin:${payload.deliveryId}`;

    if (!pin) {
      // Check Redis cache if DB is missing it
      pin = await redis.get(redisPinKey);

      if (!pin) {
        // Generate fresh 4-digit PIN and cache for 24 hours
        pin = generateDeliveryPin();
        await redis.set(redisPinKey, pin, "EX", 86400); // 24 h TTL
      }
    }

    // ── Update delivery record ──────────────────────────────────────────────
    // We update even if pin exists to allow updating offeredPrice, emails, etc.
    const updatedDelivery = await prisma.courierDelivery.update({
      where: { id: payload.deliveryId },
      data: {
        offeredPrice: payload.offeredPrice,
        autoAcceptEnabled: payload.autoAcceptEnabled,
        packageDescription: payload.packageDescription,
        estimatedWeight: payload.estimatedWeight,
        specialInstructions: payload.specialInstructions,
        senderName: payload.senderName,
        senderPhone: payload.senderPhone,
        senderEmail: payload.senderEmail,
        receiverName: payload.receiverName,
        receiverPhone: payload.receiverPhone,
        receiverEmail: payload.receiverEmail,
        deliveryPin: pin,
        pin: pin,
        status: "PENDING", // Transition to PENDING to make it visible to drivers
      },
    });

    // ── Resolve names / addresses for emails ────────────────────────────────
    // Use values from updatedDelivery to ensure we have the latest
    const senderName =
      updatedDelivery.senderName || "Sender";
    const receiverName =
      updatedDelivery.receiverName || "Receiver";
    const pickupAddress = updatedDelivery.pickupAddress || "";
    const destinationAddress = updatedDelivery.destinationAddress || "";

    // ── Enqueue PIN email for SENDER ────────────────────────────────────────
    if (pin) {
      await courierPinEmailQueue.add(
        `pin-email-sender-${updatedDelivery.id}`,
        {
          recipientEmail: updatedDelivery.senderEmail,
          recipientName: senderName,
          role: "sender",
          pin,
          deliveryId: updatedDelivery.id,
          senderName,
          receiverName,
          pickupAddress,
          destinationAddress,
        },
        { jobId: `sender-pin-${updatedDelivery.id}-${Date.now()}` } // Ensure uniqueness for retries
      );
    }

    // ── Enqueue PIN email for RECEIVER ──────────────────────────────────────
    if (pin) {
      await courierPinEmailQueue.add(
        `pin-email-receiver-${updatedDelivery.id}`,
        {
          recipientEmail: updatedDelivery.receiverEmail,
          recipientName: receiverName,
          role: "receiver",
          pin,
          deliveryId: updatedDelivery.id,
          senderName,
          receiverName,
          pickupAddress,
          destinationAddress,
        },
        { jobId: `receiver-pin-${updatedDelivery.id}-${Date.now()}` } // Ensure uniqueness for retries
      );
    }

    emitToDrivers("available-courier-list", {
      success: true,
      shouldRefetch: true,
      event: "COURIER_CREATED",
      courier: updatedDelivery,
      deliveryId: updatedDelivery.id,
      message: "New courier request available",
      timestamp: new Date().toISOString(),
    })

    return updatedDelivery;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to initiate driver search: ${(error as Error).message}`,
    );
  }
};

export const CourierServices = {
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
