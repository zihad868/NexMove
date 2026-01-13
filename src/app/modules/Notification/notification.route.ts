import express from "express"
import { notificationController } from "./notification.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = express.Router()

/**
 * Notification Routes
 */

// Get user's notifications
router.get(
  "/user",
  auth(UserRole.USER),
  notificationController.getUserNotifications
)

// Get unread count
router.get(
  "/user/unread",
  auth(UserRole.USER),
  notificationController.getUnreadCount
)

// Mark notification as read
router.patch(
  "/:notificationId/read",
  auth(UserRole.USER),
  notificationController.markAsRead
)

// Mark all as read for user
router.patch(
  "/user/read-all",
  auth(UserRole.USER),
  notificationController.markAllAsRead
)

export const notificationRoutes = router
