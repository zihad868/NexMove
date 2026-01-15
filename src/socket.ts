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

      // ==================== DRIVER ONLINE/OFFLINE ====================
      /**
       * Driver goes online with initial location
       */
      socket.on(
        "driver-go-online",
        async (data: { driverId: string; lat: number; lng: number }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data
            const { driverId, lat, lng } = parsed

            const numLat = Number(lat)
            const numLng = Number(lng)

            if (
              !driverId ||
              Number.isNaN(numLat) ||
              Number.isNaN(numLng) ||
              numLat < -90 ||
              numLat > 90 ||
              numLng < -180 ||
              numLng > 180
            ) {
              socket.emit("error", {
                message:
                  "driver-go-online requires driverId and valid lat/lng coordinates",
              })
              return
            }

            // Set driver location and status to ONLINE_AVAILABLE
            await locationTrackingService.updateDriverLocation(
              driverId,
              numLat,
              numLng
            )
            await locationTrackingService.setDriverStatus(
              driverId,
              "ONLINE_AVAILABLE"
            )

            // Confirm to driver
            socket.emit("driver-online-success", {
              driverId,
              status: "ONLINE_AVAILABLE",
              location: { lat: numLat, lng: numLng },
              timestamp: new Date().toISOString(),
            })

            console.log(`Driver ${driverId} is now ONLINE`)
          } catch (error) {
            console.error("Error setting driver online:", error)
            socket.emit("error", {
              message: "Failed to set driver online",
            })
          }
        }
      )

      /**
       * Driver goes offline
       */
      socket.on("driver-go-offline", async (data: { driverId: string }) => {
        try {
          const parsed = typeof data === "string" ? JSON.parse(data) : data
          const { driverId } = parsed

          if (!driverId) {
            socket.emit("error", {
              message: "driver-go-offline requires driverId",
            })
            return
          }

          // Check if driver is in active ride
          const driverStatus = await locationTrackingService.getDriverStatus(
            driverId
          )

          if (driverStatus === "IN_RIDE") {
            socket.emit("error", {
              message:
                "Cannot go offline while in active ride. Complete or cancel the ride first.",
            })
            return
          }

          // Set driver offline
          await locationTrackingService.setDriverStatus(driverId, "OFFLINE")
          await locationTrackingService.setDriverOffline(driverId)

          // Confirm to driver
          socket.emit("driver-offline-success", {
            driverId,
            status: "OFFLINE",
            timestamp: new Date().toISOString(),
          })

          console.log(`Driver ${driverId} is now OFFLINE`)
        } catch (error) {
          console.error("Error setting driver offline:", error)
          socket.emit("error", {
            message: "Failed to set driver offline",
          })
        }
      })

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
      socket.on("disconnect", async () => {
        console.log(`User disconnected: ${socket.id}`)

        // If it's a driver, handle automatic offline
        if (socket.data.role === "driver" && socket.data.userId) {
          try {
            const driverId = socket.data.userId
            const driverStatus = await locationTrackingService.getDriverStatus(
              driverId
            )

            // Only mark as OFFLINE if they're not in an active ride
            // If they're IN_RIDE and disconnect, keep them IN_RIDE
            // (they might reconnect soon - give them grace period)
            if (driverStatus === "ONLINE_AVAILABLE") {
              await locationTrackingService.setDriverStatus(driverId, "OFFLINE")
              await locationTrackingService.setDriverOffline(driverId)
              console.log(
                `Driver ${driverId} auto-marked OFFLINE due to disconnect`
              )
            } else if (driverStatus === "IN_RIDE") {
              console.log(
                `Driver ${driverId} disconnected but IN_RIDE - status preserved for reconnection`
              )
              // Set a timer to auto-offline if they don't reconnect within 5 minutes
              setTimeout(async () => {
                try {
                  // Check if still IN_RIDE and hasn't reconnected
                  const currentStatus =
                    await locationTrackingService.getDriverStatus(driverId)
                  const location =
                    await locationTrackingService.getDriverLocation(driverId)

                  // If still IN_RIDE and no location update in 5 mins, something is wrong
                  if (currentStatus === "IN_RIDE" && location) {
                    const lastUpdate = new Date(location.lastUpdated)
                    const timeSinceUpdate = Date.now() - lastUpdate.getTime()

                    if (timeSinceUpdate > 5 * 60 * 1000) {
                      // 5 minutes
                      console.log(
                        `Driver ${driverId} hasn't reconnected in 5 mins - marking OFFLINE`
                      )
                      await locationTrackingService.setDriverStatus(
                        driverId,
                        "OFFLINE"
                      )
                    }
                  }
                } catch (error) {
                  console.error(
                    `Error checking driver ${driverId} timeout:`,
                    error
                  )
                }
              }, 5 * 60 * 1000) // 5 minutes grace period
            }
          } catch (error) {
            console.error("Error handling driver disconnect:", error)
          }
        }
      })

      // Handle app/browser closing explicitly
      socket.on("driver-closing-app", async (data: { driverId: string }) => {
        try {
          const parsed = typeof data === "string" ? JSON.parse(data) : data
          const { driverId } = parsed

          if (!driverId) return

          console.log(`Driver ${driverId} is closing app`)

          // Try to gracefully go offline if possible
          const driverStatus = await locationTrackingService.getDriverStatus(
            driverId
          )

          if (driverStatus === "ONLINE_AVAILABLE") {
            await locationTrackingService.setDriverStatus(driverId, "OFFLINE")
            await locationTrackingService.setDriverOffline(driverId)
          }
        } catch (error) {
          console.error("Error handling app close:", error)
        }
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
