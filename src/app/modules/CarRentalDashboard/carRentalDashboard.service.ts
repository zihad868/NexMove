import { Prisma } from "@prisma/client"
import httpStatus from "http-status"
import ApiError from "../../../errors/ApiErrors"
import { paginationHelper } from "../../../helpers/paginationHelper"
import { IPaginationOptions } from "../../../interfaces/paginations"
import prisma from "../../../shared/prisma"
import { NotificationService } from "../Notification/notification.service"

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phoneNumber: true,
  profileImage: true,
}

const getOrderBy = (options: IPaginationOptions) => {
  const allowedSortFields = ["createdAt", "updatedAt", "rating"]
  const sortBy =
    options.sortBy && allowedSortFields.includes(options.sortBy)
      ? options.sortBy
      : "createdAt"
  const sortOrder: Prisma.SortOrder =
    options.sortOrder === "asc" ? "asc" : "desc"

  return { [sortBy]: sortOrder }
}

const getReviewsFromDB = async (options: IPaginationOptions) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options)

  const [reviews, total] = await Promise.all([
    prisma.carRentRating.findMany({
      skip,
      take: limit,
      orderBy: getOrderBy(options),
      include: {
        user: {
          select: userSelect,
        },
        vehicle: {
          select: {
            id: true,
            carBrand: true,
            carModel: true,
            vehicleType: true,
            thumbnail: true,
          },
        },
        company: {
          select: {
            id: true,
            companyName: true,
            companyEmail: true,
            companyPhone: true,
          },
        },
        carRent: {
          select: {
            id: true,
            requestStatus: true,
            pickupDate: true,
            returnDate: true,
            totalPrice: true,
          },
        },
        carRentalDashboard: {
          include: {
            admin: {
              select: userSelect,
            },
          },
        },
      },
    }),
    prisma.carRentRating.count(),
  ])

  return {
    meta: {
      total,
      page,
      limit,
    },
    data: reviews,
  }
}

const replayReviewIntoDB = async (
  reviewId: string,
  adminId: string,
  payload: { replay?: string },
) => {
  const replay = payload.replay?.trim()

  if (!replay) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Replay message is required")
  }

  const review = await prisma.carRentRating.findUnique({
    where: { id: reviewId },
    select: {
      id: true,
      userId: true,
    },
  })

  if (!review) {
    throw new ApiError(httpStatus.NOT_FOUND, "Review not found")
  }

  const carRentalDashboard = await prisma.carRentalDashboard.upsert({
    where: {
      carRentRatingId: review.id,
    },
    update: {
      replay,
      userId: review.userId,
      adminId,
    },
    create: {
      carRentRatingId: review.id,
      userId: review.userId,
      adminId,
      replay,
    },
    include: {
      user: {
        select: userSelect,
      },
      admin: {
        select: userSelect,
      },
      carRentRating: true,
    },
  })

  try {
    await NotificationService.sendSingleNotification(adminId, review.userId, {
      title: "Admin replied to your review",
      body: replay,
    })
  } catch (error) {
    console.error("Failed to send review replay notification:", error)
  }

  return carRentalDashboard
}

export const CarRentalDashboardService = {
  getReviewsFromDB,
  replayReviewIntoDB,
}
