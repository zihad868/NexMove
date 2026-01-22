import ApiError from "../../../errors/ApiErrors"
import admin from "../../../helpers/firebaseAdmin"
import prisma from "../../../shared/prisma"

const sendSingleNotification = async (
  senderId: string,
  receiverId: string,
  payload: any,
) => {
  const user = await prisma.user.findUnique({
    where: { id: receiverId },
  })

  await prisma.notifications.create({
    data: {
      receiverId: receiverId,
      senderId: senderId,
      ...payload,
    },
  })

  if (!user?.fcmToken) {
    return
  }

  const message = {
    notification: {
      title: payload.title,
      body: payload.body,
    },
    token: user.fcmToken,
  }

  try {
    const response = await admin.messaging().send(message)
    return response
  } catch (error: any) {
    if (error.code === "messaging/invalid-registration-token") {
      throw new ApiError(400, "Invalid FCM registration token")
    } else if (error.code === "messaging/registration-token-not-registered") {
      throw new ApiError(404, "FCM token is no longer registered")
    } else {
      throw new ApiError(500, "Failed to send notification")
    }
  }
}

// Send notifications to all users with valid FCM tokens
const sendNotifications = async (senderId: string, req: any) => {
  const users = await prisma.user.findMany({
    where: {
      fcmToken: {},
    },
    select: {
      id: true,
      fcmToken: true,
    },
  })

  const notificationData = users.map((user: any) => ({
    senderId: senderId,
    receiverId: user.id,
    title: req.body.title,
    body: req.body.body,
  }))

  // Save notifications only if there is data
  if (notificationData.length > 0) {
    await prisma.notifications.createMany({
      data: notificationData,
    })
  }

  const fcmTokens = users.map((user) => user.fcmToken)

  const message = {
    notification: {
      title: req.body.title,
      body: req.body.body,
    },
    tokens: fcmTokens,
  }

  const response = await admin.messaging().sendEachForMulticast(message as any)

  // Find indices of successful responses
  const successIndices = response.responses
    .map((res: admin.messaging.SendResponse, idx: number) =>
      res.success ? idx : null,
    )
    .filter((idx: number | null): idx is number => idx !== null)

  // Collect failed tokens
  const failedTokens = response.responses
    .map((res: any, idx: any) => (!res.success ? fcmTokens[idx] : null))
    .filter((token: any) => token !== null)

  return {
    successCount: response.successCount,
    failureCount: response.failureCount,
    failedTokens,
    successIndices,
  }
}

const sendNotificationToMultipleUsers = async (
  senderId: string,
  receiverIds: string[],
  payload: any,
) => {
  console.log(senderId)
  console.log(receiverIds)
  const users = await prisma.user.findMany({
    where: {
      id: { in: receiverIds },
      fcmToken: {},
    },
    select: {
      id: true,
      fcmToken: true,
    },
  })
  const notificationData = users.map((user) => ({
    senderId: senderId,
    receiverId: user.id,
    title: payload.title,
    body: payload.body,
  }))
  await prisma.notifications.createMany({
    data: notificationData,
  })
  const fcmTokens = users.map((user) => user.fcmToken)
  const message = {
    notification: {
      title: payload.title,
      body: payload.body,
    },
    tokens: fcmTokens,
  }
  const response = await admin.messaging().sendEachForMulticast(message as any)
  return response
}

const getUserNotifications = async (userId: string) => {
  const notifications = await prisma.notifications.findMany({
    where: { receiverId: userId },
    orderBy: { createdAt: "desc" },
  })
  return notifications
}

export const NotificationService = {
  sendSingleNotification,
  sendNotifications,
  sendNotificationToMultipleUsers,
  getUserNotifications,
}
