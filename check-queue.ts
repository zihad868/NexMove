import { Queue } from "bullmq";

const checkQueue = async () => {
  const queue = new Queue("courier-pin-email", {
    connection: {
      host: process.env.REDIS_HOST || "localhost",
      port: Number(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
    },
  });

  const counts = await queue.getJobCounts();
  console.log("Queue counts:", counts);

  const failedJobs = await queue.getFailed();
  if (failedJobs.length > 0) {
    console.log("Failed jobs:", failedJobs.map(j => ({ id: j.id, failedReason: j.failedReason })));
  }

  process.exit(0);
};

checkQueue().catch(console.error);
