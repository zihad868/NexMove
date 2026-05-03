import { Worker, Job } from "bullmq";
import { sendFreightPinEmail, IFreightPinEmailPayload } from "../app/modules/FreightService/freight.email";

// ============ Worker: freight-pin-email ============

const freightPinEmailWorker = new Worker(
  "freight-pin-email",
  async (job: Job<IFreightPinEmailPayload>) => {
    const payload = job.data;

    console.log(
      `[FreightPinEmail] Sending ${payload.role} PIN email to: ${payload.recipientEmail} | Freight: ${payload.freightId}`,
    );

    await sendFreightPinEmail(payload);

    console.log(
      `[FreightPinEmail] Email sent successfully to: ${payload.recipientEmail}`,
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

freightPinEmailWorker.on("completed", (job) => {
  console.log(
    `[FreightPinEmail] Job ${job.id} completed — email sent to ${job.data.recipientEmail}`,
  );
});

freightPinEmailWorker.on("failed", (job, err) => {
  console.error(
    `[FreightPinEmail] Job ${job?.id} failed for freight ${job?.data.freightId}:`,
    err.message,
  );
});

freightPinEmailWorker.on("error", (err) => {
  console.error("[FreightPinEmail] Worker Error:", err);
});

export default freightPinEmailWorker;
