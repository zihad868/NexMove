import prisma from "../../../shared/prisma"
import redis from "../../../redis"
import { NotificationType } from "@prisma/client"
import { emitToUser } from "../../helpers/socketHelper"

/**
 * Notification Service - Handles all notification logic
 * Supports both database persistence and real-time delivery via Redis pub/sub
 */

/**
 * Send notification to a user
 * Stores in DB and broadcasts via Redis for real-time delivery
 */
const sendNotification = async (
  rideId: string,
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  data?: Record<string, any>,
) => {
  try {
    // 1. Store notification in database
    const notification = await prisma.notification.create({
      data: {
        rideId,
        userId,
        type,
        title,
        message,
        data: data ? JSON.stringify(data) : null,
      },
    })

    // 2. Broadcast via Redis Pub/Sub for real-time delivery
    const channel = `user:${userId}:notifications`
    const payload = {
      id: notification.id,
      rideId,
      type,
      title,
      message,
      data,
      timestamp: new Date().toISOString(),
    }

    await redis.publish(channel, JSON.stringify(payload))

    // 3. Emit via Socket.IO for WebSocket clients
    emitToUser(userId, "notification", payload)

    // 3. Also store in Redis for quick access (recent notifications)
    const recentKey = `user:${userId}:recent_notifications`
    await redis.lpush(recentKey, JSON.stringify(payload))
    await redis.ltrim(recentKey, 0, 99) // Keep last 100 notifications
    await redis.expire(recentKey, 86400) // Expire after 24 hours

    return notification
  } catch (error) {
    console.error("Error sending notification:", error)
    // Don't fail the main operation if notification fails
    return null
  }
}

/**
 * Notify all nearby drivers about a new ride request
 */
const notifyNearbyDrivers = async (
  rideId: string,
  driverIds: string[],
  rideData: any,
) => {
  // Find userIds for each driverId so we emit to the correct user room
  const drivers = await prisma.driver.findMany({
    where: { id: { in: driverIds } },
    select: { id: true, userId: true },
  })

  const userIdByDriverId = new Map(drivers.map((d) => [d.id, d.userId]))

  const promises = driverIds
    .map((driverId) => {
      const userId = userIdByDriverId.get(driverId)
      if (!userId) return null

      const payload = {
        rideId,
        pickup: {
          lat: rideData.pickupLat,
          lng: rideData.pickupLng,
          address: rideData.pickupAddress,
        },
        destination: {
          lat: rideData.destinationLat,
          lng: rideData.destinationLng,
          address: rideData.destinationAddress,
        },
        offeredPrice: rideData.offeredPrice,
        basePriceGenerated: rideData.basePriceGenerated,
        paymentMethod: rideData.paymentMethod,
        user: rideData.user,
      }

      // Target driver via their owning userId room (user:{userId})
      emitToUser(userId, "ride:request", payload)

      // Persist + generic notification stream using userId
      return sendNotification(
        rideId,
        userId,
        "RIDE_REQUESTED",
        "New Ride Available",
        `A ride request is available near you. Offered price: ₹${rideData.offeredPrice}`,
        payload,
      )
    })
    .filter((p): p is Promise<any> => Boolean(p))

  return Promise.all(promises)
}

/**
 * Notify user that driver made an offer
 */
const notifyOfferReceived = async (
  rideId: string,
  userId: string,
  driverName: string,
  offeredPrice: number,
) => {
  return sendNotification(
    rideId,
    userId,
    "OFFER_RECEIVED",
    "Driver Made an Offer",
    `${driverName} offered ₹${offeredPrice} for your ride`,
    {
      offeredPrice,
      driverName,
    },
  )
}

/**
 * Notify driver that user accepted their offer
 */
const notifyOfferAccepted = async (
  rideId: string,
  driverId: string,
  userName: string,
) => {
  return sendNotification(
    rideId,
    driverId,
    "OFFER_ACCEPTED",
    "Offer Accepted!",
    `${userName} accepted your offer. Start driving to pickup location.`,
    {
      userName,
      rideId,
    },
  )
}

/**
 * Notify user that driver accepted their counter offer
 */
const notifyCounterOfferAccepted = async (
  rideId: string,
  userId: string,
  driverName: string,
  counterPrice: number,
) => {
  return sendNotification(
    rideId,
    userId,
    "OFFER_ACCEPTED",
    "Counter Offer Accepted!",
    `${driverName} accepted your counter offer of ₹${counterPrice}`,
    {
      driverName,
      finalPrice: counterPrice,
    },
  )
}

/**
 * Notify user that driver rejected the offer
 */
const notifyOfferRejected = async (
  rideId: string,
  userId: string,
  driverName: string,
  reason?: string,
) => {
  return sendNotification(
    rideId,
    userId,
    "OFFER_REJECTED",
    "Offer Rejected",
    `${driverName} rejected your counter offer.${
      reason ? ` Reason: ${reason}` : ""
    }`,
    {
      driverName,
      reason,
    },
  )
}

/**
 * Notify user that driver is on the way
 */
const notifyDriverOnTheWay = async (
  rideId: string,
  userId: string,
  driverName: string,
  eta: number, // ETA in minutes
) => {
  return sendNotification(
    rideId,
    userId,
    "DRIVER_LOCATION_UPDATE",
    "Driver On The Way",
    `${driverName} is on the way. ETA: ${eta} minutes`,
    {
      driverName,
      eta,
    },
  )
}

/**
 * Notify user that driver has arrived
 */
const notifyDriverArrived = async (
  rideId: string,
  userId: string,
  driverName: string,
  vehicleDetails: string,
) => {
  return sendNotification(
    rideId,
    userId,
    "DRIVER_ARRIVED",
    "Driver Arrived",
    `${driverName} has arrived at your pickup location. ${vehicleDetails}`,
    {
      driverName,
      vehicleDetails,
    },
  )
}

/**
 * Notify user that ride has started
 */
const notifyRideStarted = async (
  rideId: string,
  userId: string,
  driverName: string,
  estimatedDuration: number, // in minutes
) => {
  return sendNotification(
    rideId,
    userId,
    "RIDE_STARTED",
    "Ride Started",
    `${driverName} has started your ride. Estimated time: ${estimatedDuration} minutes`,
    {
      driverName,
      estimatedDuration,
    },
  )
}

/**
 * Notify both parties of a stop arrival
 */
const notifyStopReached = async (
  rideId: string,
  driverId: string,
  userId: string,
  stopAddress: string,
  stopNumber: number,
) => {
  const driverPromise = sendNotification(
    rideId,
    driverId,
    "STOP_REACHED",
    "Stop Reached",
    `Reached stop ${stopNumber}: ${stopAddress}`,
  )

  const userPromise = sendNotification(
    rideId,
    userId,
    "STOP_REACHED",
    "Stop Reached",
    `Driver reached stop ${stopNumber}: ${stopAddress}`,
  )

  return Promise.all([driverPromise, userPromise])
}

/**
 * Notify both parties of ride completion
 */
const notifyRideCompleted = async (
  rideId: string,
  driverId: string,
  userId: string,
  finalPrice: number,
  duration: number, // in minutes
) => {
  const driverPromise = sendNotification(
    rideId,
    driverId,
    "RIDE_COMPLETED",
    "Ride Completed",
    `Ride completed. You earned ₹${finalPrice}`,
    {
      finalPrice,
      duration,
    },
  )

  const userPromise = sendNotification(
    rideId,
    userId,
    "RIDE_COMPLETED",
    "Ride Completed",
    `Your ride is complete. Total: ₹${finalPrice}`,
    {
      finalPrice,
      duration,
    },
  )

  return Promise.all([driverPromise, userPromise])
}

/**
 * Notify both parties of ride cancellation
 */
const notifyRideCancelled = async (
  rideId: string,
  driverId: string | null,
  userId: string,
  cancelledBy: "user" | "driver" | "system",
  reason: string,
) => {
  const notificationPromises = []

  if (driverId) {
    notificationPromises.push(
      sendNotification(
        rideId,
        driverId,
        "RIDE_CANCELLED",
        "Ride Cancelled",
        `Ride cancelled by ${cancelledBy}. Reason: ${reason}`,
      ),
    )
  }

  notificationPromises.push(
    sendNotification(
      rideId,
      userId,
      "RIDE_CANCELLED",
      "Ride Cancelled",
      `Your ride has been cancelled. Reason: ${reason}`,
    ),
  )

  return Promise.all(notificationPromises)
}

/**
 * Get user's notifications (paginated)
 */
const getUserNotifications = async (
  userId: string,
  limit: number = 20,
  offset: number = 0,
) => {
  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    skip: offset,
    take: limit,
  })

  const total = await prisma.notification.count({ where: { userId } })

  return {
    notifications,
    total,
    hasMore: offset + limit < total,
  }
}

/**
 * Mark notification as read
 */
const markAsRead = async (notificationId: string) => {
  return prisma.notification.update({
    where: { id: notificationId },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  })
}

/**
 * Mark all notifications as read for a user
 */
const markAllAsRead = async (userId: string) => {
  return prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: {
      isRead: true,
      readAt: new Date(),
    },
  })
}

/**
 * Get unread notification count
 */
const getUnreadCount = async (userId: string) => {
  return prisma.notification.count({
    where: { userId, isRead: false },
  })
}

export const notificationService = {
  sendNotification,
  notifyNearbyDrivers,
  notifyOfferReceived,
  notifyOfferAccepted,
  notifyCounterOfferAccepted,
  notifyOfferRejected,
  notifyDriverOnTheWay,
  notifyDriverArrived,
  notifyRideStarted,
  notifyStopReached,
  notifyRideCompleted,
  notifyRideCancelled,
  getUserNotifications,
  markAsRead,
  markAllAsRead,
  getUnreadCount,
}
