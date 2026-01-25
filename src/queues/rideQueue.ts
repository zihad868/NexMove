import { Queue } from "bullmq"
import config from "../config"

// Create BullMQ queue for ride timeout jobs
export const rideTimeoutQueue = new Queue("ride-timeout", {
  connection: {
    host: process.env.REDIS_HOST || "localhost",
    port: Number(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
  },
})

// Queue to activate scheduled rides at their start time
export const rideScheduleQueue = new Queue("ride-schedule", {
  connection: {
    host: process.env.REDIS_HOST || "localhost",
    port: Number(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
  },
})

export default rideTimeoutQueue
