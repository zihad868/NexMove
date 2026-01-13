import { Server as HTTPServer } from "http"
import { Server as SocketIOServer, Socket } from "socket.io"
import { initializeSocketIO } from "./app/helpers/socketHelper"
import redis from "./redis"
import { locationTrackingService } from "./app/modules/Location/location-tracking.service"
import { notificationService } from "./app/modules/Notification/notification.service"

class RideSocket {
  private io: SocketIOServer

  constructor(httpServer: HTTPServer) {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"],
      },
      transports: ["websocket", "polling"],
    })

    // Configure Redis adapter for horizontal scaling
    // This allows multiple server instances to communicate via Redis
    // Uncomment when deploying to production with multiple servers
    // const pubClient = redis.client
    // const subClient = redis.duplicate()
    // this.io.adapter(createAdapter(pubClient, subClient))

    this.setupConnections()

    // Make Socket.IO available to services
    initializeSocketIO(this.io)
  }

  private setupConnections() {
    const parsePayload = <T = any>(raw: any): T => {
      if (typeof raw === "string") {
        try {
          return JSON.parse(raw) as T
        } catch (error) {
          console.error("Failed to parse socket payload", error)
          return raw as T
        }
      }
      return raw as T
    }

    this.io.on("connection", (socket: Socket) => {
      console.log(`User connected: ${socket.id}`)

      // Handle user identification
      socket.on(
        "identify",
        (data: { userId: string; role: "user" | "driver" }) => {
          data = JSON.parse(data as any) // Ensure data is parsed
          console.log(data)
          socket.data.userId = data.userId
          socket.data.role = data.role
          console.log(`User ${data.userId} (${data.role}) identified`)

          // Join user-specific room for notifications
          socket.join(`user:${data.userId}`)

          // Join role-specific room
          socket.join(`${data.role}s`)
        }
      )

      // ==================== LOCATION TRACKING ====================
      /**
       * Driver sends location update
       * Server broadcasts to user watching the ride
       */
      socket.on(
        "driver-location",
        async (data: {
          driverId: string
          rideId: string
          lat: number
          lng: number
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data

            const { driverId, rideId, lat, lng } = parsed || {}

            const numLat = Number(lat)
            const numLng = Number(lng)
            const missing =
              !driverId ||
              !rideId ||
              Number.isNaN(numLat) ||
              Number.isNaN(numLng)

            if (missing) {
              socket.emit("error", {
                message:
                  "driver-location requires driverId, rideId, lat, lng (numbers)",
              })
              return
            }

            // Update location in Redis
            await locationTrackingService.updateDriverLocation(
              driverId,
              numLat,
              numLng,
              rideId
            )

            // Broadcast to all users watching this ride
            this.io.to(`ride:${rideId}`).emit("location-update", {
              driverId,
              lat: numLat,
              lng: numLng,
              timestamp: new Date().toISOString(),
            })

            // Also broadcast to driver's own socket for confirmation
            socket.emit("location-acked", { success: true })
          } catch (error) {
            console.error("Error updating driver location:", error)
            socket.emit("error", { message: "Failed to update location" })
          }
        }
      )

      /**
       * User starts watching a ride's real-time location
       */
      socket.on("watch-ride", (data: { rideId: string }) => {
        socket.join(`ride:${data.rideId}`)
        console.log(`User ${socket.data.userId} watching ride ${data.rideId}`)

        // Notify the socket that they're now watching
        socket.emit("watching-ride", { rideId: data.rideId })
      })

      /**
       * User stops watching a ride
       */
      socket.on("unwatch-ride", (data: { rideId: string }) => {
        socket.leave(`ride:${data.rideId}`)
        console.log(
          `User ${socket.data.userId} stopped watching ride ${data.rideId}`
        )
      })

      // ==================== NOTIFICATIONS ====================
      /**
       * Mark notification as read via socket
       */
      socket.on(
        "mark-notification-read",
        async (data: { notificationId: string }) => {
          try {
            await notificationService.markAsRead(data.notificationId)
            socket.emit("notification-marked-read", {
              notificationId: data.notificationId,
              success: true,
            })
          } catch (error) {
            console.error("Error marking notification as read:", error)
            socket.emit("error", {
              message: "Failed to mark notification as read",
            })
          }
        }
      )

      /**
       * Mark all notifications as read
       */
      socket.on("mark-all-read", async () => {
        try {
          const userId = socket.data.userId
          if (!userId) {
            socket.emit("error", { message: "User not identified" })
            return
          }

          await notificationService.markAllAsRead(userId)
          socket.emit("all-marked-read", { success: true })
        } catch (error) {
          console.error("Error marking all notifications as read:", error)
          socket.emit("error", {
            message: "Failed to mark notifications as read",
          })
        }
      })

      // ==================== RIDE EVENTS ====================
      /**
       * Broadcast ride status changes to all interested parties
       */
      socket.on(
        "ride-status-changed",
        (data: {
          rideId: string
          status: string
          userId: string
          driverId: string
        }) => {
          // Notify both user and driver
          this.io.to(`user:${data.userId}`).emit("ride-status-update", {
            rideId: data.rideId,
            status: data.status,
          })

          if (data.driverId) {
            this.io.to(`user:${data.driverId}`).emit("ride-status-update", {
              rideId: data.rideId,
              status: data.status,
            })
          }
        }
      )

      /**
       * Driver typing or preparing to make offer
       */
      socket.on(
        "driver-preparing-offer",
        (data: { rideId: string; driverId: string }) => {
          // Notify user that a driver is interested
          this.io.to(`ride:${data.rideId}`).emit("driver-interested", {
            driverId: data.driverId,
          })
        }
      )

      /**
       * Offer received - real-time notification
       */
      socket.on(
        "offer-made",
        (data: {
          rideId: string
          userId: string
          offeredPrice: number
          driverName: string
        }) => {
          this.io.to(`user:${data.userId}`).emit("new-offer", {
            rideId: data.rideId,
            offeredPrice: data.offeredPrice,
            driverName: data.driverName,
            timestamp: new Date().toISOString(),
          })
        }
      )

      // ==================== RIDE STOP EVENTS ====================
      /**
       * Stop reached notification
       */
      socket.on(
        "stop-reached",
        (data: { rideId: string; stopNumber: number; stopAddress: string }) => {
          this.io.to(`ride:${data.rideId}`).emit("stop-updated", {
            stopNumber: data.stopNumber,
            stopAddress: data.stopAddress,
            status: "ARRIVED",
            timestamp: new Date().toISOString(),
          })
        }
      )

      // ==================== CONNECTION MANAGEMENT ====================
      socket.on("disconnect", () => {
        console.log(`User disconnected: ${socket.id}`)
      })

      socket.on("error", (error) => {
        console.error(`Socket error from ${socket.id}:`, error)
      })
    })
  }

  /**
   * Broadcast location update to all watching users (called from service)
   */
  public broadcastLocation(rideId: string, location: any) {
    this.io.to(`ride:${rideId}`).emit("location-update", location)
  }

  /**
   * Send notification to specific user via socket
   */
  public sendNotification(userId: string, notification: any) {
    this.io.to(`user:${userId}`).emit("notification", notification)
  }

  /**
   * Get Socket.IO server instance
   */
  public getIO(): SocketIOServer {
    return this.io
  }
}

export default RideSocket
