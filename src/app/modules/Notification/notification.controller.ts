import { Request, Response } from "express"
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import ApiError from "../../../errors/ApiErrors"
import { notificationService } from "./notification.service"

/**
 * Get user's notifications (paginated)
 */
const getUserNotifications = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id

  if (!userId) {
    throw new ApiError(401, "Unauthorized")
  }
  const limit = parseInt(req.query.limit as string) || 20
  const offset = parseInt(req.query.offset as string) || 0

  const result = await notificationService.getUserNotifications(
    userId,
    limit,
    offset
  )

  sendResponse(res, {
    statusCode: 200,
    message: "Notifications retrieved successfully",
    data: result,
  })
})

/**
 * Get unread notification count
 */
const getUnreadCount = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id

  if (!userId) {
    throw new ApiError(401, "Unauthorized")
  }

  const count = await notificationService.getUnreadCount(userId)

  sendResponse(res, {
    statusCode: 200,
    message: "Unread count retrieved",
    data: { unreadCount: count },
  })
})

/**
 * Mark single notification as read
 */
const markAsRead = catchAsync(async (req: Request, res: Response) => {
  const { notificationId } = req.params

  const notification = await notificationService.markAsRead(notificationId)

  sendResponse(res, {
    statusCode: 200,
    message: "Notification marked as read",
    data: notification,
  })
})

/**
 * Mark all notifications as read for user
 */
const markAllAsRead = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id

  if (!userId) {
    throw new ApiError(401, "Unauthorized")
  }
  await notificationService.markAllAsRead(userId)

  sendResponse(res, {
    statusCode: 200,
    message: "All notifications marked as read",
    data: null,
  })
})

export const notificationController = {
  getUserNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
}
