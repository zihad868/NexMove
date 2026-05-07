import { CarRentStatus, CarStatus, Prisma, UserRole } from "@prisma/client"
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

const getCompanyScope = async (userId: string, role?: string) => {
  const cleanUserId = userId.trim()
  const company = await prisma.company.findUnique({
    where: { userId: cleanUserId },
    select: { id: true },
  })

  if (company) {
    return { companyId: company.id }
  }

  if (role === UserRole.ADMIN || role === UserRole.SUPER_ADMIN) {
    return {}
  }

  throw new ApiError(httpStatus.NOT_FOUND, "Company information not found")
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

const getReviewsFromDB = async (
  userId: string,
  role: string | undefined,
  options: IPaginationOptions,
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options)
  const scope = await getCompanyScope(userId, role)
  const whereConditions: Prisma.CarRentRatingWhereInput = scope.companyId
    ? { companyId: scope.companyId }
    : {}

  const [reviews, total] = await Promise.all([
    prisma.carRentRating.findMany({
      where: whereConditions,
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
    prisma.carRentRating.count({
      where: whereConditions,
    }),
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

const getMyVehiclesFromDB = async (
  userId: string,
  role: string | undefined,
  options: IPaginationOptions,
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options)
  const scope = await getCompanyScope(userId, role)
  const whereConditions: Prisma.VehicleWhereInput = scope.companyId
    ? { companyId: scope.companyId }
    : {}

  const [vehicles, total, rented, maintenance, available] = await Promise.all([
    prisma.vehicle.findMany({
      where: whereConditions,
      skip,
      take: limit,
      orderBy:
        options.sortBy && options.sortOrder
          ? { [options.sortBy]: options.sortOrder }
          : { createdAt: "desc" },
      include: {
        _count: {
          select: {
            carRentals: true,
            ratings: true,
          },
        },
      },
    }),
    prisma.vehicle.count({ where: whereConditions }),
    prisma.vehicle.count({
      where: { ...whereConditions, carStatus: CarStatus.RENTED },
    }),
    prisma.vehicle.count({
      where: { ...whereConditions, carStatus: CarStatus.MAINTENANCE },
    }),
    prisma.vehicle.count({
      where: { ...whereConditions, carStatus: CarStatus.AVAILABLE },
    }),
  ])

  return {
    meta: {
      total,
      page,
      limit,
    },
    stats: {
      totalVehicle: total,
      rentedVehicle: rented,
      maintenanceVehicle: maintenance,
      unmaintenanceVehicle: total - maintenance,
      availableVehicle: available,
    },
    data: vehicles,
  }
}

const updateVehicleStatusIntoDB = async (
  userId: string,
  role: string | undefined,
  vehicleId: string,
  payload: { carStatus?: CarStatus; status?: CarStatus },
) => {
  const cleanVehicleId = vehicleId.trim()
  const carStatus = payload.carStatus || payload.status

  if (!carStatus || !Object.values(CarStatus).includes(carStatus)) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Invalid carStatus. Use AVAILABLE, RENTED, or MAINTENANCE",
    )
  }

  const scope = await getCompanyScope(userId, role)
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: cleanVehicleId },
  })

  if (!vehicle) {
    throw new ApiError(httpStatus.NOT_FOUND, "Vehicle not found")
  }

  if (scope.companyId && vehicle.companyId !== scope.companyId) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not allowed to update this vehicle",
    )
  }

  return prisma.vehicle.update({
    where: { id: cleanVehicleId },
    data: {
      carStatus,
      avalibilityStatus: carStatus === CarStatus.AVAILABLE,
    },
  })
}

const getTopEarningVehiclesFromDB = async (
  userId: string,
  role: string | undefined,
) => {
  const scope = await getCompanyScope(userId, role)
  const whereConditions: Prisma.VehicleWhereInput = scope.companyId
    ? { companyId: scope.companyId }
    : {}

  const vehicles = await prisma.vehicle.findMany({
    where: whereConditions,
    include: {
      carRentals: {
        where: {
          requestStatus: {
            in: [CarRentStatus.ACCEPTED, CarRentStatus.COMPLETED],
          },
        },
        select: {
          id: true,
          totalPrice: true,
          requestStatus: true,
          createdAt: true,
        },
      },
      _count: {
        select: {
          carRentals: true,
          ratings: true,
        },
      },
    },
  })

  return vehicles
    .map((vehicle) => {
      const totalEarning = vehicle.carRentals.reduce(
        (sum, rental) => sum + (rental.totalPrice || 0),
        0,
      )

      return {
        ...vehicle,
        totalEarning: parseFloat(totalEarning.toFixed(2)),
        totalBookings: vehicle.carRentals.length,
      }
    })
    .sort((a, b) => b.totalEarning - a.totalEarning)
    .slice(0, 7)
}

const getBookingsFromDB = async (
  userId: string,
  role: string | undefined,
  options: IPaginationOptions,
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options)
  const scope = await getCompanyScope(userId, role)
  const whereConditions: Prisma.CarRentWhereInput = scope.companyId
    ? {
        vehicle: {
          companyId: scope.companyId,
        },
      }
    : {}

  const [bookings, total] = await Promise.all([
    prisma.carRent.findMany({
      where: whereConditions,
      skip,
      take: limit,
      orderBy:
        options.sortBy && options.sortOrder
          ? { [options.sortBy]: options.sortOrder }
          : { createdAt: "desc" },
      include: {
        vehicle: true,
        user: {
          select: userSelect,
        },
      },
    }),
    prisma.carRent.count({ where: whereConditions }),
  ])

  return {
    meta: {
      total,
      page,
      limit,
    },
    data: bookings,
  }
}

const updateBookingStatusIntoDB = async (
  userId: string,
  role: string | undefined,
  bookingId: string,
  payload: { requestStatus?: CarRentStatus; status?: CarRentStatus },
) => {
  const cleanBookingId = bookingId.trim()
  const requestStatus = payload.requestStatus || payload.status

  if (!requestStatus || !Object.values(CarRentStatus).includes(requestStatus)) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Invalid status. Use PENDING, ACCEPTED, REJECTED, CANCELLED, or COMPLETED",
    )
  }

  const scope = await getCompanyScope(userId, role)
  const booking = await prisma.carRent.findUnique({
    where: { id: cleanBookingId },
    include: {
      vehicle: true,
      user: {
        select: userSelect,
      },
    },
  })

  if (!booking) {
    throw new ApiError(httpStatus.NOT_FOUND, "Car rental booking not found")
  }

  if (!booking.vehicleId || !booking.vehicle) {
    throw new ApiError(httpStatus.NOT_FOUND, "Vehicle not found for booking")
  }

  if (scope.companyId && booking.vehicle.companyId !== scope.companyId) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not allowed to update this booking",
    )
  }

  const nextVehicleStatus =
    requestStatus === CarRentStatus.ACCEPTED
      ? CarStatus.RENTED
      : requestStatus === CarRentStatus.COMPLETED ||
          requestStatus === CarRentStatus.REJECTED ||
          requestStatus === CarRentStatus.CANCELLED
        ? CarStatus.AVAILABLE
        : undefined

  const result = await prisma.$transaction(async (tx) => {
    const updatedBooking = await tx.carRent.update({
      where: { id: cleanBookingId },
      data: {
        requestStatus,
      },
      include: {
        vehicle: true,
        user: {
          select: userSelect,
        },
      },
    })

    if (nextVehicleStatus) {
      await tx.vehicle.update({
        where: { id: booking.vehicleId as string },
        data: {
          carStatus: nextVehicleStatus,
          avalibilityStatus: nextVehicleStatus === CarStatus.AVAILABLE,
        },
      })
    }

    return updatedBooking
  })

  if (booking.userId) {
    try {
      await NotificationService.sendSingleNotification(userId, booking.userId, {
        title: "Car rental booking updated",
        body: `Your car rental booking status is ${requestStatus}`,
      })
    } catch (error) {
      console.error("Failed to send booking status notification:", error)
    }
  }

  return result
}

const replayReviewIntoDB = async (
  reviewId: string,
  adminId: string,
  role: string | undefined,
  payload: { replay?: string },
) => {
  const cleanReviewId = reviewId.trim()
  const replay = payload.replay?.trim()

  if (!replay) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Replay message is required")
  }

  const review = await prisma.carRentRating.findUnique({
    where: { id: cleanReviewId },
    select: {
      id: true,
      userId: true,
      companyId: true,
    },
  })

  if (!review) {
    throw new ApiError(httpStatus.NOT_FOUND, "Review not found")
  }

  const scope = await getCompanyScope(adminId, role)

  if (scope.companyId && review.companyId !== scope.companyId) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not allowed to replay this review",
    )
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
  getMyVehiclesFromDB,
  updateVehicleStatusIntoDB,
  getTopEarningVehiclesFromDB,
  getBookingsFromDB,
  updateBookingStatusIntoDB,
  replayReviewIntoDB,
}
