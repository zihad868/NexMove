import { Worker, Job } from "bullmq";
import { sendDeliveryPinEmail, IDeliveryPinEmailPayload } from "../app/modules/CourierService/email";

// ============ Worker: courier-pin-email ============

const courierPinEmailWorker = new Worker(
  "courier-pin-email",
  async (job: Job<IDeliveryPinEmailPayload>) => {
    const payload = job.data;

    console.log(
      `[CourierPinEmail] Sending ${payload.role} PIN email to: ${payload.recipientEmail} | Delivery: ${payload.deliveryId}`,
    );

    await sendDeliveryPinEmail(payload);

    console.log(
      `[CourierPinEmail] Email sent successfully to: ${payload.recipientEmail}`,
    );
  },
  {
    connection: {
      host: process.env.REDIS_HOST || "localhost",
      port: Number(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
    },
    concurrency: 5,
  },
);

// ============ Events ============

courierPinEmailWorker.on("completed", (job) => {
  console.log(
    `[CourierPinEmail] Job ${job.id} completed — email sent to ${job.data.recipientEmail}`,
  );
});

courierPinEmailWorker.on("failed", (job, err) => {
  console.error(
    `[CourierPinEmail] Job ${job?.id} failed for delivery ${job?.data.deliveryId}:`,
    err.message,
  );
});

courierPinEmailWorker.on("error", (err) => {
  console.error("[CourierPinEmail] Worker Error:", err);
});

export default courierPinEmailWorker;

