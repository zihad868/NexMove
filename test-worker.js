"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
const bullmq_1 = require("bullmq");
const processQueue = () => __awaiter(void 0, void 0, void 0, function* () {
    console.log("Starting temporary worker to test job processing...");
    const worker = new bullmq_1.Worker("courier-pin-email", (job) => __awaiter(void 0, void 0, void 0, function* () {
        console.log("Processing job:", job.id);
        return true;
    }), {
        connection: {
            host: process.env.REDIS_HOST || "localhost",
            port: Number(process.env.REDIS_PORT) || 6379,
            password: process.env.REDIS_PASSWORD || undefined,
        },
    });
    worker.on("error", (err) => {
        console.error("Worker error:", err);
        process.exit(1);
    });
    worker.on("completed", (job) => {
        console.log("Job completed:", job.id);
    });
    worker.on("failed", (job, err) => {
        console.error("Job failed:", job === null || job === void 0 ? void 0 : job.id, err);
    });
    // Wait a few seconds
    setTimeout(() => {
        console.log("Shutting down test worker...");
        worker.close().then(() => process.exit(0));
    }, 3000);
});
processQueue().catch(console.error);
