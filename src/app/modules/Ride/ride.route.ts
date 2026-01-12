import { Router } from "express"
import { RideController } from "./ride.controller"

const router = Router()

// User creates a ride request
router.post("/", RideController.createRide)

// Get available rides for driver
router.get("/available", RideController.getAvailableRides)

// Get ride by ID
router.get("/:id", RideController.getRideById)

// Get user's rides
router.get("/user/:userId", RideController.getUserRides)

// Get driver's rides
router.get("/driver/:driverId", RideController.getDriverRides)

// Driver makes counter-offer
router.post("/:id/counter-offer", RideController.makeCounterOffer)

// User accepts counter-offer
router.post("/:id/accept-offer", RideController.acceptCounterOffer)

// Driver accepts ride at original price
router.post("/:id/accept", RideController.acceptRide)

// Update ride status
router.patch("/:id/status", RideController.updateRideStatus)

export const RideRoutes = router
