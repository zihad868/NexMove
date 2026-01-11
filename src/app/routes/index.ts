import express from "express"
import { userRoutes } from "../modules/User/user.route"
import { AuthRoutes } from "../modules/Auth/auth.routes"
import { driverRoutes } from "../modules/Driver/driver.route"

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
    route: driverRoutes,
  },
]

moduleRoutes.forEach((route) => router.use(route.path, route.route))

export default router
