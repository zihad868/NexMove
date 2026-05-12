import { Server as HTTPServer } from "http";
import { Server as SocketIOServer, Socket } from "socket.io";
import {
  emitToDriver,
  emitToUser,
  initializeSocketIO,
} from "./app/helpers/socketHelper";
import redis from "./redis";
import { locationTrackingService } from "./app/modules/Location/location-tracking.service";
import { NotificationService } from "./app/modules/Notification/notification.service";
import prisma from "./shared/prisma";
import { ChatService } from "./app/modules/Chat/chat.service";
import { DriverHiringService } from "./app/modules/DriverHiring/driverHiring.service";
import { RideServices } from "./app/modules/Ride/ride.service";
import { CourierServices } from "./app/modules/CourierService/courier.service";
import { FreightService } from "./app/modules/FreightService/freight.service";

class RideSocket {
  private io: SocketIOServer;

  constructor(httpServer: HTTPServer) {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"],
      },
      transports: ["websocket", "polling"],
    });

    // Configure Redis adapter for horizontal scaling
    // This allows multiple server instances to communicate via Redis
    // Uncomment when deploying to production with multiple servers
    // const pubClient = redis.client
    // const subClient = redis.duplicate()
    // this.io.adapter(createAdapter(pubClient, subClient))

    this.setupConnections();

    // Make Socket.IO available to services
    initializeSocketIO(this.io);
  }

  private setupConnections() {
    const parsePayload = <T = any>(raw: any): T => {
      if (typeof raw === "string") {
        try {
          return JSON.parse(raw) as T;
        } catch (error) {
          console.error("Failed to parse socket payload", error);
          return raw as T;
        }
      }
      return raw as T;
    };

    this.io.on("connection", (socket: Socket) => {
      console.log(`User connected: ${socket.id}`);

      // Handle user identification
      socket.on(
        "identify",
        async (data: { userId: string; role: "user" | "driver" }) => {
          try {
            const parsed = parsePayload<{
              userId: string;
              role: "user" | "driver";
            }>(data);

            if (!parsed?.userId || !parsed?.role) {
              socket.emit("error", {
                message: "identify requires userId and role (user|driver)",
              });
              return;
            }

            socket.data.userId = parsed.userId;
            socket.data.role = parsed.role;
            console.log(`User ${parsed.userId} (${parsed.role}) identified`);

            // Join user-specific room for notifications
            socket.join(`user:${parsed.userId}`);

            // Join role-specific room
            socket.join(`${parsed.role}s`);

            // If driver, join driver-specific room (needed for ride-offer-accepted, etc.)
            if (parsed.role === "driver") {
              const driver = await prisma.driver.findUnique({
                where: { userId: parsed.userId },
                select: { id: true },
              });
              if (driver) {
                socket.join(`driver:${driver.id}`);
                console.log(
                  `Driver ${driver.id} joined driver-specific room during identify`,
                );
                socket.data.driverId = driver.id;
              }
            }

            socket.emit("user-identified", {
              message: "User identified successfully",
            });
          } catch (error) {
            console.error("Error identifying socket user:", error);
            socket.emit("error", {
              message: "Invalid identify payload",
            });
          }
        },
      );

      // ==================== DRIVER ONLINE/OFFLINE ====================
      /**
       * Driver goes online with initial location
       */
      socket.on(
        "driver-go-online",
        async (data: { userId: string; lat: number; lng: number }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { userId, lat, lng } = parsed;

            const numLat = Number(lat);
            const numLng = Number(lng);

            if (
              !userId ||
              Number.isNaN(numLat) ||
              Number.isNaN(numLng) ||
              numLat < -90 ||
              numLat > 90 ||
              numLng < -180 ||
              numLng > 180
            ) {
              socket.emit("error", {
                message:
                  "driver-go-online requires userId and valid lat/lng coordinates",
              });
              return;
            }

            const driver = await prisma.driver.findUnique({
              where: { userId },
              select: { id: true },
            });

            if (!driver) {
              socket.emit("error", {
                message: "Driver profile not found for this user",
              });
              return;
            }

            // Set driver location and status to ONLINE_AVAILABLE
            await locationTrackingService.updateDriverLocation(
              driver.id,
              numLat,
              numLng,
            );
            await locationTrackingService.setDriverStatus(
              driver.id,
              "ONLINE_AVAILABLE",
            );

            // Join driver-specific room for notifications (ride-offer-accepted, etc.)
            socket.join(`driver:${driver.id}`);
            socket.join("drivers");
            console.log(`Driver ${driver.id} joined driver-specific room`);

            // Confirm to driver
            socket.emit("driver-online-success", {
              userId,
              status: "ONLINE_AVAILABLE",
              location: { lat: numLat, lng: numLng },
              timestamp: new Date().toISOString(),
            });

            console.log(`Driver ${userId} is now ONLINE`);
          } catch (error) {
            console.error("Error setting driver online:", error);
            socket.emit("error", {
              message: "Failed to set driver online",
            });
          }
        },
      );

      /**
       * Driver goes offline
       */
      socket.on("driver-go-offline", async (data: { userId: string }) => {
        try {
          const parsed = typeof data === "string" ? JSON.parse(data) : data;
          const { userId } = parsed;

          if (!userId) {
            socket.emit("error", {
              message: "driver-go-offline requires userId",
            });
            return;
          }

          const driver = await prisma.driver.findUnique({
            where: { userId },
            select: { id: true },
          });

          if (!driver) {
            socket.emit("error", {
              message: "Driver profile not found for this user",
            });
            return;
          }

          // Check if driver is in active ride
          const driverStatus = await locationTrackingService.getDriverStatus(
            driver.id,
          );

          console.log("Driver status:", driverStatus);

          if (driverStatus === "IN_RIDE") {
            socket.emit("error", {
              message:
                "Cannot go offline while in active ride. Complete or cancel the ride first.",
            });
            return;
          }

          // Set driver offline
          await locationTrackingService.setDriverStatus(driver.id, "OFFLINE");
          await locationTrackingService.setDriverOffline(driver.id);

          // Confirm to driver
          socket.emit("driver-offline-success", {
            userId,
            status: "OFFLINE",
            timestamp: new Date().toISOString(),
          });

          console.log(`Driver ${userId} is now OFFLINE`);
        } catch (error) {
          console.error("Error setting driver offline:", error);
          socket.emit("error", {
            message: "Failed to set driver offline",
          });
        }
      });

      // ==================== USER ONLINE/OFFLINE ====================
      /**
       * User goes online with initial location
       */
      socket.on(
        "user-go-online",
        async (data: { userId: string; lat: number; lng: number }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { userId, lat, lng } = parsed;

            const numLat = Number(lat);
            const numLng = Number(lng);

            if (
              !userId ||
              Number.isNaN(numLat) ||
              Number.isNaN(numLng) ||
              numLat < -90 ||
              numLat > 90 ||
              numLng < -180 ||
              numLng > 180
            ) {
              socket.emit("error", {
                message:
                  "user-go-online requires userId and valid lat/lng coordinates",
              });
              return;
            }

            // Verify user exists
            const user = await prisma.user.findUnique({
              where: { id: userId },
              select: { id: true, status: true },
            });

            if (!user) {
              socket.emit("error", {
                message: "User not found",
              });
              return;
            }

            if (user.status === "BLOCKED") {
              socket.emit("error", {
                message: "Your account has been blocked. Cannot go online.",
              });
              return;
            }

            // Set user location and status to ONLINE
            await locationTrackingService.updateUserLocation(
              userId,
              numLat,
              numLng,
            );
            await locationTrackingService.setUserStatus(userId, "ONLINE");

            // Confirm to user
            socket.emit("user-online-success", {
              userId,
              status: "ONLINE",
              location: { lat: numLat, lng: numLng },
              timestamp: new Date().toISOString(),
            });

            console.log(`User ${userId} is now ONLINE`);
          } catch (error) {
            console.error("Error setting user online:", error);
            socket.emit("error", {
              message: "Failed to set user online",
            });
          }
        },
      );

      /**
       * User goes offline
       */
      socket.on("user-go-offline", async (data: { userId: string }) => {
        try {
          const parsed = typeof data === "string" ? JSON.parse(data) : data;
          const { userId } = parsed;

          if (!userId) {
            socket.emit("error", {
              message: "user-go-offline requires userId",
            });
            return;
          }

          // Verify user exists
          const user = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
          });

          if (!user) {
            socket.emit("error", {
              message: "User not found",
            });
            return;
          }

          // Check if user has active rides/services before going offline
          const activeRide = await prisma.ride.findFirst({
            where: {
              userId,
              status: { in: ["ACCEPTED", "IN_PROGRESS"] },
            },
            select: { id: true },
          });

          if (activeRide) {
            socket.emit("error", {
              message:
                "Cannot go offline while in an active ride. Complete or cancel the ride first.",
            });
            return;
          }

          // Set user offline
          await locationTrackingService.setUserStatus(userId, "OFFLINE");
          await locationTrackingService.setUserOffline(userId);

          // Confirm to user
          socket.emit("user-offline-success", {
            userId,
            status: "OFFLINE",
            timestamp: new Date().toISOString(),
          });

          console.log(`User ${userId} is now OFFLINE`);
        } catch (error) {
          console.error("Error setting user offline:", error);
          socket.emit("error", {
            message: "Failed to set user offline",
          });
        }
      });

      // ==================== LOCATION TRACKING ====================
      /**
       * Driver sends location update
       * Server broadcasts to user watching the ride
       */
      socket.on(
        "driver-location",
        async (data: {
          userId: string;
          rideId: string;
          lat: number;
          lng: number;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            const { userId, rideId, lat, lng } = parsed || {};

            const numLat = Number(lat);
            const numLng = Number(lng);
            const missing =
              !userId || Number.isNaN(numLat) || Number.isNaN(numLng);

            if (missing) {
              socket.emit("error", {
                message:
                  "driver-location requires userId, lat, lng (numbers). rideId is optional.",
              });
              return;
            }

            const driver = await prisma.driver.findUnique({
              where: { userId },
              select: { id: true },
            });

            if (!driver) {
              socket.emit("error", {
                message: "Driver profile not found for this user",
              });
              return;
            }

            // Update location in Redis
            await locationTrackingService.updateDriverLocation(
              driver.id,
              numLat,
              numLng,
              rideId,
            );

            // Broadcast to all users watching this ride
            this.io.to(`ride:${rideId}`).emit("location-update", {
              userId,
              lat: numLat,
              lng: numLng,
              timestamp: new Date().toISOString(),
            });

            // Also broadcast to driver's own socket for confirmation
            socket.emit("location-acked", { success: true });
          } catch (error) {
            console.error("Error updating driver location:", error);
            socket.emit("error", { message: "Failed to update location" });
          }
        },
      );

      /**
       * Driver sends live location specifically to the ride's user
       */
      socket.on(
        "driver-live-location",
        async (data: {
          driverId: string;
          rideId: string;
          lat: number;
          lng: number;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { driverId, rideId, lat, lng } = parsed;

            if (!driverId || !rideId || lat === undefined || lng === undefined) {
              socket.emit("error", {
                message: "driver-live-location requires driverId, rideId, lat, and lng",
              });
              return;
            }

            // Find the ride to get the user ID
            const ride = await prisma.ride.findUnique({
              where: { id: rideId },
              select: { userId: true },
            });

            if (!ride) {
              socket.emit("error", { message: "Ride not found" });
              return;
            }

            // Emit specifically to the user who requested the ride
            this.io.to(`user:${ride.userId}`).emit("live-location-update", {
              rideId,
              driverId,
              lat: Number(lat),
              lng: Number(lng),
              timestamp: new Date().toISOString(),
            });

          } catch (error) {
            console.error("Error in driver-live-location:", error);
            socket.emit("error", { message: "Failed to process live location" });
          }
        },
      );

      /**
       * User starts watching a ride's real-time location
       */
      socket.on("watch-ride", async (data: { rideId: string }) => {
        try {
          socket.join(`ride:${data.rideId}`);
          console.log(
            `User ${socket.data.userId} watching ride ${data.rideId}`,
          );

          // Fetch ride details with driver info
          const ride = await prisma.ride.findUnique({
            where: { id: data.rideId },
            include: {
              driver: {
                include: {
                  user: {
                    select: {
                      firstName: true,
                      lastName: true,
                      phoneNumber: true,
                      profileImage: true,
                    },
                  },
                },
              },
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  phoneNumber: true,
                  profileImage: true,
                },
              },
            },
          });

          if (!ride) {
            socket.emit("error", {
              message: "Ride not found",
            });
            return;
          }

          // Get driver's current location from Redis (if driver assigned)
          let driverLocation = null;
          if (ride.driverId) {
            const location = await locationTrackingService.getDriverLocation(
              ride.driverId,
            );
            if (location) {
              driverLocation = {
                lat: location.lat,
                lng: location.lng,
                lastUpdated: location.lastUpdated,
              };
            }
          }

          // Send comprehensive response
          socket.emit("watching-ride", {
            rideId: data.rideId,
            ride: {
              id: ride.id,
              status: ride.status,
              pickupLat: ride.pickupLat,
              pickupLng: ride.pickupLng,
              pickupAddress: ride.pickupAddress,
              destinationLat: ride.destinationLat,
              destinationLng: ride.destinationLng,
              destinationAddress: ride.destinationAddress,
              finalPrice: ride.finalPrice,
              paymentMethod: ride.paymentMethod,
              startedAt: ride.startedAt,
              completedAt: ride.completedAt,
            },
            driver: ride.driver
              ? {
                id: ride.driver.id,
                firstName: ride.driver.user?.firstName,
                lastName: ride.driver.user?.lastName,
                phoneNumber: ride.driver.user?.phoneNumber,
                profileImage: ride.driver.user?.profileImage,
                vehicleDetails: ride.driver.vehicleDetails,
                licenseNumber: ride.driver.licenseNumber,
                currentLocation: driverLocation,
              }
              : null,
            user: {
              firstName: ride.user.firstName,
              lastName: ride.user.lastName,
              phoneNumber: ride.user.phoneNumber,
              profileImage: ride.user.profileImage,
            },
          });
        } catch (error) {
          console.error("Error watching ride:", error);
          socket.emit("error", {
            message: "Failed to watch ride",
          });
        }
      });

      /**
       * User stops watching a ride
       */
      socket.on("unwatch-ride", (data: { rideId: string }) => {
        socket.leave(`ride:${data.rideId}`);
        console.log(
          `User ${socket.data.userId} stopped watching ride ${data.rideId}`,
        );
      });

      // ==================== RIDE EVENTS ====================
      /**
       * Broadcast ride status changes to all interested parties
       */
      socket.on(
        "ride-status-changed",
        (data: {
          rideId: string;
          status: string;
          userId: string;
          driverUserId: string;
        }) => {
          // Notify both user and driver
          this.io.to(`user:${data.userId}`).emit("ride-status-update", {
            rideId: data.rideId,
            status: data.status,
          });

          if (data.driverUserId) {
            this.io.to(`user:${data.driverUserId}`).emit("ride-status-update", {
              rideId: data.rideId,
              status: data.status,
            });
          }
        },
      );

      // ==================== CHAT / MESSAGING ====================

      /**
       * Join a chat room for a specific conversation context
       * Emit: join-chat { userId, otherUserId, rideId?, hiringId?, deliveryId?, freightId? }
       */
      socket.on(
        "join-chat",
        (data: {
          userId: string;
          otherUserId: string;
          rideId?: string;
          hiringId?: string;
          deliveryId?: string;
          freightId?: string;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            const contextId =
              parsed.rideId ||
              parsed.hiringId ||
              parsed.deliveryId ||
              parsed.freightId;

            if (!contextId) {
              socket.emit("error", {
                message:
                  "join-chat requires at least one context id (rideId, hiringId, deliveryId, freightId)",
              });
              return;
            }

            // Sort user IDs so both parties join the same room
            const roomId = `chat:${contextId}`;
            socket.join(roomId);

            socket.emit("chat-joined", { roomId, contextId });
            console.log(`User ${parsed.userId} joined chat room ${roomId}`);
          } catch (error) {
            console.error("Error joining chat room:", error);
            socket.emit("error", { message: "Failed to join chat room" });
          }
        },
      );

      /**
       * Send a real-time message
       * Emit: send-message { senderId, receiverId, content, rideId?, hiringId?, deliveryId?, freightId? }
       * Receive: chat-message { message }
       */
      socket.on(
        "send-message",
        async (data: {
          senderId: string;
          receiverId: string;
          content: string;
          rideId?: string;
          hiringId?: string;
          deliveryId?: string;
          freightId?: string;
          artisanId?: string;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            const { senderId, receiverId, content } = parsed;

            if (!senderId || !receiverId || !content?.trim()) {
              socket.emit("error", {
                message: "send-message requires senderId, receiverId, content",
              });
              return;
            }

            // Persist message to database
            const message = await ChatService.sendMessage({
              senderId,
              receiverId,
              content,
              context: {
                rideId: parsed.rideId,
                hiringId: parsed.hiringId,
                deliveryId: parsed.deliveryId,
                freightId: parsed.freightId,
                artisanId: parsed.artisanId,
              },
            });

            // Deliver to receiver's personal room
            this.io.to(`user:${receiverId}`).emit("chat-message", { message });

            // Echo back to sender for confirmation
            socket.emit("message-sent", { message });
          } catch (error) {
            console.error("Error sending message:", error);
            socket.emit("error", { message: "Failed to send message" });
          }
        },
      );

      /**
       * Mark messages as read
       * Emit: mark-read { userId, otherUserId, rideId?, hiringId?, deliveryId?, freightId? }
       */
      socket.on(
        "mark-read",
        async (data: {
          userId: string;
          otherUserId: string;
          rideId?: string;
          hiringId?: string;
          deliveryId?: string;
          freightId?: string;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            const contextFilter: any = {};
            if (parsed.rideId) contextFilter.rideId = parsed.rideId;
            else if (parsed.hiringId) contextFilter.hiringId = parsed.hiringId;
            else if (parsed.deliveryId)
              contextFilter.deliveryId = parsed.deliveryId;
            else if (parsed.freightId)
              contextFilter.freightId = parsed.freightId;

            await prisma.message.updateMany({
              where: {
                ...contextFilter,
                senderId: parsed.otherUserId,
                receiverId: parsed.userId,
                read: false,
              },
              data: { read: true },
            });

            socket.emit("messages-marked-read", { success: true });
          } catch (error) {
            console.error("Error marking messages read:", error);
          }
        },
      );

      // ==================== View Request ====================
      /**
       * Driver views a hiring request — increments viewRequests on DriverHiring.
       * Emit:   view-request          { hiringId }                      — from driver
       * Receive: view-request-success  { success, hiringId, viewRequests } — to driver (confirmation)
       * Receive: new-view-request      { hiringId, viewRequests }         — to owner (user who created hiring)
       */
      socket.on("view-request", async (data: { hiringId: string }) => {
        try {
          const parsed = typeof data === "string" ? JSON.parse(data) : data;
          const { hiringId } = parsed;

          if (!hiringId) {
            socket.emit("error", { message: "view-request requires hiringId" });
            return;
          }

          // Increment count in DB and emit 'new-view-request' to the owner via service
          const updatedHiring =
            await DriverHiringService.incrementViewRequest(hiringId);

          // Confirm success back to the driver who triggered the view
          socket.emit("view-request-success", {
            success: true,
            hiringId: updatedHiring.id,
            viewRequests: updatedHiring.viewRequests,
          });

          console.log(
            `Hiring ${hiringId} viewed. Total views: ${updatedHiring.viewRequests}`,
          );
        } catch (error) {
          console.error("Error in view-request:", error);
          socket.emit("error", { message: "Failed to update view requests" });
        }
      });

      // ==================== Available Hiring ====================
      socket.on(
        "available-hiring",
        async (data: { driverId: string; page: number; limit: number }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { driverId, page, limit } = parsed;

            if (!driverId) {
              socket.emit("error", {
                message: "available-hiring requires driverId",
              });
              return;
            }

            // Fetch driver and their associated userId
            const driver = await prisma.driver.findUnique({
              where: { id: driverId },
              select: { id: true, userId: true },
            });

            if (!driver) {
              socket.emit("error", { message: "Driver profile not found" });
              return;
            }

            // 1. Set driver status to ONLINE_AVAILABLE in Redis/DB
            await locationTrackingService.setDriverStatus(
              driver.id,
              "ONLINE_AVAILABLE",
            );

            // 2. Fetch actually available hiring requests from the service
            // This returns pending hirings that haven't been assigned yet
            const availableHirings =
              await DriverHiringService.getAvailableHirings(
                driver.id,
                page,
                limit,
              );

            // 3. PUSH the data back to the driver immediately
            socket.emit("available-hiring-list", {
              success: true,
              status: "ONLINE_AVAILABLE",
              data: availableHirings.hirings,
              total: availableHirings.total,
            });

            console.log(
              `Driver ${driver.userId} is ONLINE and received ${availableHirings.total} hiring offers`,
            );
          } catch (error) {
            console.error("Error in available-hiring push:", error);
            socket.emit("error", {
              message: "Failed to sync available hirings",
            });
          }
        },
      );

      /**
       * Make Hiring Offer
       * Payload: { hiringId, driverId, dailyRate, totalPrice, message?, ... }
       */
      socket.on(
        "make-hiring-offer",
        async (data: {
          hiringId: string;
          driverId: string;
          dailyRate: number;
          totalPrice: number;
          message?: string;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            // 1. Execute the business logic via Service (DB changes, FCM, Socket push, etc.)
            const offer = await DriverHiringService.makeOffer(parsed);

            // 2. Confirm success back to the Driver
            socket.emit("make-offer-success", {
              message: "Offer submitted successfully",
              offerId: offer,
            });

            console.log(
              `Driver ${parsed.driverId} made an offer on Hiring ${parsed.hiringId}`,
            );
          } catch (error: any) {
            console.error("Error making hiring offer via socket:", error);
            socket.emit("error", {
              message: error.message || "Failed to submit offer",
            });
          }
        },
      );

      socket.on(
        "start-ride",
        async (data: { hiringId: string; driverId: string }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            // 1. Execute the business logic via Service (DB changes, FCM, Socket push, etc.)
            const offer = await DriverHiringService.startRide(
              parsed.hiringId,
              parsed.driverId,
            );

            // 2. Confirm success back to the Driver
            socket.emit("start-ride-success", {
              message: "Ride started successfully",
              offerId: offer,
            });

            console.log(
              `Driver ${parsed.driverId} started ride on Hiring ${parsed.hiringId}`,
            );
          } catch (error: any) {
            console.error("Error starting ride via socket:", error);
            socket.emit("error", {
              message: error.message || "Failed to start ride",
            });
          }
        },
      );

      socket.on(
        "driver-arrived",
        async (data: { hiringId: string; driverId: string }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            // 1. Execute the business logic via Service (DB changes, FCM, Socket push, etc.)
            const offer = await DriverHiringService.driverArrived(
              parsed.hiringId,
              parsed.driverId,
            );

            // 2. Confirm success back to the Driver
            socket.emit("driver-arrived-success", {
              message: "Driver arrived successfully",
              offerId: offer,
            });

            console.log(
              `Driver ${parsed.driverId} arrived on Hiring ${parsed.hiringId}`,
            );
          } catch (error: any) {
            console.error("Error driver arrived via socket:", error);
            socket.emit("error", {
              message: error.message || "Failed to driver arrived",
            });
          }
        },
      );

      socket.on(
        "driver-complete-ride",
        async (data: { hiringId: string; driverId: string }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            // 1. Execute the business logic via Service (DB changes, FCM, Socket push, etc.)
            const offer = await DriverHiringService.driverCompleteRide(
              parsed.hiringId,
              parsed.driverId,
            );

            // 2. Confirm success back to the Driver
            socket.emit("driver-complete-ride-success", {
              message: "Ride completed successfully",
              CHECK_PAYMENT: true,
              offerId: offer,
            });

            console.log(
              `Driver ${parsed.driverId} completed ride on Hiring ${parsed.hiringId}`,
            );
          } catch (error: any) {
            console.error("Error completing ride via socket:", error);
            socket.emit("error", {
              message: error.message || "Failed to complete ride",
            });
          }
        },
      );

      socket.on(
        "payment-completed",
        async (data: { hiringId: string; driverId: string }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            // 1. Execute the business logic via Service (DB changes, FCM, Socket push, etc.)
            const offer = await DriverHiringService.paymentCompleted(
              parsed.hiringId,
              parsed.driverId,
            );

            // 2. Confirm success back to the Driver
            socket.emit("payment-completed-success", {
              message: "Payment completed successfully",
              offerId: offer,
            });

            console.log(
              `Driver ${parsed.driverId} completed payment on Hiring ${parsed.hiringId}`,
            );
          } catch (error: any) {
            console.error("Error completing payment via socket:", error);
            socket.emit("error", {
              message: error.message || "Failed to complete payment",
            });
          }
        },
      );

      socket.on(
        "user-complete-ride",
        async (data: { hiringId: string; userId: string }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;

            // 1. Execute the business logic via Service (DB changes, FCM, Socket push, etc.)
            const offer = await DriverHiringService.userCompleteRide(
              parsed.hiringId,
              parsed.userId,
            );

            // 2. Confirm success back to the Driver
            socket.emit("user-complete-ride-success", {
              message: "Ride completed successfully",
              feedback: "provide_feedback",
              offerId: offer,
            });

            console.log(
              `User ${parsed.userId} completed ride on Hiring ${parsed.hiringId}`,
            );
          } catch (error: any) {
            console.error("Error completing ride via socket:", error);
            socket.emit("error", {
              message: error.message || "Failed to complete ride",
            });
          }
        },
      );

      /**
       * User provides feedback/rating for a hiring service
       * Emit: provide-hiring-feedback { hiringId, userId, rating, feedback, tags? }
       */
      socket.on(
        "provide-hiring-feedback",
        async (data: {
          hiringId: string;
          userId: string;
          rating: number;
          feedback: string;
          tags?: string[];
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { hiringId } = parsed;

            if (!hiringId) {
              socket.emit("error", {
                message: "provide-hiring-feedback requires hiringId",
              });
              return;
            }

            // 1. Check if hiring exists and get its rating status
            const hiring = await prisma.driverHiring.findUnique({
              where: { id: hiringId },
              include: { rating: true },
            });

            if (!hiring) {
              socket.emit("error", { message: "Hiring request not found" });
              return;
            }

            // 2. If already rated, just emit success and return
            if (hiring.rating) {
              socket.emit("hiring-feedback-success", {
                success: true,
                message: "Feedback already provided",
                data: hiring.rating,
              });
              return;
            }

            // 3. Execute the business logic via Service
            const rating = await DriverHiringService.rateHiring(
              {
                hiringId: parsed.hiringId,
                rating: Number(parsed.rating),
                feedback: parsed.feedback,
                tags: parsed.tags || [],
              },
              parsed.userId,
            );

            // 4. Confirm success back to the User
            socket.emit("hiring-feedback-success", {
              success: true,
              message: "Feedback provided successfully",
              data: rating,
            });

            console.log(
              `User ${parsed.userId} provided feedback on Hiring ${parsed.hiringId}`,
            );
          } catch (error: any) {
            console.error("Error providing feedback via socket:", error);
            socket.emit("error", {
              message: error.message || "Failed to provide feedback",
            });
          }
        },
      );

      // ==================== Hiring Real-time tracking ====================

      /**
       * Driver shares their real-time location for a hiring
       * Emit: hiring-share-location { userId, hiringId, lat, lng }
       */
      socket.on(
        "hiring-share-location",
        async (data: {
          userId: string;
          hiringId: string;
          lat: number;
          lng: number;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { userId, hiringId, lat, lng } = parsed;

            if (!hiringId || lat === undefined || lng === undefined) {
              socket.emit("error", {
                message:
                  "hiring-share-location requires hiringId, lat, and lng",
              });
              return;
            }

            const hiring = await prisma.driverHiring.findUnique({
              where: { id: hiringId },
            });

            if (!hiring) {
              socket.emit("error", { message: "Hiring not found" });
              return;
            }

            // emit to self
            socket.emit("hiring-share-location", {
              userId,
              hiringId,
              lat,
              lng,
              timestamp: new Date().toISOString(),
            });

            emitToUser(hiring.userId, "hiring-share-location", {
              userId,
              hiringId,
              lat,
              lng,
              timestamp: new Date().toISOString(),
            });

            console.log(
              `Driver ${userId} sharing location for hiring ${hiringId}: ${lat}, ${lng}`,
            );
          } catch (error) {
            console.error("Error in hiring-share-location:", error);
            socket.emit("error", {
              message: "Failed to share hiring location",
            });
          }
        },
      );

      /**
       * User stops watching a hiring's real-time location
       */
      socket.on("unwatch-hiring", (data: { hiringId: string }) => {
        socket.leave(`hiring:${data.hiringId}`);
        console.log(
          `Socket ${socket.id} stopped watching hiring ${data.hiringId}`,
        );
      });

      // ==================== Ride Management Section ====================

      socket.on(
        "available-ride",
        async (data: { driverId: string; page: number; limit: number }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { driverId, page = 1, limit = 10 } = parsed;
            if (!driverId) {
              socket.emit("error", {
                message: "available-ride requires driverId",
              });
              return;
            }
            const result = await RideServices.getAvailableRidesForDriver(
              driverId,
              page,
              limit,
            );
            socket.emit("available-ride-list", {
              success: true,
              data: result.data,
              total: result.total,
              page: result.page,
              limit: result.limit,
            });
          } catch (error: any) {
            console.error("Error in available-ride:", error);
            socket.emit("error", {
              message: error.message || "Failed to fetch available rides",
            });
          }
        },
      );

      socket.on(
        "ride-make-offer",
        async (data: {
          rideId: string;
          driverId: string;
          offeredPrice: number;
          arrivingIn: number,
          message?: string;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const offer = await RideServices.makeCounterOffer(parsed);
            socket.emit("ride-make-offer", {
              success: true,
              data: offer,

            });
          } catch (error: any) {
            console.error("Error in ride-make-offer:", error);
            socket.emit("error", {
              message: error.message || "Failed to make offer",
            });
          }
        },
      );

      socket.on(
        "ride-share-location",
        async (data: {
          userId: string;
          rideId: string;
          lat: number;
          lng: number;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { userId, rideId, lat, lng } = parsed;

            if (!rideId || lat === undefined || lng === undefined) {
              socket.emit("error", {
                message: "ride-share-location requires rideId, lat, and lng",
              });
              return;
            }

            const ride = await prisma.ride.findUnique({
              where: { id: rideId },
            });

            if (!ride) {
              socket.emit("error", { message: "Ride not found" });
              return;
            }

            // emit to self
            socket.emit("ride-share-location", {
              userId,
              rideId,
              lat,
              lng,
              timestamp: new Date().toISOString(),
            });

            emitToUser(ride.userId, "ride-share-location", {
              userId,
              rideId,
              lat,
              lng,
              timestamp: new Date().toISOString(),
            });

            console.log(
              `Driver ${userId} sharing location for ride ${rideId}: ${lat}, ${lng}`,
            );
          } catch (error) {
            console.error("Error in ride-share-location:", error);
            socket.emit("error", {
              message: "Failed to share ride location",
            });
          }
        },
      );

      // ==================== Courier Services Management Section ====================

      socket.on(
        "available-courier",
        async (data: { courierId: string; page: number; limit: number }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { courierId, page = 1, limit = 10 } = parsed;

            const result = await CourierServices.getAvailableDeliveries(
              courierId,
              page,
              limit,
            );

            socket.emit("available-courier-list", {
              success: true,
              data: result.deliveries,
              total: result.total,
              page: result.page,
              limit: result.limit,
            });
          } catch (error: any) {
            console.error("Error in available-ride:", error);
            socket.emit("error", {
              message: error.message || "Failed to fetch available rides",
            });
          }
        },
      );

      socket.on(
        "courier-share-location",
        async (data: {
          userId: string;
          courierDeliveryId: string;
          lat: number;
          lng: number;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { userId, courierId, lat, lng } = parsed;

            console.log("courier-share-location", userId, courierId, lat, lng);

            if (!courierId || lat === undefined || lng === undefined) {
              socket.emit("error", {
                message:
                  "courier-share-location requires courierDeliveryId, lat, and lng",
              });
              return;
            }

            const courierDelivery = await prisma.courierDelivery.findUnique({
              where: { id: courierId },
            });

            if (!courierDelivery) {
              socket.emit("error", { message: "Courier not found" });
              return;
            }

            // emit to self
            socket.emit("courier-share-location", {
              userId,
              courierId,
              lat,
              lng,
              timestamp: new Date().toISOString(),
            });

            emitToUser(courierDelivery.userId, "courier-share-location", {
              userId,
              courierId,
              lat,
              lng,
              timestamp: new Date().toISOString(),
            });

            console.log(
              `Driver ${userId} sharing location for courier ${courierId}: ${lat}, ${lng}`,
            );
          } catch (error) {
            console.error("Error in courier-share-location:", error);
            socket.emit("error", {
              message: "Failed to share courier location",
            });
          }
        },
      );

      // ==================== Freight Services Management Section ====================

      socket.on(
        "available-freight",
        async (data: { driverId: string; page: number; limit: number }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { driverId, page = 1, limit = 10 } = parsed;

            const result = await FreightService.getAvailableFreight(
              driverId,
              page,
              limit,
            );

            socket.emit("available-freight-list", {
              success: true,
              data: result.freightRequests,
              total: result.total,
              page: result.page,
              limit: result.limit,
            });
          } catch (error: any) {
            console.error("Error in available-freight:", error);
            socket.emit("error", {
              message: error.message || "Failed to fetch available freights",
            });
          }
        },
      );

      socket.on(
        "freight-share-location",
        async (data: {
          userId: string;
          freightId: string;
          lat: number;
          lng: number;
        }) => {
          try {
            const parsed = typeof data === "string" ? JSON.parse(data) : data;
            const { userId, freightId, lat, lng } = parsed;

            if (!freightId || lat === undefined || lng === undefined) {
              socket.emit("error", {
                message: "freight-share-location requires freightId, lat, and lng",
              });
              return;
            }

            const freight = await prisma.freightDelivery.findUnique({
              where: { id: freightId },
            });

            if (!freight) {
              socket.emit("error", { message: "Freight not found" });
              return;
            }

            // emit to self
            socket.emit("freight-share-location", {
              userId,
              freightId,
              lat,
              lng,
              timestamp: new Date().toISOString(),
            });

            emitToUser(freight.userId, "freight-share-location", {
              userId,
              freightId,
              lat,
              lng,
              timestamp: new Date().toISOString(),
            });

            console.log(
              `Driver ${userId} sharing location for freight ${freightId}: ${lat}, ${lng}`,
            );
          } catch (error) {
            console.error("Error in freight-share-location:", error);
            socket.emit("error", {
              message: "Failed to share freight location",
            });
          }
        },
      );

      // ==================== CONNECTION MANAGEMENT ====================
      socket.on("disconnect", async () => {
        console.log(`User disconnected: ${socket.id}`);

        // If it's a driver, handle automatic offline
        if (socket.data.role === "driver" && socket.data.userId) {
          try {
            const driverUserId = socket.data.userId;
            const driver = await prisma.driver.findUnique({
              where: { userId: driverUserId },
              select: { id: true },
            });

            if (!driver) {
              console.log(`Driver profile not found for user ${driverUserId}`);
              return;
            }

            const driverId = driver.id;
            const driverStatus =
              await locationTrackingService.getDriverStatus(driverId);

            // Check for active services across all service types
            const [activeRide, activeHiring, activeFreight] = await Promise.all([
              prisma.ride.findFirst({
                where: { driverId, status: { in: ["ACCEPTED", "IN_PROGRESS"] } },
                select: { id: true },
              }),
              prisma.driverHiring.findFirst({
                where: { hiredDriverId: driverId, requestStatus: { in: ["ACCEPTED", "IN_PROGRESS"] } },
                select: { id: true },
              }),
              prisma.freightDelivery.findFirst({
                where: { driverId, status: { in: ["ACCEPTED", "IN_PROGRESS"] } },
                select: { id: true },
              }),
            ]);

            const hasActiveService = activeRide || activeHiring || activeFreight;

            if (driverStatus === "ONLINE_AVAILABLE") {
              // No active service - mark offline immediately
              await locationTrackingService.forceDriverOffline(driverId);
              console.log(
                `Driver ${driverUserId} auto-marked OFFLINE due to disconnect`,
              );
            } else if (hasActiveService) {
              // Has active service - preserve IN_RIDE status with grace period
              console.log(
                `Driver ${driverUserId} disconnected but has active service - status preserved for reconnection`,
                { activeRide: !!activeRide, activeHiring: !!activeHiring, activeFreight: !!activeFreight },
              );
              // Set a timer to auto-offline if they don't reconnect within 5 minutes
              setTimeout(
                async () => {
                  try {
                    const currentStatus =
                      await locationTrackingService.getDriverStatus(driverId);
                    const location =
                      await locationTrackingService.getDriverLocation(driverId);

                    if (currentStatus === "IN_RIDE" && location) {
                      const lastUpdate = new Date(location.lastUpdated);
                      const timeSinceUpdate = Date.now() - lastUpdate.getTime();

                      if (timeSinceUpdate > 5 * 60 * 1000) {
                        console.log(
                          `Driver ${driverUserId} hasn't reconnected in 5 mins - marking OFFLINE`,
                        );
                        await locationTrackingService.forceDriverOffline(driverId);
                      }
                    }
                  } catch (error) {
                    console.error(
                      `Error checking driver ${driverUserId} timeout:`,
                      error,
                    );
                  }
                },
                5 * 60 * 1000,
              );
            } else {
              // IN_RIDE but no active service found - force offline
              await locationTrackingService.forceDriverOffline(driverId);
              console.log(
                `Driver ${driverUserId} had IN_RIDE status but no active service - force OFFLINE`,
              );
            }
          } catch (error) {
            console.error("Error handling driver disconnect:", error);
          }
        }

        // If it's a user, handle automatic offline
        if (socket.data.role === "user" && socket.data.userId) {
          try {
            const userId = socket.data.userId;
            const userStatus =
              await locationTrackingService.getUserStatus(userId);

            if (userStatus === "ONLINE") {
              // Check if user has active rides before auto-offline
              const activeRide = await prisma.ride.findFirst({
                where: {
                  userId,
                  status: { in: ["ACCEPTED", "IN_PROGRESS"] },
                },
                select: { id: true },
              });

              if (activeRide) {
                // User has active ride — preserve ONLINE status, set grace period
                console.log(
                  `User ${userId} disconnected but has active ride - status preserved for reconnection`,
                );
                setTimeout(
                  async () => {
                    try {
                      const currentStatus =
                        await locationTrackingService.getUserStatus(userId);
                      const location =
                        await locationTrackingService.getUserLocation(userId);

                      if (currentStatus === "ONLINE" && location) {
                        const lastUpdate = new Date(location.lastUpdated);
                        const timeSinceUpdate =
                          Date.now() - lastUpdate.getTime();

                        if (timeSinceUpdate > 5 * 60 * 1000) {
                          // 5 minutes
                          console.log(
                            `User ${userId} hasn't reconnected in 5 mins - marking OFFLINE`,
                          );
                          await locationTrackingService.setUserStatus(
                            userId,
                            "OFFLINE",
                          );
                        }
                      }
                    } catch (error) {
                      console.error(
                        `Error checking user ${userId} timeout:`,
                        error,
                      );
                    }
                  },
                  5 * 60 * 1000,
                ); // 5 minutes grace period
              } else {
                // No active ride — mark offline immediately
                await locationTrackingService.setUserStatus(userId, "OFFLINE");
                await locationTrackingService.setUserOffline(userId);
                console.log(
                  `User ${userId} auto-marked OFFLINE due to disconnect`,
                );
              }
            }
          } catch (error) {
            console.error("Error handling user disconnect:", error);
          }
        }
      });

      // Handle driver app/browser closing explicitly
      socket.on("driver-closing-app", async (data: { userId: string }) => {
        try {
          const parsed = typeof data === "string" ? JSON.parse(data) : data;
          const { userId } = parsed;

          if (!userId) return;

          console.log(`Driver ${userId} is closing app`);

          // Try to gracefully go offline if possible
          const driverStatus =
            await locationTrackingService.getDriverStatus(userId);

          if (driverStatus === "ONLINE_AVAILABLE") {
            await locationTrackingService.setDriverStatus(userId, "OFFLINE");
            await locationTrackingService.setDriverOffline(userId);
          }
        } catch (error) {
          console.error("Error handling driver app close:", error);
        }
      });

      // Handle user app/browser closing explicitly
      socket.on("user-closing-app", async (data: { userId: string }) => {
        try {
          const parsed = typeof data === "string" ? JSON.parse(data) : data;
          const { userId } = parsed;

          if (!userId) return;

          console.log(`User ${userId} is closing app`);

          // Try to gracefully go offline if possible
          const userStatus =
            await locationTrackingService.getUserStatus(userId);

          if (userStatus === "ONLINE") {
            await locationTrackingService.setUserStatus(userId, "OFFLINE");
            await locationTrackingService.setUserOffline(userId);
          }
        } catch (error) {
          console.error("Error handling user app close:", error);
        }
      });

      socket.on("error", (error) => {
        console.error(`Socket error from ${socket.id}:`, error);
      });
    });
  }

  /**
   * Broadcast location update to all watching users (called from service)
   */
  public broadcastLocation(rideId: string, location: any) {
    this.io.to(`ride:${rideId}`).emit("location-update", location);
  }

  /**
   * Send notification to specific user via socket
   */
  public sendNotification(userId: string, notification: any) {
    this.io.to(`user:${userId}`).emit("notification", notification);
  }

  /**
   * Get Socket.IO server instance
   */
  public getIO(): SocketIOServer {
    return this.io;
  }
}

export default RideSocket;
