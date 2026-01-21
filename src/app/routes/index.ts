import express from "express"
import { userRoutes } from "../modules/User/user.route"
import { AuthRoutes } from "../modules/Auth/auth.routes"
import { DriverRoutes } from "../modules/Driver/driver.route"
import { RideRoutes } from "../modules/Ride/ride.route"
import { SSERoutes } from "../middlewares/sse"
import { notificationRoutes } from "../modules/Notification/notification.route"
import { locationRoutes } from "../modules/Location/location.route"
import { PricingRoutes } from "../modules/Pricing/pricing.route"

const router = express.Router()

const moduleRoutes = [
  {
    path: "/users",
    route: userRoutes,
  },
  {
    path: "/auth",
    route: AuthRoutes,
  },
  {
    path: "/drivers",
    route: DriverRoutes,
  },
  {
    path: "/rides",
    route: RideRoutes,
  },
  {
    path: "/notifications",
    route: notificationRoutes,
  },
  {
    path: "/locations",
    route: locationRoutes,
  },
  {
    path: "/notifications",
    route: SSERoutes,
  },
  {
    path: "/admin/pricing",
    route: PricingRoutes,
  },
]

moduleRoutes.forEach((route) => router.use(route.path, route.route))

export default router
