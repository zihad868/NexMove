import express from "express"
import { DriverServices } from "./driver.service"
import { DriverController } from "./driver.controller"
const router = express.Router()

router.post("/create", DriverController.createDriver)
router.get("/", DriverController.getAllDrivers)

export const driverRoutes = router
