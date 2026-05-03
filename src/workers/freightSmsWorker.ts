import { Worker, Job } from "bullmq";
import { sendSMS } from "../app/utils/sms";

// ============ Worker: freight-sms ============

interface ISmsPayload {
  to: string;
  message: string;
  freightId: string;
}

const freightSmsWorker = new Worker(
  "freight-sms",
  async (job: Job<ISmsPayload>) => {
    const { to, message, freightId } = job.data;

    console.log(
      `[FreightSMS] Sending SMS to: ${to} | Freight: ${freightId}`,
    );

    await sendSMS(to, message);

    console.log(
      `[FreightSMS] SMS sent successfully to: ${to}`,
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

freightSmsWorker.on("completed", (job) => {
  console.log(
    `[FreightSMS] Job ${job.id} completed — SMS sent to ${job.data.to}`,
  );
});

freightSmsWorker.on("failed", (job, err) => {
  console.error(
    `[FreightSMS] Job ${job?.id} failed for freight ${job?.data.freightId}:`,
    err.message,
  );
});

freightSmsWorker.on("error", (err) => {
  console.error("[FreightSMS] Worker Error:", err);
});

export default freightSmsWorker;
