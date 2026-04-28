import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";
import redis from "../../../redis";
import {
  RideStatus,
  OfferStatus,
  PaymentMethod,
  UserRole,
  PaymentStatus,
} from "@prisma/client";
import {
  ICreateRideRequest,
  ICounterOfferRequest,
  IAcceptOfferRequest,
  IAcceptRideRequest,
  IUserCounterOfferRequest,
  ISelectDriverRequest,
  IUpdateRideRequest,
} from "./ride.interface";
import { locationTrackingService } from "../Location/location-tracking.service";
import { pricingHelper } from "../../utils/pricingHelper";
import { NotificationService } from "../Notification/notification.service";
import rideTimeoutQueue, { rideScheduleQueue } from "../../../queues/rideQueue";
import { emitToDriver, emitToUser } from "../../helpers/socketHelper";
import { calculateJourneyTimeEstimate } from "../../utils/googleMaps";

/**
 * User creates a ride request
 * Automatically finds nearby drivers within radius
 */
const createRide = async (payload: ICreateRideRequest) => {
  const {
    userId,
    pickup,
    destination,
    stops,
    offeredPrice,
    paymentMethod,
    scheduledFor,
  } = payload;

  // Validate scheduled time if provided
  let scheduledDate: Date | undefined;
  if (scheduledFor) {
    const parsed = new Date(scheduledFor);
    if (Number.isNaN(parsed.getTime())) {
      throw new ApiError(400, "Invalid scheduledFor datetime");
    }
    const now = Date.now();
    if (parsed.getTime() - now < 2 * 60 * 1000) {
      throw new ApiError(400, "Scheduled ride must be at least 2 minutes away");
    }
    scheduledDate = parsed;
  }

  // Validate user exists
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new ApiError(404, "User not found");
  }

  // Validate payment method if provided
  if (
    paymentMethod &&
    !Object.values(PaymentMethod).includes(paymentMethod as PaymentMethod)
  ) {
    throw new ApiError(400, "Invalid payment method");
  }

  // Generate base price automatically
  const basePriceGenerated = await pricingHelper.calculateBasePrice(
    pickup.lat,
    pickup.lng,
    destination.lat,
    destination.lng,
    stops,
  );

  let journeyTimeEstimate = null;
  if (pickup.lat && pickup.lng && destination.lat && destination.lng) {
    journeyTimeEstimate = await calculateJourneyTimeEstimate(
      pickup.lat,
      pickup.lng,
      destination.lat,
      destination.lng,
      stops,
    );
  }

  // Use offered price if provided, otherwise use base price
  const finalOfferedPrice = offeredPrice || basePriceGenerated;

  // Normalize payment method (default to CASH)
  const finalPaymentMethod = paymentMethod || PaymentMethod.CASH;

  if (finalOfferedPrice <= 0) {
    throw new ApiError(400, "Offered price must be greater than 0");
  }

  // Create ride with stops
  const ride = await prisma.ride.create({
    data: {
      userId,
      pickupLat: pickup.lat,
      pickupLng: pickup.lng,
      pickupAddress: pickup.address,
      destinationLat: destination.lat,
      destinationLng: destination.lng,
      destinationAddress: destination.address,
      basePriceGenerated,
      journeyTimeEstimate,
      offeredPrice: finalOfferedPrice,
      paymentMethod: finalPaymentMethod,
      status: scheduledDate ? RideStatus.SCHEDULED : RideStatus.PENDING,
      scheduledFor: scheduledDate,
      stops: stops
        ? {
            create: stops.map((stop, index) => ({
              sequence: index + 1,
              lat: stop.lat,
              lng: stop.lng,
              address: stop.address,
              status: "PENDING",
            })),
          }
        : undefined,
    },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phoneNumber: true,
        },
      },
      stops: {
        orderBy: {
          sequence: "asc",
        },
      },
    },
  });

  // If scheduled, enqueue activation job and return early
  if (scheduledDate) {
    const delayMs = Math.max(0, scheduledDate.getTime() - Date.now());

    await rideScheduleQueue.add(
      `ride-schedule-${ride.id}`,
      { rideId: ride.id },
      {
        delay: delayMs,
        jobId: `ride-schedule-${ride.id}`,
      },
    );

    return {
      ride,
      scheduled: true,
      notifiedDrivers: 0,
      driverIds: [],
    };
  }

  // Immediate ride: find nearby drivers (within 7km)
  const nearbyDrivers = await redis.georadius(
    "drivers:live",
    pickup.lng,
    pickup.lat,
    7000, // 7km radius
    "m",
    "WITHCOORD",
    "WITHDIST",
    "ASC",
    "COUNT",
    20,
  );

  const driverIds = nearbyDrivers.map((item: any) => item[0].split(":")[1]);

  // Filter to only include drivers who are ONLINE_AVAILABLE (not IN_RIDE or OFFLINE)
  const availableDriverIds = await Promise.all(
    driverIds.map(async (driverId) => {
      const isAvailable =
        await locationTrackingService.isDriverAvailable(driverId);
      return isAvailable ? driverId : null;
    }),
  ).then((results) => results.filter((id): id is string => id !== null));

  // Map driver IDs to user IDs (FCM token is on User model, not Driver)
  const availableDrivers = await prisma.driver.findMany({
    where: { id: { in: availableDriverIds } },
    select: { id: true, userId: true },
  });

  const availableUserIds = availableDrivers.map((driver) => driver.userId);

  // Send notifications to available nearby drivers in real-time
  if (availableUserIds.length > 0) {
    await NotificationService.sendNotificationToMultipleUsers(
      userId,
      availableUserIds,
      {
        title: "New Ride Available",
        body: `A ride request is available near you. Offered price: ${ride.offeredPrice}`,
        rideId: ride.id,
        pickupLat: ride.pickupLat,
        pickupLng: ride.pickupLng,
        pickupAddress: ride.pickupAddress,
        destinationLat: ride.destinationLat,
        destinationLng: ride.destinationLng,
        destinationAddress: ride.destinationAddress,
        offeredPrice: ride.offeredPrice,
        basePriceGenerated: ride.basePriceGenerated,
        paymentMethod: ride.paymentMethod,
        firstName: ride.user.firstName,
        lastName: ride.user.lastName,
      },
    );
  }

  // Schedule timeout job to auto-cancel ride if no driver accepts (10 minutes)
  await rideTimeoutQueue.add(
    `ride-timeout-${ride.id}`,
    { rideId: ride.id },
    {
      delay: 10 * 60 * 1000, // 10 minutes
      jobId: `ride-timeout-${ride.id}`, // Use consistent jobId for easy removal
    },
  );

  console.log(`Scheduled timeout for ride ${ride.id} in 10 minutes`);

  return {
    ride,
    notifiedDrivers: availableDriverIds.length,
    driverIds: availableDriverIds,
  };
};

/**
 * Get available rides for a driver (within radius)
 */
const getAvailableRidesForDriver = async (
  driverId: string,
  page: number = 1,
  limit: number = 10,
) => {
  // Get driver's current location from Redis
  const driverKey = `driver:${driverId}`;
  let location = await redis.hgetall(driverKey);

  // Backward compatibility: older socket payloads may have used userId as key.
  if (
    !location ||
    Object.keys(location).length === 0 ||
    !location.lat ||
    !location.lng
  ) {
    const driver = await prisma.driver.findUnique({
      where: { id: driverId },
      select: { userId: true },
    });

    if (driver?.userId) {
      location = await redis.hgetall(`driver:${driver.userId}`);
    }
  }

  if (
    !location ||
    Object.keys(location).length === 0 ||
    !location.lat ||
    !location.lng
  ) {
    throw new ApiError(
      400,
      "Driver location not found. Please update location first.",
    );
  }

  const driverLat = parseFloat(location.lat);
  const driverLng = parseFloat(location.lng);

  // Find rides that are PENDING or NEGOTIATING
  // Note: MongoDB/Prisma has issues filtering by null directly, so we fetch and filter in JS
  const allPendingRides = await prisma.ride.findMany({
    where: {
      status: {
        in: [RideStatus.PENDING, RideStatus.NEGOTIATING],
      },
    },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phoneNumber: true,
        },
      },
      stops: {
        orderBy: {
          sequence: "asc",
        },
      },
      offers: {
        where: {
          driverId,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 1,
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  // Filter to only rides without a driver assigned yet
  const unassignedRides = allPendingRides.filter((ride) => !ride.driverId);

  console.log(
    "allPendingRides found:",
    allPendingRides.length,
    "unassigned:",
    unassignedRides.length,
  );

  // Filter by distance (simple calculation - for production use proper geospatial query)
  const nearbyRides = unassignedRides.filter((ride) => {
    const distance = calculateDistance(
      driverLat,
      driverLng,
      ride.pickupLat,
      ride.pickupLng,
    );
    console.log("distance ===>", distance);
    return distance <= 10; // 10km
  });

  // Apply pagination
  const skip = (page - 1) * limit;
  const paginatedRides = nearbyRides.slice(skip, skip + limit);
  const total = nearbyRides.length;

  const data = paginatedRides.map((ride) => ({
    ...ride,
    distance: calculateDistance(
      driverLat,
      driverLng,
      ride.pickupLat,
      ride.pickupLng,
    ).toFixed(2),
    // myLastOffer: ride.offers[0] || null,
  }));

  return {
    total,
    page,
    limit,
    data,
  };
};

/**
 * Driver makes a counter-offer
 */
const makeCounterOffer = async (payload: ICounterOfferRequest) => {
  const { driverId, rideId, offeredPrice, message, arrivingIn } = payload;

  // Validate ride exists and is available
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: { user: true },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  // if (
  //   ride.status === RideStatus.ACCEPTED ||
  //   ride.status === RideStatus.IN_PROGRESS ||
  //   ride.status === RideStatus.COMPLETED ||
  //   ride.status === RideStatus.CANCELLED
  // ) {
  //   throw new ApiError(400, "Ride is no longer available");
  // }

  if (ride.driverId && ride.driverId !== driverId) {
    throw new ApiError(400, "Ride already assigned to another driver");
  }

  // Check if driver already made an offer on this ride
  const existingOffer = await prisma.rideOffer.findFirst({
    where: {
      rideId,
      driverId,
    },
  });

  if (existingOffer) {
    return existingOffer;
  }

  const referencePrice = ride.basePriceGenerated || 0;
  if (offeredPrice < referencePrice * 0.7) {
    throw new ApiError(
      400,
      `Offered price is too low (must be at least 70% of base rate: ₦${(referencePrice * 0.7).toFixed(2)})`,
    );
  }

  // Create counter offer
  const offer = await prisma.rideOffer.create({
    data: {
      rideId,
      driverId,
      offeredPrice,
      message,
      status: OfferStatus.PENDING,
    },
  });

  // Update ride status to NEGOTIATING
  await prisma.ride.update({
    where: { id: rideId },
    data: { status: RideStatus.NEGOTIATING },
  });

  // Fetch driver details to calculate optimal rating and experience
  const driverDetails = await prisma.driver.findUnique({
    where: { id: driverId },
    include: {
      user: {
        select: {
          id: true,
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
            (
              allRatings.reduce((sum, val) => sum + val, 0) / allRatings.length
            ).toFixed(1),
          )
        : 0;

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

  // Notify user about the offer
  await NotificationService.sendSingleNotification(
    driverDetails?.user?.id || driverId,
    ride.userId,
    {
      title: "New Offer Received",
      body: `A driver offered ₦${offeredPrice} for your ride`,
      rideId,
    },
  );

  // Socket notification
  emitToUser(ride.userId, "new-ride-offer", {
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
          arrivingIn,
        }
      : null,
    message: `New offer received: ₦${offeredPrice}`,
    rideId,
  });

  return offer;
};

/**
 * User accepts a counter-offer from a driver
 */
const acceptCounterOffer = async (payload: IAcceptOfferRequest) => {
  const { userId, offerId, rideId } = payload;

  // Validate ride ownership
  const ride = await prisma.ride.findFirst({
    where: {
      id: rideId,
      userId,
    },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found or unauthorized");
  }

  // Get the offer
  const offer = await prisma.rideOffer.findUnique({
    where: { id: offerId },
    include: { driver: true },
  });

  if (!offer || offer.rideId !== rideId) {
    throw new ApiError(404, "Offer not found");
  }

  console.log("offer.driverId", offer.driverId);

  // if (offer.status !== OfferStatus.PENDING) {
  //   throw new ApiError(400, "Offer is no longer available");
  // }

  // Accept this offer and reject others
  await prisma.$transaction([
    // Accept the selected offer
    prisma.rideOffer.update({
      where: { id: offerId },
      data: { status: OfferStatus.ACCEPTED },
    }),
    // Reject other pending offers
    prisma.rideOffer.updateMany({
      where: {
        rideId,
        id: { not: offerId },
        status: OfferStatus.PENDING,
      },
      data: { status: OfferStatus.REJECTED },
    }),
    // Update ride
    prisma.ride.update({
      where: { id: rideId },
      data: {
        driverId: offer.driverId,
        finalPrice: offer.offeredPrice,
        status: RideStatus.ACCEPTED,
      },
    }),
  ]);

  // Remove timeout job since ride is now accepted
  await rideTimeoutQueue.remove(`ride-timeout-${rideId}`);
  console.log(`Removed timeout job for accepted ride ${rideId}`);

  const updatedRide = await prisma.ride.findUnique({
    where: { id: rideId },
    include: {
      user: true,
      driver: {
        include: {
          user: true,
        },
      },
      offers: true,
    },
  });

  if (updatedRide?.driver) {
    // Set driver status to IN_RIDE
    await locationTrackingService.setDriverStatus(offer.driverId, "IN_RIDE");

    // Notify driver that their offer was accepted
    await NotificationService.sendSingleNotification(
      ride.userId,
      offer.driver.userId,
      {
        title: "Offer Accepted",
        body: `${updatedRide.user.firstName} ${updatedRide.user.lastName} has accepted your offer`,
        rideId,
      },
    );

    // Get driver location and send to user
    const driverLocation = await locationTrackingService.getDriverLocation(
      offer.driverId,
    );
    if (driverLocation) {
      // Notify user with driver's location
      await NotificationService.sendSingleNotification("system", ride.userId, {
        title: "Driver Accepted Your Offer",
        body: `${updatedRide.driver.user.firstName} ${updatedRide.driver.user.lastName} has accepted and is heading to your pickup location`,
        rideId,
      });
    }

    // Socket notification to user
    emitToUser(ride.userId, "ride-offer-accepted", {
      success: true,
      message: "Offer accepted successfully",
      rideId,
      ride: updatedRide,
    });

    // Socket notification to driver
    emitToDriver(offer.driverId, "ride-offer-accepted", {
      success: true,
      message: "Offer accepted successfully",
      rideId,
      status: RideStatus.ACCEPTED,
    });
  }

  return updatedRide;
};

/**
 * Driver accepts the ride at user's original price
 * Creates an offer at the user's price - does NOT immediately assign driver
 * Multiple drivers can accept, user will choose later
 */
const acceptRideDirectly = async (payload: IAcceptRideRequest) => {
  const { driverId, rideId } = payload;

  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: { user: true },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  if (
    ride.status !== RideStatus.PENDING &&
    ride.status !== RideStatus.NEGOTIATING
  ) {
    throw new ApiError(400, "Ride is no longer available");
  }

  if (ride.driverId) {
    throw new ApiError(400, "Ride already assigned to a driver");
  }

  // Check if driver already made an offer for this ride
  const existingOffer = await prisma.rideOffer.findFirst({
    where: {
      rideId,
      driverId,
      status: OfferStatus.PENDING,
    },
  });

  if (existingOffer) {
    throw new ApiError(400, "You have already made an offer for this ride");
  }

  // Validate driver
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    include: { user: true },
  });

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  // Create offer at user's original price
  const offer = await prisma.rideOffer.create({
    data: {
      rideId,
      driverId,
      offeredPrice: ride.offeredPrice || ride.basePriceGenerated,
      message: "I accept your offered price",
      status: OfferStatus.PENDING,
    },
    include: {
      driver: {
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phoneNumber: true,
            },
          },
        },
      },
    },
  });

  // Update ride status to NEGOTIATING if it was PENDING
  if (ride.status === RideStatus.PENDING) {
    await prisma.ride.update({
      where: { id: rideId },
      data: { status: RideStatus.NEGOTIATING },
    });
  }

  // Notify user about the acceptance
  await NotificationService.sendSingleNotification(
    driver.user.id,
    ride.userId,
    {
      title: "Driver Accepted Your Ride",
      body: `${driver.user.firstName} ${driver.user.lastName} is ready to take your ride at ₦${offer.offeredPrice}`,
      rideId,
    },
  );

  // Socket notification
  emitToUser(ride.userId, "ride-accepted", {
    success: true,
    offer: {
      ...offer,
      driver: {
        firstName: driver.user.firstName,
        lastName: driver.user.lastName,
        profileImage: driver.user.profileImage,
      },
    },
    rideId,
  });

  return offer;
};

/**
 * Get ride details by ID
 */
const getRideById = async (rideId: string, requesterId: string) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phoneNumber: true,
        },
      },
      driver: {
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phoneNumber: true,
            },
          },
        },
      },
      stops: {
        orderBy: {
          sequence: "asc",
        },
      },
      offers: {
        include: {
          driver: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  console.log(ride.userId, requesterId);

  // Authorization check (user or driver can view)
  const isAuthorized =
    ride.userId === requesterId ||
    ride.driverId === requesterId ||
    ride.offers.some((offer) => offer.driverId === requesterId);

  const isAdmin = await prisma.user.findUnique({
    where: { id: requesterId },
  });

  const userRole = isAdmin?.role;

  if (
    !isAuthorized &&
    userRole !== UserRole.ADMIN &&
    userRole !== UserRole.SUPER_ADMIN
  ) {
    throw new ApiError(403, "Not authorized to view this ride");
  }

  return ride;
};

/**
 * Get user's rides
 */
const getUserRides = async (userId: string, query: any) => {
  const { page = 1, limit = 10 } = query;
  const skip = (Number(page) - 1) * Number(limit);

  const whereConditions: any = { userId };

  console.log(query);

  if (query.status) {
    whereConditions.status = query.status;
  }

  const rides = await prisma.ride.findMany({
    where: whereConditions,
    include: {
      driver: {
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phoneNumber: true,
            },
          },
        },
      },
      stops: {
        orderBy: {
          sequence: "asc",
        },
      },
      offers: {
        include: {
          driver: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        skip,
        take: Number(limit),
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return rides;
};

/**
 * Get driver's rides (accepted and in-progress)
 */
const getDriverRides = async (driverId: string) => {
  const rides = await prisma.ride.findMany({
    where: { driverId },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phoneNumber: true,
        },
      },
      stops: {
        orderBy: {
          sequence: "asc",
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return rides;
};

/**
 * Update ride status (e.g., start trip, complete trip)
 */
const updateRideStatus = async (
  rideId: string,
  status: RideStatus,
  userId: string,
  cancelReason?: string,
) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: {
      user: true,
      driver: {
        include: {
          user: true,
        },
      },
      stops: true,
    },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  // Check if user is the ride owner
  const isRideUser = ride.userId === userId;

  // Check if user is the assigned driver
  let isRideDriver = false;
  if (ride.driverId) {
    const driver = await prisma.driver.findUnique({
      where: { id: ride.driverId },
      select: { userId: true },
    });
    isRideDriver = driver?.userId === userId;
  }

  // Must be either the ride owner or assigned driver
  // if (!isRideUser && !isRideDriver) {
  //   throw new ApiError(403, "Not authorized to update this ride");
  // }

  // Handle status transitions with notifications
  const updateData: any = { status };

  if (status === RideStatus.IN_PROGRESS) {
    // Driver has picked up the user
    updateData.startedAt = new Date();

    if (ride.driver) {
      await NotificationService.sendSingleNotification("system", ride.userId, {
        title: "Ride Started",
        body: `${ride.driver.user.firstName} ${ride.driver.user.lastName} has started your ride. ETA: 15 minutes`,
        rideId,
      });
    }
    emitToUser(ride.userId, "ride-progress", {
      success: true,
      rideId,
      status: RideStatus.IN_PROGRESS,
    });
  } else if (status === RideStatus.COMPLETED) {
    // Ride completed
    updateData.completedAt = new Date();

    if (ride.driver) {
      const duration = ride.startedAt
        ? Math.round((new Date().getTime() - ride.startedAt.getTime()) / 60000)
        : 0;

      // Set driver status back to ONLINE_AVAILABLE
      await locationTrackingService.setDriverStatus(
        ride.driverId!,
        "ONLINE_AVAILABLE",
      );

      await NotificationService.sendNotificationToMultipleUsers(
        "system",
        [ride.driver.userId, ride.userId],
        {
          title: "Ride Completed",
          body: `Ride completed. Total amount: ₹${ride.finalPrice ?? ride.offeredPrice ?? 0}`,
          rideId,
          finalPrice: ride.finalPrice ?? ride.offeredPrice ?? 0,
          duration,
        },
      );
    }
    emitToUser(ride.userId, "ride-completed", { success: true, rideId });
    if (ride.driver) {
      emitToDriver(ride.driverId!, "ride-completed", { success: true, rideId });
    }
  } else if (status === RideStatus.CANCELLED) {
    // Ride cancelled
    updateData.cancelledAt = new Date();
    const cancelledBy = isRideUser ? "user" : "driver";
    updateData.cancelReason = cancelReason || `Cancelled by ${cancelledBy}`;

    if (ride.driver) {
      // Set driver status back to ONLINE_AVAILABLE
      await locationTrackingService.setDriverStatus(
        ride.driverId!,
        "ONLINE_AVAILABLE",
      );

      await NotificationService.sendNotificationToMultipleUsers(
        "system",
        [ride.driver.userId, ride.userId],
        {
          title: "Ride Cancelled",
          body: `Ride cancelled by ${cancelledBy}`,
          rideId,
          cancelledBy,
        },
      );
    }
    emitToUser(ride.userId, "ride-cancelled", {
      success: true,
      rideId,
      cancelledBy,
    });
    if (ride.driver) {
      emitToDriver(ride.driverId!, "ride-cancelled", {
        success: true,
        rideId,
        cancelledBy,
      });
    }
  } else if (status === RideStatus.ARRIVED) {
    if (ride.driver) {
      await NotificationService.sendSingleNotification("system", ride.userId, {
        title: "Driver Arrived",
        body: `${ride.driver.user.firstName} ${ride.driver.user.lastName} has arrived at your pickup location`,
        rideId,
      });
    }
    emitToUser(ride.userId, "driver-arrived", { success: true, rideId });
  } else if (status === RideStatus.START) {
        updateData.startedAt = new Date();

    if (ride.driver) {
      await NotificationService.sendSingleNotification("system", ride.userId, {
        title: "Ride Started",
        body: `${ride.driver.user.firstName} ${ride.driver.user.lastName} has started your ride. ETA: 15 minutes`,
        rideId,
      });
    }
    emitToUser(ride.userId, "ride-start", {
      success: true,
      rideId,
      status: RideStatus.START,
    });
  }

  const updatedRide = await prisma.ride.update({
    where: { id: rideId },
    data: updateData,
    include: {
      user: true,
      driver: {
        include: {
          user: true,
        },
      },
      stops: {
        orderBy: {
          sequence: "asc",
        },
      },
    },
  });

  return updatedRide;
};

/**
 * Reject a ride
 */
const rejectRide = async (rideId: string, userId: string, reason?: string) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: {
      user: true,
      driver: {
        include: {
          user: true,
        },
      },
    },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  // Check roles
  const isRideUser = ride.userId === userId;
  let isRideDriver = false;
  if (ride.driverId) {
    const driver = await prisma.driver.findUnique({
      where: { id: ride.driverId },
      select: { userId: true },
    });
    isRideDriver = driver?.userId === userId;
  }

  const cancelledBy = isRideUser ? "user" : isRideDriver ? "driver" : "system";
  const finalReason = reason || `Rejected by ${cancelledBy}`;

  // Use updateRideStatus logic for consistency
  return await updateRideStatus(
    rideId,
    RideStatus.CANCELLED,
    userId,
    finalReason,
  );
};

/**
 * Cancel a ride
 */
const cancelRide = async (rideId: string, userId: string, reason?: string) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: {
      user: true,
      driver: {
        include: {
          user: true,
        },
      },
    },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  // Check roles
  const isRideUser = ride.userId === userId;
  let isRideDriver = false;
  if (ride.driverId) {
    const driver = await prisma.driver.findUnique({
      where: { id: ride.driverId },
      select: { userId: true },
    });
    isRideDriver = driver?.userId === userId;
  }

  const cancelledBy = isRideUser ? "user" : isRideDriver ? "driver" : "system";
  const finalReason = reason || `Cancelled by ${cancelledBy}`;

  // Use updateRideStatus logic for consistency
  return await updateRideStatus(
    rideId,
    RideStatus.CANCELLED,
    userId,
    finalReason,
  );
};


/**
 * Driver arrived at pickup location
 */

const driverInProgress = async (rideId: string, driverId: string) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  if (ride.driverId !== driverId) {
    throw new ApiError(403, "Not authorized");
  }

  return await updateRideStatus(rideId, RideStatus.IN_PROGRESS, ride.userId);
};

const driverArrived = async (rideId: string, driverId: string) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  if (ride.driverId !== driverId) {
    throw new ApiError(403, "Not authorized");
  }

  return await updateRideStatus(rideId, RideStatus.ARRIVED, ride.userId);
};

/**
 * Start the ride trip
 */
const startRide = async (rideId: string, driverId: string) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  if (ride.driverId !== driverId) {
    throw new ApiError(403, "Not authorized");
  }

  return await updateRideStatus(rideId, RideStatus.START, ride.userId);
};

/**
 * Driver completes the ride
 */
const driverCompleteRide = async (rideId: string, driverId: string) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  if (ride.driverId !== driverId) {
    throw new ApiError(403, "Not authorized");
  }

  return await updateRideStatus(rideId, RideStatus.COMPLETED, ride.userId);
};

/**
 * User completes the ride
 */
const userCompleteRide = async (rideId: string, userId: string) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  if (ride.userId !== userId) {
    throw new ApiError(403, "Not authorized");
  }

  return await updateRideStatus(rideId, RideStatus.COMPLETED, userId);
};

/**
 * Payment completed for the ride
 */
const paymentCompleted = async (rideId: string, driverId: string) => {
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  if (ride.driverId !== driverId) {
    throw new ApiError(403, "Not authorized");
  }

  // update ride status to payment completed
  const updateStatus = await prisma.ride.update({
    where: { id: rideId },
    data: { paymentStatus: PaymentStatus.PAID },
  });

  emitToUser(ride.userId, "payment-completed", { success: true, rideId, paymentStatus: PaymentStatus.PAID });

  return { updateStatus};
};

// Helper: Calculate distance between two coordinates (Haversine formula)
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  console.log("calculateDistance");
  const R = 6371; // Radius of Earth in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  console.log("distance: " + R * c);
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

/**
 * Toggle auto-accept for a ride
 */
const toggleAutoAccept = async (
  rideId: string,
  userId: string,
  autoAcceptEnabled: boolean,
  autoAcceptPrice?: number,
) => {
  // Verify ride ownership
  const ride = await prisma.ride.findFirst({
    where: {
      id: rideId,
      userId,
    },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found or unauthorized");
  }

  // Only allow toggling for PENDING or NEGOTIATING rides
  if (
    ride.status !== RideStatus.PENDING &&
    ride.status !== RideStatus.NEGOTIATING
  ) {
    throw new ApiError(
      400,
      "Can only enable auto-accept for pending or negotiating rides",
    );
  }

  // Update auto-accept settings
  const updatedRide = await prisma.ride.update({
    where: { id: rideId },
    data: {
      autoAcceptEnabled,
      autoAcceptPrice: autoAcceptEnabled ? autoAcceptPrice : null,
    },
    include: {
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phoneNumber: true,
        },
      },
      driver: {
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phoneNumber: true,
            },
          },
        },
      },
      stops: {
        orderBy: {
          sequence: "asc",
        },
      },
    },
  });

  return updatedRide;
};

/**
 * User rates a driver after a completed ride
 */
const rateRide = async (payload: {
  rideId: string;
  userId: string;
  rating: number;
  comment?: string;
  tags?: string[];
}) => {
  const { rideId, userId, rating, comment, tags } = payload;

  if (rating < 1 || rating > 5) {
    throw new ApiError(400, "Rating must be between 1 and 5");
  }

  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    include: { rating: true },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found");
  }

  if (ride.userId !== userId) {
    throw new ApiError(403, "Only the passenger can rate this ride");
  }

  if (ride.status !== RideStatus.COMPLETED) {
    throw new ApiError(400, "Ride must be completed before rating");
  }

  if (!ride.driverId) {
    throw new ApiError(400, "No driver assigned to this ride");
  }

  if (ride.rating) {
    throw new ApiError(400, "You have already rated this ride");
  }

  const rideRating = await prisma.rideRating.create({
    data: {
      rideId,
      userId,
      driverId: ride.driverId,
      rating,
      comment,
      tags: tags || [],
    },
  });

  // Notify the driver
  await NotificationService.sendSingleNotification(userId, ride.driverId, {
    title: "New Rating Received",
    body: `You received a ${rating}-star rating for a ride`,
    rideId,
  });

  return rideRating;
};

/**
 * User makes counter-offer to specific drivers
 * User can adjust price (increase/decrease) and send to one or multiple drivers
 */
const userCounterOffer = async (payload: IUserCounterOfferRequest) => {
  const { userId, rideId, driverIds, offeredPrice, message } = payload;

  // Validate ride ownership
  const ride = await prisma.ride.findFirst({
    where: {
      id: rideId,
      userId,
    },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found or unauthorized");
  }

  if (
    ride.status === RideStatus.ACCEPTED ||
    ride.status === RideStatus.IN_PROGRESS
  ) {
    throw new ApiError(400, "Ride is no longer available for negotiation");
  }

  if (ride.driverId) {
    throw new ApiError(400, "Ride already assigned to a driver");
  }

  if (offeredPrice <= 0) {
    throw new ApiError(400, "Offered price must be greater than 0");
  }

  // Validate all drivers exist
  const drivers = await prisma.driver.findMany({
    where: {
      id: { in: driverIds },
    },
    include: {
      user: true,
    },
  });

  if (drivers.length !== driverIds.length) {
    throw new ApiError(404, "One or more drivers not found");
  }

  // Update ride's offered price
  await prisma.ride.update({
    where: { id: rideId },
    data: {
      offeredPrice,
      status: RideStatus.NEGOTIATING,
    },
  });

  // Send notifications to all selected drivers
  const driverUserIds = drivers.map((driver) => driver.userId);

  await NotificationService.sendNotificationToMultipleUsers(
    userId,
    driverUserIds,
    {
      title: "New Counter-Offer",
      body: `User adjusted price to ₦${offeredPrice}. ${message || ""}`,
      rideId,
      offeredPrice,
      message,
    },
  );

  return {
    rideId,
    offeredPrice,
    notifiedDrivers: drivers.length,
    drivers: drivers.map((d) => ({
      id: d.id,
      firstName: d.user.firstName,
      lastName: d.user.lastName,
      phoneNumber: d.user.phoneNumber,
    })),
  };
};

/**
 * User selects a driver from all available offers
 * This is the final step - assigns the ride to chosen driver
 */
const selectDriver = async (payload: ISelectDriverRequest) => {
  const { userId, rideId, driverId } = payload;

  // Validate ride ownership
  const ride = await prisma.ride.findFirst({
    where: {
      id: rideId,
      userId,
    },
    include: {
      user: true,
    },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found or unauthorized");
  }

  if (ride.driverId) {
    throw new ApiError(400, "Ride already assigned to a driver");
  }

  if (
    ride.status === RideStatus.ACCEPTED ||
    ride.status === RideStatus.IN_PROGRESS
  ) {
    throw new ApiError(400, "Ride is no longer available");
  }

  // Check if driver has a pending offer for this ride
  const driverOffer = await prisma.rideOffer.findFirst({
    where: {
      rideId,
      driverId,
      status: OfferStatus.PENDING,
    },
  });

  if (!driverOffer) {
    throw new ApiError(404, "No pending offer from this driver");
  }

  // Validate driver exists
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
    include: { user: true },
  });

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  // Accept the selected driver's offer and reject all others
  await prisma.$transaction([
    // Accept selected driver's offer
    prisma.rideOffer.update({
      where: { id: driverOffer.id },
      data: { status: OfferStatus.ACCEPTED },
    }),
    // Reject all other pending offers
    prisma.rideOffer.updateMany({
      where: {
        rideId,
        id: { not: driverOffer.id },
        status: OfferStatus.PENDING,
      },
      data: { status: OfferStatus.REJECTED },
    }),
    // Assign driver to ride
    prisma.ride.update({
      where: { id: rideId },
      data: {
        driverId,
        finalPrice: driverOffer.offeredPrice,
        status: RideStatus.ACCEPTED,
      },
    }),
  ]);

  // Remove timeout job since ride is now accepted
  await rideTimeoutQueue.remove(`ride-timeout-${rideId}`);
  console.log(`Removed timeout job for accepted ride ${rideId}`);

  // Set driver status to IN_RIDE
  await locationTrackingService.setDriverStatus(driverId, "IN_RIDE");

  // Get updated ride with all details
  const updatedRide = await prisma.ride.findUnique({
    where: { id: rideId },
    include: {
      user: true,
      driver: {
        include: {
          user: true,
        },
      },
      stops: {
        orderBy: {
          sequence: "asc",
        },
      },
      offers: {
        include: {
          driver: {
            include: {
              user: true,
            },
          },
        },
        orderBy: {
          createdAt: "desc",
        },
      },
    },
  });

  // Notify selected driver
  await NotificationService.sendSingleNotification(userId, driver.userId, {
    title: "You Got the Ride!",
    body: `${ride.user.firstName} ${ride.user.lastName} selected you for the ride at ₦${driverOffer.offeredPrice}`,
    rideId,
  });

  // Notify rejected drivers
  const rejectedOffers = await prisma.rideOffer.findMany({
    where: {
      rideId,
      status: OfferStatus.REJECTED,
      id: { not: driverOffer.id },
    },
    include: {
      driver: {
        include: {
          user: true,
        },
      },
    },
  });

  for (const offer of rejectedOffers) {
    await NotificationService.sendSingleNotification(
      userId,
      offer.driver.userId,
      {
        title: "Offer Not Selected",
        body: "User selected another driver for this ride",
        rideId,
      },
    );
  }

  return updatedRide;
};

/**
 * User updates a ride
 */
const updateRide = async (payload: IUpdateRideRequest) => {
  const {
    rideId,
    userId,
    offeredPrice,
    paymentMethod,
    autoAcceptEnabled,
    autoAcceptPrice,
  } = payload;

  // Validate ride ownership
  const ride = await prisma.ride.findFirst({
    where: {
      id: rideId,
      userId,
    },
    include: {
      user: true,
    },
  });

  if (!ride) {
    throw new ApiError(404, "Ride not found or unauthorized");
  }

  // Only allow raising fare for PENDING or NEGOTIATING rides
  if (
    ride.status !== RideStatus.PENDING &&
    ride.status !== RideStatus.NEGOTIATING
  ) {
    throw new ApiError(
      400,
      "Can only raise fare for pending or negotiating rides",
    );
  }

  if (offeredPrice <= 0) {
    throw new ApiError(400, "Offered price must be greater than 0");
  }

  // Update ride
  const updatedRide = await prisma.ride.update({
    where: { id: rideId },
    data: {
      offeredPrice,
      paymentMethod: paymentMethod || ride.paymentMethod,
      autoAcceptEnabled:
        autoAcceptEnabled !== undefined
          ? autoAcceptEnabled
          : ride.autoAcceptEnabled,
      autoAcceptPrice:
        autoAcceptEnabled === true
          ? autoAcceptPrice
          : autoAcceptEnabled === false
            ? null
            : ride.autoAcceptPrice,
    },
    include: {
      user: true,
      stops: {
        orderBy: {
          sequence: "asc",
        },
      },
    },
  });

  // Find nearby drivers to notify them about the raised fare
  const nearbyDrivers = await redis.georadius(
    "drivers:live",
    ride.pickupLng,
    ride.pickupLat,
    7000, // 7km radius
    "m",
    "WITHCOORD",
    "WITHDIST",
    "ASC",
    "COUNT",
    20,
  );

  const driverIds = nearbyDrivers.map((item: any) => item[0].split(":")[1]);

  const availableDriverIds = await Promise.all(
    driverIds.map(async (driverId) => {
      const isAvailable =
        await locationTrackingService.isDriverAvailable(driverId);
      return isAvailable ? driverId : null;
    }),
  ).then((results) => results.filter((id): id is string => id !== null));

  const availableDrivers = await prisma.driver.findMany({
    where: { id: { in: availableDriverIds } },
    select: { id: true, userId: true },
  });

  const availableUserIds = availableDrivers.map((driver) => driver.userId);

  if (availableUserIds.length > 0) {
    await NotificationService.sendNotificationToMultipleUsers(
      userId,
      availableUserIds,
      {
        title: "Ride Updated",
        body: `A user has updated the ride details (New fare: ₦${offeredPrice})`,
        rideId: ride.id,
        offeredPrice,
      },
    );
  }

  return updatedRide;
};

/**
 * Increment view count for a ride and notify user via socket
 */
const incrementViewRide = async (rideId: string) => {
  console.log(`Incrementing view count for ride: ${rideId}`);
  const ride = await prisma.ride.findUnique({
    where: { id: rideId },
    select: { id: true, userId: true, viewRequests: true },
  });

  if (!ride) {
    console.error(`Ride not found: ${rideId}`);
    throw new ApiError(404, "Ride not found");
  }

  const currentViews = ride.viewRequests || 0;
  const newViews = currentViews + 1;

  const updatedRide = await prisma.ride.update({
    where: { id: rideId },
    data: {
      viewRequests: newViews,
    },
  });

  console.log(`Updated ride ${rideId} viewRequests to ${updatedRide.viewRequests}`);

  // Emit to user (ride owner) via socket
  emitToUser(updatedRide.userId, "view-ride-request", {
    success: true,
    rideId: updatedRide.id,
    viewRequests: updatedRide.viewRequests,
  });

  return updatedRide;
};

export const RideServices = {
  createRide,
  getAvailableRidesForDriver,
  makeCounterOffer,
  acceptCounterOffer,
  acceptRideDirectly,
  userCounterOffer,
  selectDriver,
  getRideById,
  getUserRides,
  getDriverRides,
  updateRideStatus,
  rejectRide,
  cancelRide,
  toggleAutoAccept,
  rateRide,
  updateRide,
  driverInProgress,
  driverArrived,
  startRide,
  driverCompleteRide,
  userCompleteRide,
  paymentCompleted,
  incrementViewRide,
};
