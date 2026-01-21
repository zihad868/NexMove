import catchAsync from "../../../shared/catchAsync"
import { NotificationService } from "./notification.service"

const sendSingleNotification = catchAsync(async (req: any, res: any) => {
  const { senderId, receiverId, payload } = req.body
  const response = await NotificationService.sendSingleNotification(
    senderId,
    receiverId,
    payload,
  )
  res.status(200).json({
    status: "success",
    message: "Notification sent successfully",
    data: response,
  })
})

const sendNotifications = catchAsync(async (req: any, res: any) => {
  const { senderId, payload } = req.body
  const response = await NotificationService.sendNotifications(
    senderId,
    payload,
  )
  res.status(200).json({
    status: "success",
    message: "Notifications sent successfully",
    data: response,
  })
})

const getUserNotifications = catchAsync(async (req: any, res: any) => {
  const userId = req.params.userId
  const notifications = await NotificationService.getUserNotifications(userId)
  res.status(200).json({
    status: "success",
    message: "User notifications fetched successfully",
    data: notifications,
  })
})

const sendNotificationToMultipleUsers = catchAsync(
  async (req: any, res: any) => {
    const { senderId, receiverIds, payload } = req.body
    const response = await NotificationService.sendNotificationToMultipleUsers(
      senderId,
      receiverIds,
      payload,
    )
    res.status(200).json({
      status: "success",
      message: "Notifications sent to multiple users successfully",
      data: response,
    })
  },
)

export const NotificationController = {
  sendSingleNotification,
  sendNotifications,
  getUserNotifications,
  sendNotificationToMultipleUsers,
}
