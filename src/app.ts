import express, { Application, NextFunction, Request, Response } from "express"

import httpStatus from "http-status"
import cors from "cors"
import cookieParser from "cookie-parser"
import GlobalErrorHandler from "./app/middlewares/globalErrorHandler"
import router from "./app/routes"
import morgan from "morgan"
import redis from "./redis"

const app: Application = express()
export const corsOptions = {
  origin: [
    "http://localhost:3001",
    "http://localhost:3000",
    "http://206.162.244.141:3000",
    "https://rental.dashboard.ridedrop.org",
    "https://admin.dashboard.ridedrop.org"
  ],
  methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
}

redis.on("connect", () => {
  console.log("Redis client connected")
})
redis.on("error", (err) => {
  console.log("Redis client error:", err)
})

// Middleware setup
app.use(cors(corsOptions))
app.use(cookieParser())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(express.static("public"))
app.use(morgan("dev")) // Logging middleware

// Route handler for root endpoint
app.get("/", (req: Request, res: Response) => {
  res.send({
    success: true,
    statusCode: httpStatus.OK,
    message: "Welcome to hdpro4-backend!",
  })
})

// Router setup
app.use("/api/v1", router)

// Error handling middleware
app.use(GlobalErrorHandler)

// Not found handler
app.use((req: Request, res: Response, next: NextFunction) => {
  res.status(httpStatus.NOT_FOUND).json({
    success: false,
    message: "API NOT FOUND!",
    error: {
      path: req.originalUrl,
      message: "Your requested path is not found!",
    },
  })
})

export default app
