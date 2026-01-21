import express from "express"
import { NotificationController } from "./notification.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"
const router = express.Router()
// Get user's notifications
router.get(
  "/",
  auth(UserRole.USER, UserRole.DRIVER),
  NotificationController.getUserNotifications,
)

router.post(
  "/send",
  auth(UserRole.USER, UserRole.DRIVER),
  NotificationController.sendSingleNotification,
)

router.post(
  "/send-multiple",
  auth(UserRole.USER, UserRole.DRIVER),
  NotificationController.sendNotificationToMultipleUsers,
)

router.post(
  "/send-broadcast",
  auth(UserRole.USER, UserRole.DRIVER),
  NotificationController.sendNotifications,
)

export const notificationRoutes = router
