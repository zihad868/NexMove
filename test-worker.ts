import { Worker, Job } from "bullmq";

const processQueue = async () => {
  console.log("Starting temporary worker to test job processing...");
  const worker = new Worker(
    "courier-pin-email",
    async (job: Job) => {
      console.log("Processing job:", job.id);
      return true;
    },
    {
      connection: {
        host: process.env.REDIS_HOST || "localhost",
        port: Number(process.env.REDIS_PORT) || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
      },
    }
  );

  worker.on("error", (err) => {
    console.error("Worker error:", err);
    process.exit(1);
  });

  worker.on("completed", (job) => {
    console.log("Job completed:", job.id);
  });

  worker.on("failed", (job, err) => {
    console.error("Job failed:", job?.id, err);
  });

  // Wait a few seconds
  setTimeout(() => {
    console.log("Shutting down test worker...");
    worker.close().then(() => process.exit(0));
  }, 3000);
};

processQueue().catch(console.error);
