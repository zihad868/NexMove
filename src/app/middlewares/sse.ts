import { Request, Response, Router } from "express"
import auth from "../middlewares/auth"
import redis from "../../redis"
import { notificationService } from "../modules/Notification/notification.service"

const router = Router()

/**
 * SSE endpoint for streaming notifications
 * Client keeps connection open to receive real-time notifications
 *
 * Usage:
 * const eventSource = new EventSource('/api/v1/notifications/stream');
 * eventSource.onmessage = (event) => {
 *   const notification = JSON.parse(event.data);
 *   // Handle notification
 * };
 */
router.get(
  "/stream",
  auth(),
  async (req: Request & { user?: any }, res: Response) => {
    const userId = req.user?.id

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" })
    }

    // Set headers for SSE
    res.setHeader("Content-Type", "text/event-stream")
    res.setHeader("Cache-Control", "no-cache")
    res.setHeader("Connection", "keep-alive")
    res.setHeader("Access-Control-Allow-Origin", "*")

    // Send initial connection message
    res.write(
      "data: " +
        JSON.stringify({
          type: "CONNECTED",
          message: "Connected to notification stream",
        }) +
        "\n\n"
    )

    // Keep connection alive with heartbeat
    const heartbeat = setInterval(() => {
      res.write(":heartbeat\n\n")
    }, 30000) // 30 seconds

    // Function to send notification
    const sendNotification = (notification: any) => {
      res.write("data: " + JSON.stringify(notification) + "\n\n")
    }

    // Subscribe to notifications using Redis pub/sub
    const subscriber = redis.duplicate()

    subscriber.subscribe(`user:${userId}:notifications`, (err: any) => {
      if (err) {
        console.error("Failed to subscribe to notifications:", err)
        res.write(
          "data: " +
            JSON.stringify({ type: "ERROR", message: "Failed to subscribe" }) +
            "\n\n"
        )
      }
    })

    subscriber.on("message", (_channel: string, message: string) => {
      try {
        const notification = JSON.parse(message)
        sendNotification(notification)
      } catch (error) {
        console.error("Error parsing notification:", error)
      }
    })

    // Cleanup on client disconnect
    req.on("close", () => {
      clearInterval(heartbeat)
      subscriber.unsubscribe()
      subscriber.quit()
      res.end()
    })

    // Handle errors
    res.on("error", (error) => {
      console.error("SSE Error:", error)
      clearInterval(heartbeat)
      subscriber.unsubscribe()
      subscriber.quit()
    })
  }
)

/**
 * GET /notifications/user/:userId
 * Get user's notifications (HTTP polling alternative)
 */
router.get("/user/:userId", auth(), async (req: Request, res: Response) => {
  try {
    const { userId } = req.params
    const { skip = 0, limit = 20, read } = req.query

    const result = await notificationService.getUserNotifications(
      userId,
      parseInt(limit as string),
      parseInt(skip as string)
    )

    const list = result.notifications
    const filtered =
      read !== undefined
        ? list.filter((n) => n.isRead === (read === "true"))
        : list

    res.json({
      success: true,
      data: filtered,
      total: filtered.length,
    })
  } catch (error) {
    console.error("Error fetching notifications:", error)
    res.status(500).json({
      success: false,
      message: "Error fetching notifications",
    })
  }
})

/**
 * GET /notifications/unread
 * Get count of unread notifications
 */
router.get("/unread", auth(), async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" })
    }

    const count = await notificationService.getUnreadCount(userId)

    res.json({
      success: true,
      unreadCount: count,
    })
  } catch (error) {
    console.error("Error getting unread count:", error)
    res.status(500).json({
      success: false,
      message: "Error getting unread count",
    })
  }
})

/**
 * PATCH /notifications/:notificationId/read
 * Mark single notification as read
 */
router.patch(
  "/:notificationId/read",
  auth(),
  async (req: Request, res: Response) => {
    try {
      await notificationService.markAsRead(req.params.notificationId)

      res.json({
        success: true,
        message: "Notification marked as read",
      })
    } catch (error) {
      console.error("Error marking notification as read:", error)
      res.status(500).json({
        success: false,
        message: "Error marking notification as read",
      })
    }
  }
)

/**
 * PATCH /notifications/read-all
 * Mark all notifications as read for user
 */
router.patch(
  "/read-all",
  auth(),
  async (req: Request & { user?: any }, res: Response) => {
    try {
      const userId = req.user?.id

      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" })
      }

      await notificationService.markAllAsRead(userId)

      res.json({
        success: true,
        message: "All notifications marked as read",
      })
    } catch (error) {
      console.error("Error marking all notifications as read:", error)
      res.status(500).json({
        success: false,
        message: "Error marking notifications as read",
      })
    }
  }
)

export const SSERoutes = router
