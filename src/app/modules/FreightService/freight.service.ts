import {
  FreightDelivery,
  FreightOffer,
  FreightRating,
  FreightStatus,
  FreightVehicleSize,
  OfferStatus,
  PaymentStatus,
} from "@prisma/client"
import ApiError from "../../../errors/ApiErrors"
import prisma from "../../../shared/prisma"
import { pricingHelper } from "../../utils/pricingHelper"
import {
  IAcceptFreightOfferRequest,
  ICancelFreightRequest,
  IConfirmFreightRequest,
  ICreateFreightRequest,
  IFindDriverFreightRequest,
  IMakeFreightOfferRequest,
  IRateFreightRequest,
} from "./freight.interface"
import { NotificationService } from "../Notification/notification.service"
import {
  emitToDriver,
  emitToDrivers,
  emitToUser,
} from "../../helpers/socketHelper"
import redis from "../../../redis"
import freightPinEmailQueue from "../../../queues/freightPinEmailQueue"
import { firestore } from "firebase-admin"
import { locationTrackingService } from "../Location/location-tracking.service"

const getVehicleMultiplier = (size: FreightVehicleSize): number => {
  switch (size) {
    case "SMALL_TRUCK":
      return 2
    case "VAN":
      return 2.5
    case "BOX_TRUCK":
      return 3
    default:
      return 1
  }
}

const generateDeliveryPin = (): string => {
  return Math.floor(1000 + Math.random() * 9000).toString()
}

const createFreight = async (
  payload: ICreateFreightRequest,
): Promise<FreightDelivery> => {
  try {
    const basePrice = await pricingHelper.calculateBasePrice(
      payload.pickupLat,
      payload.pickupLng,
      payload.destinationLat,
      payload.destinationLng,
    )

    const multiplier = getVehicleMultiplier(payload.vehicleSize)
    const adjustedPrice = basePrice * multiplier

    const freight = await prisma.freightDelivery.create({
      data: {
        userId: payload.userId,
        vehicleSize: payload.vehicleSize,
        paymentMethod: payload.paymentMethod,
        pickupLat: payload.pickupLat,
        pickupLng: payload.pickupLng,
        pickupAddress: payload.pickupAddress,
        destinationLat: payload.destinationLat,
        destinationLng: payload.destinationLng,
        destinationAddress: payload.destinationAddress,
        basePriceGenerated: adjustedPrice,
        offeredPrice: payload.offeredPrice ?? adjustedPrice,
        autoAcceptEnabled: payload.autoAcceptEnabled ?? false,
        autoAcceptPrice: payload.autoAcceptPrice,
        cargoDescription: payload.cargoDescription,
        cargoPhotos: payload.cargoPhotos || [],
        loadersRequired: payload.loadersRequired,
        specialInstructions: payload.specialInstructions,
        receiverName: payload.receiverName,
        receiverPhone: payload.receiverPhone,
        scheduledAt: payload.scheduledAt
          ? new Date(payload.scheduledAt)
          : undefined,
      },
    })

    return freight
  } catch (error) {
    throw new ApiError(
      400,
      `Failed to create freight request: ${(error as Error).message}`,
    )
  }
}

const findDriver = async (
  payload: IFindDriverFreightRequest,
  userId: string,
): Promise<FreightDelivery> => {
  try {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: payload.freightId },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    if (freight.userId !== userId) {
      throw new ApiError(403, "Unauthorized")
    }

    // ── PIN: Use existing, check Redis, or generate ────────────────────────
    let pin = freight.deliveryPin
    const redisPinKey = `freight:pin:${payload.freightId}`

    if (!pin) {
      // Check Redis cache if DB is missing it
      pin = await redis.get(redisPinKey)

      if (!pin) {
        // Generate fresh 4-digit PIN and cache for 24 hours
        pin = generateDeliveryPin()
        await redis.set(redisPinKey, pin, "EX", 86400) // 24 h TTL
      }
    }

    const updatedFreight = await prisma.freightDelivery.update({
      where: { id: payload.freightId },
      data: {
        paymentMethod: payload.paymentMethod ?? freight.paymentMethod,
        offeredPrice: payload.offeredPrice ?? freight.offeredPrice,
        autoAcceptEnabled:
          payload.autoAcceptEnabled ?? freight.autoAcceptEnabled,
        autoAcceptPrice: payload.autoAcceptPrice ?? freight.autoAcceptPrice,
        cargoDescription: payload.cargoDescription ?? freight.cargoDescription,
        loadersRequired: payload.loadersRequired ?? freight.loadersRequired,
        specialInstructions:
          payload.specialInstructions ?? freight.specialInstructions,
        receiverName: payload.receiverName ?? freight.receiverName,
        receiverPhone: payload.receiverPhone ?? freight.receiverPhone,
        deliveryPin: pin,
        status: FreightStatus.PENDING,
      },
      include: {
        user: true,
      },
    })

    emitToDrivers("available-freight-list", {
      success: true,
      shouldRefetch: true,
      event: "FREIGHT_CREATED",
      freight: updatedFreight,
      freightId: freight.id,
      message: "New freight request available",
      timestamp: new Date().toISOString(),
    })


    return updatedFreight
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to initiate driver search: ${(error as Error).message}`,
    )
  }
}

const getAvailableFreight = async (
  driverId: string,
  page: number = 1,
  limit: number = 10,
) => {
  try {
    const skip = (page - 1) * limit

    const [freightRequests, total] = await Promise.all([
      prisma.freightDelivery.findMany({
        where: { status: "PENDING" },
        include: {
          offers: { where: { driverId } },
        },
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      }),
      prisma.freightDelivery.count({
        where: { status: "PENDING", driverId: null },
      }),
    ])

    return { freightRequests, total, page, limit }
  } catch (error) {
    throw new ApiError(
      400,
      `Failed to fetch freight requests: ${(error as Error).message}`,
    )
  }
}

const makeOffer = async (
  payload: IMakeFreightOfferRequest,
): Promise<FreightOffer> => {
  try {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: payload.freightId },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    if (freight.status !== "PENDING") {
      throw new ApiError(400, "Freight request is not available")
    }

    const driver = await prisma.driver.findUnique({
      where: { userId: payload.driverId },
    })

    if (!driver) {
      throw new ApiError(404, "Driver not found")
    }

    const existingOffer = await prisma.freightOffer.findFirst({
      where: { freightId: payload.freightId, driverId: driver.id },
    })

    if (existingOffer) {
      return existingOffer
    }

    const offer = await prisma.freightOffer.create({
      data: {
        freightId: payload.freightId,
        driverId: driver.id,
        offeredPrice: payload.offeredPrice,
        estimatedTimeMin: payload.estimatedTimeMin,
        message: payload.message,
      },
    })

    const driverDetails = await prisma.driver.findUnique({
      where: { id: driver.id },
      include: {
        user: {
          select: {
            firstName: true,
            middleName: true,
            lastName: true,
            profileImage: true,
            createdAt: true,
            phoneNumber: true,
            email: true,
          },
        },
        registration: {
          include: {
            personalInfo: true,
            vehicleInformation: true,
            driverLicense: true,
            vehicleDocuments: true,
          },
        },
        rideRatings: { select: { rating: true } },
        hiringRatings: { select: { rating: true } },
        deliveryRatings: { select: { rating: true } },
        freightRatings: { select: { rating: true } },
      },
    })

    let averageRating = 0

    if (driverDetails) {
      const allRatings = [
        ...((driverDetails as any).rideRatings?.map((r: any) => r.rating) || []),
        ...((driverDetails as any).hiringRatings?.map((r: any) => r.rating) || []),
        ...((driverDetails as any).deliveryRatings?.map((r: any) => r.rating) || []),
        ...((driverDetails as any).freightRatings?.map((r: any) => r.rating) || []),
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
    }

    const [
      completedRidesCount,
      completedCourierCount,
      completedFreightCount,
      completedHiringCount,
    ] = await Promise.all([
      prisma.ride.count({ where: { driverId: driver.id, status: "COMPLETED" } }),
      prisma.courierDelivery.count({ where: { courierId: driver.id, status: "COMPLETED" } }),
      prisma.freightDelivery.count({ where: { driverId: driver.id, status: "COMPLETED" } }),
      prisma.driverHiring.count({ where: { hiredDriverId: driver.id, requestStatus: "COMPLETED" } }),
    ])

    const totalCompletedRides = completedRidesCount + completedCourierCount + completedFreightCount + completedHiringCount

    // PUSH real-time socket event to the User
    emitToUser(freight.userId, "new-freight-offer", {
      success: true,
      offer: offer,
      driver: driverDetails
        ? {
          id: driverDetails.id,
          firstName: (driverDetails as any).user?.firstName,
          middleName: (driverDetails as any).user?.middleName,
          lastName: (driverDetails as any).user?.lastName,
          profileImage: (driverDetails as any).user?.profileImage,
          phoneNumber: (driverDetails as any).user?.phoneNumber,
          email: (driverDetails as any).user?.email,
          isVerified: driverDetails.isVerified,
          averageRating,
          experience: (driverDetails as any).registration?.personalInfo?.experience || 0,
          completedRides: totalCompletedRides,
          registration: (driverDetails as any).registration,
        }
        : null,
      message: `New freight offer received: ₦${payload.offeredPrice}`,
      freightId: payload.freightId,
    })

    await NotificationService.sendSingleNotification(
      payload.driverId,
      freight.userId,
      {
        title: "New freight offer",
        body: `A driver offered ₦${payload.offeredPrice.toFixed(2)}`,
        freightId: payload.freightId,
      },
    )

    return offer
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to make offer: ${(error as Error).message}`,
    )
  }
}

const acceptOffer = async (
  payload: IAcceptFreightOfferRequest,
): Promise<FreightDelivery> => {
  try {
    const offer = await prisma.freightOffer.findUnique({
      where: { id: payload.offerId },
    })

    if (!offer) {
      throw new ApiError(404, "Offer not found")
    }

    const freight = await prisma.freightDelivery.findUnique({
      where: { id: offer.freightId },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    if (freight.userId !== payload.userId) {
      throw new ApiError(403, "Unauthorized to accept this offer")
    }

    // if (freight.status !== "PENDING") {
    //   throw new ApiError(400, "Freight request is no longer open")
    // }

    let pin = freight.deliveryPin
    if (!pin) {
      pin = generateDeliveryPin()
    }

    const updatedFreight = await prisma.freightDelivery.update({
      where: { id: offer.freightId },
      data: {
        driverId: offer.driverId,
        status: FreightStatus.ACCEPTED,
        finalPrice: offer.offeredPrice,
        deliveryPin: pin,
        offers: {
          updateMany: {
            where: { id: { not: payload.offerId } },
            data: { status: OfferStatus.REJECTED },
          },
        },
      },
      include: {
        user: true,
      },
    })

    await prisma.freightOffer.update({
      where: { id: payload.offerId },
      data: { status: OfferStatus.ACCEPTED },
    })

    await NotificationService.sendSingleNotification(
      payload.userId,
      offer.driverId,
      {
        title: "Offer accepted",
        body: "Your freight offer was accepted",
        freightId: offer.freightId,
      },
    )

    console.log('Emitting to driver:', offer.driverId);
    emitToDriver(offer.driverId, "freight-offer-accepted", {
      success: true,
      message: "Offer accepted successfully",
      freightId: offer.freightId,
      status: FreightStatus.ACCEPTED,
    });

    await locationTrackingService.setDriverStatus(offer.driverId, "IN_RIDE");

    const senderEmail = updatedFreight.user?.email
    const senderName =
      `${updatedFreight.user?.firstName} ${updatedFreight.user?.lastName}`.trim() ||
      "Sender"
    const receiverName = updatedFreight.receiverName || "Receiver"
    const pickupAddress = updatedFreight.pickupAddress || ""
    const destinationAddress = updatedFreight.destinationAddress || ""

    if (senderEmail && pin) {
      await freightPinEmailQueue.add(
        `pin-email-sender-${updatedFreight.id}`,
        {
          recipientEmail: senderEmail,
          recipientName: senderName,
          role: "sender",
          pin,
          freightId: updatedFreight.id,
          senderName,
          receiverName,
          pickupAddress,
          destinationAddress,
        },
        { jobId: `sender-pin-${updatedFreight.id}-${Date.now()}` },
      )
    }

    return updatedFreight
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to accept offer: ${(error as Error).message}`,
    )
  }
}

const getFreightDetails = async (freightId: string, requesterId: string) => {
  try {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: freightId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, profileImage: true } },
        driver: {
          select: { id: true, user: { select: { firstName: true, lastName: true, email: true } } },
          include: {
            user: { select: { phoneNumber: true, profileImage: true } },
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
        stops: { orderBy: { sequence: "asc" } },
        rating: true,
      },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    if (freight.userId !== requesterId && freight.driverId !== requesterId) {
      throw new ApiError(403, "Unauthorized to view this freight request")
    }

    return freight
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to fetch freight details: ${(error as Error).message}`,
    )
  }
}


const arriveFreight = async (
  freightId: string,
  driverId: string,
): Promise<FreightDelivery> => {
  try {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: freightId },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    if (freight.driverId !== driverId) {
      throw new ApiError(403, "Unauthorized - driver mismatch")
    }

    // if (freight.status !== FreightStatus.ACCEPTED) {
    //   throw new ApiError(400, "Freight must be accepted before arriving")
    // }

    // PUSH real-time socket event to the User
    emitToUser(freight.userId, "arrive-freight", {
      success: true,
      message: "Driver has arrived at the pickup location",
      freightId,
      status: FreightStatus.ARRIVED,
    })

    await NotificationService.sendSingleNotification(
      driverId,
      freight.userId,
      {
        title: "Driver Arrived",
        body: `Driver has arrived at your pickup location`,
        freightId: freight.id,
      },
    )

    const updated = await prisma.freightDelivery.update({
      where: { id: freightId },
      data: { status: FreightStatus.ARRIVED },
    })

    return updated
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to arrive at freight: ${(error as Error).message}`,
    )
  }
}

const startFreight = async (
  freightId: string,
  driverId: string,
): Promise<FreightDelivery> => {
  try {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: freightId },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    const driver = await prisma.driver.findUnique({
      where: { userId: driverId },
    })

    if (!driver) {
      throw new ApiError(404, "Driver not found")
    }

    if (freight.driverId !== driver.id) {
      throw new ApiError(403, "Unauthorized - driver mismatch")
    }

    // const allowedStatuses: FreightStatus[] = [
    //   FreightStatus.ACCEPTED,
    //   FreightStatus.ARRIVED,
    // ]
    // if (!allowedStatuses.includes(freight.status)) {
    //   throw new ApiError(
    //     400,
    //     "Freight must be accepted or arrived before starting",
    //   )
    // }

    // PUSH real-time socket event to the User
    emitToUser(freight.userId, "start-freight", {
      success: true,
      message: "Freight started successfully",
      freightId,
      status: FreightStatus.IN_PROGRESS,
    })

    await NotificationService.sendSingleNotification(
      driverId,
      freight.userId,
      {
        title: "Freight started",
        body: `Your freight has started`,
        freightId: freight.id,
      },
    )

    await locationTrackingService.setDriverStatus(driverId, "IN_RIDE")

    const driverStatus = await locationTrackingService.getDriverStatus(
      driverId,
    );

    console.log(`Driver status ${driverId}:`, driverStatus);

    const updated = await prisma.freightDelivery.update({
      where: { id: freightId },
      data: { status: FreightStatus.IN_PROGRESS, startedAt: new Date() },
    })

    return updated
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to start freight: ${(error as Error).message}`,
    )
  }
}


const confirmDelivery = async (
  payload: IConfirmFreightRequest,
): Promise<FreightDelivery> => {
  try {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: payload.freightId },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    const driver = await prisma.driver.findUnique({
      where: { userId: payload.driverId },
    })

    if (!driver) {
      throw new ApiError(404, "Driver not found")
    }

    if (freight.driverId !== driver.id) {
      throw new ApiError(403, "Unauthorized - driver mismatch")
    }

    // if (freight.status !== FreightStatus.IN_PROGRESS) {
    //   throw new ApiError(400, "Freight must be in progress to complete")
    // }

    if (freight.deliveryPin !== payload.pin) {
      throw new ApiError(400, "Invalid delivery PIN")
    }

    const completed = await prisma.freightDelivery.update({
      where: { id: payload.freightId },
      data: {
        status: FreightStatus.COMPLETED,
        completedAt: new Date(),
      },
    })

    // 
    emitToUser(freight.userId, "complete-freight", {
      success: true,
      message: "Freight completed successfully",
      status: FreightStatus.COMPLETED,
    })

    await NotificationService.sendSingleNotification(
      payload.driverId,
      freight.userId,
      {
        title: "Freight completed",
        body: "Your freight delivery has been completed",
        freightId: freight.id,
      },
    )

    // TODO: credit driver wallet and allocate admin share once wallet service is available
    await locationTrackingService.setDriverStatus(payload.driverId, "ONLINE_AVAILABLE")

    return completed
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to confirm delivery: ${(error as Error).message}`,
    )
  }
}

const rateFreight = async (
  payload: IRateFreightRequest,
  userId: string,
): Promise<FreightRating> => {
  try {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: payload.freightId },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    if (freight.userId !== userId) {
      throw new ApiError(403, "Only the requester can rate this freight")
    }

    if (freight.status !== FreightStatus.COMPLETED) {
      throw new ApiError(400, "Freight must be completed to rate")
    }

    const existingRating = await prisma.freightRating.findUnique({
      where: { freightId: payload.freightId },
    })

    if (existingRating) {
      throw new ApiError(400, "Freight already rated")
    }

    if (payload.rating < 1 || payload.rating > 5) {
      throw new ApiError(400, "Rating must be between 1 and 5")
    }

    const rating = await prisma.freightRating.create({
      data: {
        freightId: payload.freightId,
        userId: freight.userId,
        driverId: freight.driverId!,
        rating: payload.rating,
        feedback: payload.feedback,
        tags: payload.tags || [],
      },
    })

    await NotificationService.sendSingleNotification(
      freight.userId,
      freight.driverId!,
      {
        title: "Freight rated",
        body: `You received a ${payload.rating}-star rating`,
        freightId: freight.id,
      },
    )

    return rating
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to rate freight: ${(error as Error).message}`,
    )
  }
}

const cancelFreight = async (
  freightId: string,
  userId: string,
  payload: ICancelFreightRequest,
): Promise<FreightDelivery> => {
  try {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: freightId },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    if (freight.userId !== userId) {
      throw new ApiError(403, "Unauthorized to cancel this freight")
    }

    const allowedStatuses: FreightStatus[] = [
      FreightStatus.PENDING,
      FreightStatus.ACCEPTED,
    ]
    if (!allowedStatuses.includes(freight.status)) {
      throw new ApiError(400, "Cannot cancel in the current status")
    }

    const cancelled = await prisma.freightDelivery.update({
      where: { id: freightId },
      data: {
        status: FreightStatus.CANCELLED,
        cancelledAt: new Date(),
        cancelReason: payload.reason,
      },
    })

    if (freight.driverId) {
      await locationTrackingService.setDriverStatus(freight.driverId, "ONLINE_AVAILABLE")
      await NotificationService.sendSingleNotification(
        userId,
        freight.driverId,
        {
          title: "Freight cancelled",
          body: `The requester cancelled the freight: ${payload.reason}`,
          freightId: freightId,
        },
      )
    }

    return cancelled
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to cancel freight: ${(error as Error).message}`,
    )
  }
}

const getTracking = async (freightId: string, requesterId: string) => {
  try {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: freightId },
      include: {
        driver: {
          select: {
            id: true,
            user: { select: { phoneNumber: true, firstName: true, lastName: true, email: true } },
          },
        },
        stops: { orderBy: { sequence: "asc" } },
        rating: true,
      },
    })

    if (!freight) {
      throw new ApiError(404, "Freight request not found")
    }

    if (freight.userId !== requesterId && freight.driverId !== requesterId) {
      throw new ApiError(403, "Unauthorized to track this freight")
    }

    return {
      id: freight.id,
      status: freight.status,
      currentLocation: freight.driverId
        ? { lat: freight.pickupLat, lng: freight.pickupLng }
        : undefined,
      estimatedArrival:
        freight.status === FreightStatus.ACCEPTED
          ? new Date(Date.now() + 30 * 60000)
          : undefined,
      driver: freight.driver
        ? {
          firstName: freight.driver.user?.firstName,
          lastName: freight.driver.user?.lastName,
          phone: freight.driver.user?.phoneNumber,
        }
        : undefined,
      stops: freight.stops,
    }
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(
      400,
      `Failed to fetch freight tracking: ${(error as Error).message}`,
    )
  }
}

const getUserHistory = async (userId: string) => {
  try {
    return prisma.freightDelivery.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    })
  } catch (error) {
    throw new ApiError(
      400,
      `Failed to fetch user freight history: ${(error as Error).message}`,
    )
  }
}

const getDriverActiveFreight = async (driverId: string) => {
  try {
    return prisma.freightDelivery.findMany({
      where: {
        driverId,
        status: { in: [FreightStatus.ACCEPTED, FreightStatus.IN_PROGRESS] },
      },
      orderBy: { createdAt: "desc" },
    })
  } catch (error) {
    throw new ApiError(
      400,
      `Failed to fetch active freight: ${(error as Error).message}`,
    )
  }
}

const userCompleteFreight = async (
  freightId: string,
  userId: string,
): Promise<FreightDelivery> => {
  const freight = await prisma.freightDelivery.findUnique({
    where: { id: freightId },
  })

  if (!freight) {
    throw new ApiError(404, "Freight request not found")
  }

  if (freight.userId !== userId) {
    throw new ApiError(403, "Not authorized to complete this freight")
  }

  const updated = await prisma.freightDelivery.update({
    where: { id: freightId },
    data: {
      status: FreightStatus.COMPLETED,
      completedAt: new Date(),
    },
  })

  if (freight.driverId) {
    await locationTrackingService.setDriverStatus(freight.driverId, "ONLINE_AVAILABLE")
  }

  emitToUser(freight.driverId || "", "freight-completed", {
    success: true,
    freightId,
    status: FreightStatus.COMPLETED,
  })

  if (freight.driverId) {
    emitToDriver(freight.driverId, "freight-completed", {
      success: true,
      freightId,
      status: FreightStatus.COMPLETED,
    })
  }

  return updated
}

const driverConfirmPayment = async (
  freightId: string,
  driverId: string,
) => {
  const freight = await prisma.freightDelivery.findUnique({
    where: { id: freightId },
  })

  if (!freight) {
    throw new ApiError(404, "Freight request not found")
  }

  const driver = await prisma.driver.findUnique({
    where: { userId: driverId },
  })

  if (!driver) {
    throw new ApiError(404, "Driver not found")
  }

  if (freight.driverId !== driver.id) {
    throw new ApiError(403, "Not authorized to confirm payment for this freight")
  }

  const updated = await prisma.freightDelivery.update({
    where: { id: freightId },
    data: { paymentStatus: PaymentStatus.PAID },
  })

  emitToUser(freight.userId, "payment-completed", {
    success: true,
    freightId,
    paymentStatus: PaymentStatus.PAID,
  })

  return updated
}

const incrementViewRequest = async (freightId: string) => {
  try {
    const existingFreight = await prisma.freightDelivery.findUnique({
      where: { id: freightId },
      select: { viewRequests: true, userId: true },
    });

    if (!existingFreight) {
      throw new ApiError(404, "Freight request not found");
    }

    const currentViews = existingFreight.viewRequests || 0;
    const newViews = currentViews + 1;

    const updatedFreight = await prisma.freightDelivery.update({
      where: { id: freightId },
      data: {
        viewRequests: newViews,
      },
      select: { id: true, viewRequests: true, userId: true },
    });

    console.log('userId for socket event:', existingFreight.userId);

    emitToUser(existingFreight.userId, "view-freight-request", {
      freightId: updatedFreight.id,
      viewRequests: updatedFreight.viewRequests,
    });

    return updatedFreight;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      400,
      `Failed to update view request: ${(error as Error).message}`,
    );
  }
};

export const FreightService = {
  getVehicleMultiplier,
  generateDeliveryPin,
  createFreight,
  findDriver,
  getAvailableFreight,
  makeOffer,
  acceptOffer,
  getFreightDetails,
  startFreight,
  confirmDelivery,
  rateFreight,
  cancelFreight,
  getTracking,
  getUserHistory,
  getDriverActiveFreight,
  arriveFreight,
  userCompleteFreight,
  driverConfirmPayment,
  incrementViewRequest,
}
