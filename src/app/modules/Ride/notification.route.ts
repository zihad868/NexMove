import express from "express"
import { notificationController } from "./notification.controller"

const router = express.Router()

/**
 * Notification Routes
 */

// Get user's notifications
router.get("/user/:userId", notificationController.getUserNotifications)

// Get unread count
router.get("/user/:userId/unread", notificationController.getUnreadCount)

// Mark notification as read
router.patch("/:notificationId/read", notificationController.markAsRead)

// Mark all as read for user
router.patch("/user/:userId/read-all", notificationController.markAllAsRead)

export const notificationRoutes = router
