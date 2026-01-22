import Redis from "ioredis"

const redis = new Redis({
  host: process.env.REDIS_HOST || "localhost", // Use 'localhost' for host development, or override with REDIS_HOST
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
})

export default redis
