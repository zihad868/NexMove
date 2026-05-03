import { Queue } from "bullmq";

// ============ BullMQ Queue: freight-pin-email ============

export const freightPinEmailQueue = new Queue("freight-pin-email", {
  connection: {
    host: process.env.REDIS_HOST || "localhost",
    port: Number(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD || undefined,
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 5000,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

export default freightPinEmailQueue;
