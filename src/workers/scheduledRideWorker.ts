import { Worker, Job } from "bullmq"
import prisma from "../shared/prisma"
import redis from "../redis"
import { RideStatus } from "@prisma/client"
import { rideTimeoutQueue } from "../queues/rideQueue"
import { locationTrackingService } from "../app/modules/Location/location-tracking.service"
import { NotificationService } from "../app/modules/Notification/notification.service"

// Worker to activate scheduled rides at their scheduledFor time
const scheduledRideWorker = new Worker(
  "ride-schedule",
  async (job: Job) => {
    const { rideId } = job.data

    const ride = await prisma.ride.findUnique({
      where: { id: rideId },
      include: {
        user: true,
        stops: true,
      },
    })

    if (!ride) {
      console.log(`Scheduled ride ${rideId} not found, skipping`)
      return
    }

    if (ride.status !== RideStatus.SCHEDULED) {
      console.log(
        `Ride ${rideId} is status ${ride.status}, not SCHEDULED. Skipping activation`,
      )
      return
    }

    // Transition to PENDING and notify drivers similar to immediate rides
    const activatedRide = await prisma.ride.update({
      where: { id: rideId },
      data: {
        status: RideStatus.PENDING,
        updatedAt: new Date(),
      },
      include: {
        user: true,
        stops: {
          orderBy: {
            sequence: "asc",
          },
        },
      },
    })

    const pickupLat = activatedRide.pickupLat
    const pickupLng = activatedRide.pickupLng

    const nearbyDrivers = await redis.georadius(
      "drivers:live",
      pickupLng,
      pickupLat,
      7000,
      "m",
      "WITHCOORD",
      "WITHDIST",
      "ASC",
      "COUNT",
      20,
    )

    const driverIds = nearbyDrivers.map((item: any) => item[0].split(":")[1])

    const availableDriverIds = await Promise.all(
      driverIds.map(async (driverId) => {
        const isAvailable =
          await locationTrackingService.isDriverAvailable(driverId)
        return isAvailable ? driverId : null
      }),
    ).then((results) => results.filter((id): id is string => id !== null))

    const availableDrivers = await prisma.driver.findMany({
      where: { id: { in: availableDriverIds } },
      select: { id: true, userId: true },
    })

    const availableUserIds = availableDrivers.map((driver) => driver.userId)

    if (availableUserIds.length > 0) {
      await NotificationService.sendNotificationToMultipleUsers(
        activatedRide.userId,
        availableUserIds,
        {
          title: "Scheduled Ride Available",
          body: `A scheduled ride is now ready. Offered price: ${activatedRide.offeredPrice}`,
          rideId: activatedRide.id,
          pickupLat: activatedRide.pickupLat,
          pickupLng: activatedRide.pickupLng,
          pickupAddress: activatedRide.pickupAddress,
          destinationLat: activatedRide.destinationLat,
          destinationLng: activatedRide.destinationLng,
          destinationAddress: activatedRide.destinationAddress,
          offeredPrice: activatedRide.offeredPrice,
          basePriceGenerated: activatedRide.basePriceGenerated,
          paymentMethod: activatedRide.paymentMethod,
          firstName: activatedRide.user.firstName,
          lastName: activatedRide.user.lastName,
        },
      )
    }

    await rideTimeoutQueue.add(
      `ride-timeout-${activatedRide.id}`,
      { rideId: activatedRide.id },
      {
        delay: 10 * 60 * 1000,
        jobId: `ride-timeout-${activatedRide.id}`,
      },
    )

    console.log(`Activated scheduled ride ${rideId} and set timeout`)

    return activatedRide
  },
  {
    connection: {
      host: process.env.REDIS_HOST || "localhost",
      port: Number(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
    },
  },
)

scheduledRideWorker.on("completed", (job) => {
  console.log(`Scheduled ride activation job ${job.id} completed`)
})

scheduledRideWorker.on("failed", (job, err) => {
  console.error(`Scheduled ride job ${job?.id} failed:`, err)
})

export default scheduledRideWorker
