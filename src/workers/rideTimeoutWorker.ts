import { Worker, Job } from "bullmq"
import prisma from "../shared/prisma"
import { RideStatus } from "@prisma/client"
import { NotificationService } from "../app/modules/Notification/notification.service"

// Worker to process ride timeout jobs
const rideTimeoutWorker = new Worker(
  "ride-timeout",
  async (job: Job) => {
    const { rideId } = job.data

    console.log(`Processing ride timeout for ride: ${rideId}`)

    // Check if ride still exists and is still pending
    const ride = await prisma.ride.findUnique({
      where: { id: rideId },
      include: {
        user: true,
      },
    })

    if (!ride) {
      console.log(`Ride ${rideId} not found, skipping timeout`)
      return
    }

    // Only cancel if still PENDING or NEGOTIATING
    if (
      ride.status !== RideStatus.PENDING &&
      ride.status !== RideStatus.NEGOTIATING
    ) {
      console.log(
        `Ride ${rideId} is no longer pending (status: ${ride.status}), skipping timeout`,
      )
      return
    }

    // Cancel the ride due to timeout
    const updatedRide = await prisma.ride.update({
      where: { id: rideId },
      data: {
        status: RideStatus.CANCELLED,
        cancelledAt: new Date(),
        cancelReason: "No driver accepted within timeout period",
      },
    })

    console.log(`Ride ${rideId} cancelled due to timeout`)

    // Notify user that no driver was found
    await NotificationService.sendSingleNotification("system", ride.userId, {
      title: "Ride Request Expired",
      body: "No driver accepted your ride request. Please try again.",
    })

    return updatedRide
  },
  {
    connection: {
      host: process.env.REDIS_HOST || "localhost",
      port: Number(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
    },
  },
)

rideTimeoutWorker.on("completed", (job) => {
  console.log(`Job ${job.id} completed for ride ${job.data.rideId}`)
})

rideTimeoutWorker.on("failed", (job, err) => {
  console.error(`Job ${job?.id} failed for ride ${job?.data.rideId}:`, err)
})

export default rideTimeoutWorker
