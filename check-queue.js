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
const checkQueue = () => __awaiter(void 0, void 0, void 0, function* () {
    const queue = new bullmq_1.Queue("courier-pin-email", {
        connection: {
            host: process.env.REDIS_HOST || "localhost",
            port: Number(process.env.REDIS_PORT) || 6379,
            password: process.env.REDIS_PASSWORD || undefined,
        },
    });
    const counts = yield queue.getJobCounts();
    console.log("Queue counts:", counts);
    const failedJobs = yield queue.getFailed();
    if (failedJobs.length > 0) {
        console.log("Failed jobs:", failedJobs.map(j => ({ id: j.id, failedReason: j.failedReason })));
    }
    process.exit(0);
});
checkQueue().catch(console.error);
