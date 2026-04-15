import {
  CourierDelivery,
  CourierOffer,
  DeliveryRating,
  DeliveryStop,
} from "@prisma/client"
import prisma from "../../../shared/prisma"
import ApiError from "../../../errors/ApiErrors"
import { pricingHelper } from "../../utils/pricingHelper"
import {
  ICreateDeliveryRequest,
  IMakeOfferRequest,
  IAcceptOfferRequest,
  IConfirmDeliveryRequest,
  IRateDeliveryRequest,
} from "./courier.interface"
import { NotificationService } from "../Notification/notification.service"

export class CourierService {
  /**
   * Create a new delivery request by user
   */
  static async createDelivery(
    payload: ICreateDeliveryRequest,
  ): Promise<CourierDelivery> {
    try {
      // Calculate base price
      const basePriceGenerated = await pricingHelper.calculateBasePrice(
        payload.pickupLat,
        payload.pickupLng,
        payload.destinationLat,
        payload.destinationLng,
      )

      // Add vehicle type multiplier
      const vehicleMultiplier = this.getVehicleMultiplier(payload.vehicleType)
      const adjustedPrice = basePriceGenerated * vehicleMultiplier

      // Create delivery request
      const delivery = await prisma.courierDelivery.create({
        data: {
          userId: payload.userId,
          deliveryType: payload.deliveryType,
          vehicleType: payload.vehicleType,
          status: "PENDING",
          paymentMethod: payload.paymentMethod,

          pickupLat: payload.pickupLat,
          pickupLng: payload.pickupLng,
          pickupAddress: payload.pickupAddress,

          destinationLat: payload.destinationLat,
          destinationLng: payload.destinationLng,
          destinationAddress: payload.destinationAddress,

          basePriceGenerated: adjustedPrice,
          offeredPrice: payload.offeredPrice || adjustedPrice,
          autoAcceptEnabled: payload.autoAcceptEnabled || false,
          autoAcceptPrice: payload.autoAcceptPrice,

          packageDescription: payload.packageDescription,
          estimatedWeight: payload.estimatedWeight,
          specialInstructions: payload.specialInstructions,

          senderName: payload.senderName,
          senderPhone: payload.senderPhone,
          senderEmail: payload.senderEmail,

          receiverName: payload.receiverName,
          receiverPhone: payload.receiverPhone,
          receiverEmail: payload.receiverEmail,

          deliveryPin: this.generateDeliveryPin(),
        },
      })

      return delivery
    } catch (error) {
      throw new ApiError(
        400,
        `Failed to create delivery: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Get available deliveries for courier (PENDING deliveries)
   */
  static async getAvailableDeliveries(
    courierId: string,
    page: number = 1,
    limit: number = 10,
  ) {
    try {
      const skip = (page - 1) * limit

      const [deliveries, total] = await Promise.all([
        prisma.courierDelivery.findMany({
          where: {
            status: "PENDING",
            courierId: null, // Not yet assigned
          },
          include: {
            offers: {
              where: { courierId },
            },
          },
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
        }),
        prisma.courierDelivery.count({
          where: {
            status: "PENDING",
            courierId: null,
          },
        }),
      ])

      return {
        deliveries,
        total,
        page,
        limit,
      }
    } catch (error) {
      throw new ApiError(
        400,
        `Failed to fetch available deliveries: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Make an offer on a delivery
   */
  static async makeOffer(payload: IMakeOfferRequest): Promise<CourierOffer> {
    try {
      // Check if delivery exists
      const delivery = await prisma.courierDelivery.findUnique({
        where: { id: payload.deliveryId },
      })

      if (!delivery) {
        throw new ApiError(404, "Delivery not found")
      }

      if (delivery.status !== "PENDING") {
        throw new ApiError(400, "Delivery is no longer available")
      }

      // Check if courier already made an offer
      const existingOffer = await prisma.courierOffer.findFirst({
        where: {
          deliveryId: payload.deliveryId,
          courierId: payload.courierId,
        },
      })

      if (existingOffer) {
        throw new ApiError(
          400,
          "You have already made an offer on this delivery",
        )
      }

      // Validate offered price (should be within reasonable range)
      const basePriceGenerated = delivery.basePriceGenerated
      if (payload.offeredPrice < basePriceGenerated * 0.8) {
        throw new ApiError(400, "Offered price is too low")
      }

      // Create offer
      const offer = await prisma.courierOffer.create({
        data: {
          deliveryId: payload.deliveryId,
          courierId: payload.courierId,
          offeredPrice: payload.offeredPrice,
          estimatedTimeMin: payload.estimatedTimeMin,
          message: payload.message,
          status: "PENDING",
        },
      })

      // Send notification to user
      const courier = await prisma.driver.findUnique({
        where: { id: payload.courierId },
        include: { user: true },
      })

      if (courier) {
        await NotificationService.sendSingleNotification(
          courier.userId,
          delivery.userId,
          {
            title: "New Delivery Offer",
            body: `A courier has made an offer of ₦${payload.offeredPrice.toFixed(2)}`,
            deliveryId: payload.deliveryId,
          },
        )
      }

      return offer
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(
        400,
        `Failed to make offer: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Accept a courier's offer
   */
  static async acceptOffer(
    payload: IAcceptOfferRequest,
  ): Promise<CourierDelivery> {
    try {
      // Check if offer exists
      const offer = await prisma.courierOffer.findUnique({
        where: { id: payload.offerId },
      })

      if (!offer) {
        throw new ApiError(404, "Offer not found")
      }

      // Check if user owns the delivery
      const delivery = await prisma.courierDelivery.findUnique({
        where: { id: offer.deliveryId },
      })

      if (!delivery) {
        throw new ApiError(404, "Delivery not found")
      }

      if (delivery.userId !== payload.userId) {
        throw new ApiError(403, "Unauthorized to accept this offer")
      }

      if (delivery.status !== "PENDING") {
        throw new ApiError(400, "Delivery is no longer available")
      }

      // Update delivery with accepted offer
      const updatedDelivery = await prisma.courierDelivery.update({
        where: { id: offer.deliveryId },
        data: {
          courierId: offer.courierId,
          status: "ACCEPTED",
          finalPrice: offer.offeredPrice,
          offers: {
            updateMany: {
              where: { id: { not: payload.offerId } },
              data: { status: "REJECTED" },
            },
          },
        },
      })

      // Update accepted offer
      await prisma.courierOffer.update({
        where: { id: payload.offerId },
        data: { status: "ACCEPTED" },
      })

      // Send notification to accepted courier
      await NotificationService.sendSingleNotification(
        delivery.userId,
        offer.courierId,
        {
          title: "Offer Accepted",
          body: `Your offer for delivery has been accepted!`,
          deliveryId: offer.deliveryId,
        },
      )

      return updatedDelivery
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(
        400,
        `Failed to accept offer: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Get delivery details
   */
  static async getDeliveryDetails(deliveryId: string, userId: string) {
    try {
      const delivery = await prisma.courierDelivery.findUnique({
        where: { id: deliveryId },
        include: {
          user: {
            select: { id: true, firstName: true, lastName: true, profileImage: true },
          },
          courier: {
            select: { id: true },
            include: {
              user: {
                select: { phoneNumber: true, profileImage: true, firstName: true, lastName: true, email: true},
              },
            },
          },
          offers: {
            select: {
              id: true,
              offeredPrice: true,
              estimatedTimeMin: true,
              status: true,
              createdAt: true,
            },
          },
          stops: {
            orderBy: { sequence: "asc" },
          },
          rating: true,
        },
      })

      if (!delivery) {
        throw new ApiError(404, "Delivery not found")
      }

      // Check authorization (user or courier)
      if (delivery.userId !== userId && delivery.courierId !== userId) {
        throw new ApiError(403, "Unauthorized to view this delivery")
      }

      return delivery
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(
        400,
        `Failed to fetch delivery details: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Confirm delivery with PIN
   */
  static async confirmDelivery(
    payload: IConfirmDeliveryRequest,
  ): Promise<CourierDelivery> {
    try {
      const delivery = await prisma.courierDelivery.findUnique({
        where: { id: payload.deliveryId },
      })

      if (!delivery) {
        throw new ApiError(404, "Delivery not found")
      }

      if (delivery.courierId !== payload.courierId) {
        throw new ApiError(403, "Unauthorized - courier mismatch")
      }

      // Verify PIN
      if (delivery.deliveryPin !== payload.pin) {
        throw new ApiError(400, "Invalid delivery PIN")
      }

      if (delivery.status !== "IN_PROGRESS") {
        throw new ApiError(400, "Delivery is not in progress")
      }

      // Mark delivery as completed
      const completedDelivery = await prisma.courierDelivery.update({
        where: { id: payload.deliveryId },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
        },
      })

      // Send notification to user
      await NotificationService.sendSingleNotification(
        delivery.courierId!,
        delivery.userId,
        {
          title: "Delivery Completed",
          body: `Your delivery has been completed successfully!`,
          deliveryId: delivery.id,
        },
      )

      return completedDelivery
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(
        400,
        `Failed to confirm delivery: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Rate a delivery
   */
  static async rateDelivery(
    payload: IRateDeliveryRequest,
    userId: string,
  ): Promise<DeliveryRating> {
    try {
      const delivery = await prisma.courierDelivery.findUnique({
        where: { id: payload.deliveryId },
      })

      if (!delivery) {
        throw new ApiError(404, "Delivery not found")
      }

      if (delivery.userId !== userId) {
        throw new ApiError(403, "Unauthorized - only the user can rate")
      }

      if (delivery.status !== "COMPLETED") {
        throw new ApiError(400, "Delivery must be completed to rate")
      }

      if (payload.rating < 1 || payload.rating > 5) {
        throw new ApiError(400, "Rating must be between 1 and 5")
      }

      // Check if already rated
      const existingRating = await prisma.deliveryRating.findUnique({
        where: { deliveryId: payload.deliveryId },
      })

      if (existingRating) {
        throw new ApiError(400, "Delivery already rated")
      }

      // Create rating
      const rating = await prisma.deliveryRating.create({
        data: {
          deliveryId: payload.deliveryId,
          userId: delivery.userId,
          courierId: delivery.courierId!,
          rating: payload.rating,
          feedback: payload.feedback,
        },
      })

      // Send notification to courier
      await NotificationService.sendSingleNotification(
        delivery.userId,
        delivery.courierId!,
        {
          title: "Delivery Rated",
          body: `You received a ${payload.rating}-star rating for a delivery`,
        },
      )

      return rating
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(
        400,
        `Failed to rate delivery: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Get delivery tracking information
   */
  static async getDeliveryTracking(deliveryId: string, userId: string) {
    try {
      const delivery = await prisma.courierDelivery.findUnique({
        where: { id: deliveryId },
        include: {
          courier: {
            select: {
              id: true,
              user: { select: { phoneNumber: true, firstName: true, lastName: true } },
            },
          },
          stops: {
            orderBy: { sequence: "asc" },
          },
          rating: true,
        },
      })

      if (!delivery) {
        throw new ApiError(404, "Delivery not found")
      }

      // Check authorization
      if (delivery.userId !== userId && delivery.courierId !== userId) {
        throw new ApiError(403, "Unauthorized to track this delivery")
      }

      return {
        id: delivery.id,
        status: delivery.status,
        currentLocation: delivery.courierId
          ? {
              lat: delivery.pickupLat,
              lng: delivery.pickupLng,
            }
          : undefined,
        estimatedArrival:
          delivery.status === "ACCEPTED"
            ? new Date(Date.now() + 30 * 60000)
            : undefined, // 30 minutes estimate
        courier: delivery.courier
          ? {
              firstName: delivery.courier.user?.firstName,
              lastName: delivery.courier.user?.lastName,
              phone: delivery.courier.user?.phoneNumber,
              rating: delivery.rating?.rating,
            }
          : undefined,
        stops: delivery.stops,
      }
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(
        400,
        `Failed to fetch tracking: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Cancel a delivery
   */
  static async cancelDelivery(
    deliveryId: string,
    userId: string,
    reason: string,
  ): Promise<CourierDelivery> {
    try {
      const delivery = await prisma.courierDelivery.findUnique({
        where: { id: deliveryId },
      })

      if (!delivery) {
        throw new ApiError(404, "Delivery not found")
      }

      if (delivery.userId !== userId) {
        throw new ApiError(403, "Unauthorized to cancel this delivery")
      }

      if (!["PENDING", "ACCEPTED"].includes(delivery.status)) {
        throw new ApiError(400, "Cannot cancel delivery in this status")
      }

      const cancelledDelivery = await prisma.courierDelivery.update({
        where: { id: deliveryId },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancelReason: reason,
        },
      })

      // Notify courier if assigned
      if (delivery.courierId) {
        await NotificationService.sendSingleNotification(
          delivery.userId,
          delivery.courierId,
          {
            title: "Delivery Cancelled",
            body: `The user has cancelled the delivery. Reason: ${reason}`,
            deliveryId: deliveryId,
          },
        )
      }

      return cancelledDelivery
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(
        400,
        `Failed to cancel delivery: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Start delivery (courier begins route)
   */
  static async startDelivery(
    deliveryId: string,
    courierId: string,
  ): Promise<CourierDelivery> {
    try {
      const delivery = await prisma.courierDelivery.findUnique({
        where: { id: deliveryId },
      })

      if (!delivery) {
        throw new ApiError(404, "Delivery not found")
      }

      if (delivery.courierId !== courierId) {
        throw new ApiError(403, "Unauthorized - courier mismatch")
      }

      if (delivery.status !== "ACCEPTED") {
        throw new ApiError(400, "Delivery must be accepted before starting")
      }

      const startedDelivery = await prisma.courierDelivery.update({
        where: { id: deliveryId },
        data: {
          status: "IN_PROGRESS",
          startedAt: new Date(),
        },
      })

      // Send notification to user
      await NotificationService.sendSingleNotification(
        delivery.courierId!,
        delivery.userId,
        {
          title: "Delivery Started",
          body: "Your delivery is on its way!",
          deliveryId: deliveryId,
        },
      )

      return startedDelivery
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw new ApiError(
        400,
        `Failed to start delivery: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Get user's delivery history
   */
  static async getUserDeliveryHistory(
    userId: string,
    page: number = 1,
    limit: number = 10,
  ) {
    try {
      const skip = (page - 1) * limit

      const [deliveries, total] = await Promise.all([
        prisma.courierDelivery.findMany({
          where: { userId },
          include: {
            courier: {
              select: {
                id: true,
                user: {
                  select: { firstName: true, lastName: true, email: true, phoneNumber: true, profileImage: true }
                }
              },
            },
            rating: true,
          },
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
        }),
        prisma.courierDelivery.count({ where: { userId } }),
      ])

      return {
        deliveries,
        total,
        page,
        limit,
      }
    } catch (error) {
      throw new ApiError(
        400,
        `Failed to fetch delivery history: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Get courier's active deliveries
   */
  static async getCourierActiveDeliveries(courierId: string) {
    try {
      const deliveries = await prisma.courierDelivery.findMany({
        where: {
          courierId,
          status: { in: ["ACCEPTED", "IN_PROGRESS"] },
        },
        include: {
          user: { select: { firstName: true, lastName: true, phoneNumber: true } },
          stops: { orderBy: { sequence: "asc" } },
        },
      })

      return deliveries
    } catch (error) {
      throw new ApiError(
        400,
        `Failed to fetch active deliveries: ${(error as Error).message}`,
      )
    }
  }

  // ============ HELPER METHODS ============

  private static getVehicleMultiplier(vehicleType: string): number {
    const multipliers: Record<string, number> = {
      MOTORCYCLE: 1.0,
      CAR: 1.3,
      VAN: 1.5,
    }
    return multipliers[vehicleType] || 1.0
  }

  private static generateDeliveryPin(): string {
    return Math.floor(1000 + Math.random() * 9000).toString()
  }
}
