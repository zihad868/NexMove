import { ActiveStatus, CarHandoverStatus, CarRentStatus, CarStatus, CompleteRentalStatus, InspectionStatus, Prisma, User, UserRole, VehicleReturned } from "@prisma/client"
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
            bookingStatus: true,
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
          bookingStatus: {
            in: [CarRentStatus.ACCEPTED, CarRentStatus.COMPLETED],
          },
        },
        select: {
          id: true,
          totalPrice: true,
          bookingStatus: true,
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
  filters: {
    bookingStatus?: CarRentStatus;
    vehicleHandoverStatus?: CarHandoverStatus;
    activeRentalStatus?: ActiveStatus;
    vehicleReturned?: VehicleReturned;
    inspectionStatus?: InspectionStatus;
    conpleteRentalStatus?: CompleteRentalStatus;
  },
  options: IPaginationOptions,
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options)
  const scope = await getCompanyScope(userId, role)

  const andConditions: Prisma.CarRentWhereInput[] = []

  if (scope.companyId) {
    andConditions.push({
      vehicle: {
        companyId: scope.companyId,
      },
    })
  }

  if (Object.keys(filters).length > 0) {
    andConditions.push({
      AND: Object.keys(filters).map((key) => ({
        [key]: {
          equals: (filters as any)[key],
        },
      })),
    })
  }

  const whereConditions: Prisma.CarRentWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {}

  const [
    bookings,
    total,
    activeRentalCount,
    pendingRentalCount,
    cancelBookingCount,
    totalEarning,
  ] = await Promise.all([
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
    prisma.carRent.count({
      where: {
        ...whereConditions,
        activeRentalStatus: ActiveStatus.COMPLETED,
      },
    }),
    prisma.carRent.count({
      where: {
        ...whereConditions,
        bookingStatus: CarRentStatus.PENDING,
      },
    }),
    prisma.carRent.count({
      where: {
        ...whereConditions,
        bookingStatus: CarRentStatus.CANCELLED,
      },
    }),
    prisma.carRent.aggregate({
      where: {
        ...whereConditions,
        bookingStatus: {
          in: [CarRentStatus.ACCEPTED, CarRentStatus.COMPLETED],
        },
      },
      _sum: {
        totalPrice: true,
      },
    }),
  ])

  return {
    meta: {
      total,
      page,
      limit,
    },
    activeRantal: activeRentalCount,
    pendinRantal: pendingRentalCount,
    toalEarningRental: totalEarning._sum.totalPrice || 0,
    cancelBoking: cancelBookingCount,
    data: bookings,
  }
}

const updateBookingStatusIntoDB = async (
  userId: string,
  role: string | undefined,
  bookingId: string,
  payload: {
    bookingStatus?: CarRentStatus;
    vehicleHandoverStatus?: CarHandoverStatus;
    activeRentalStatus?: ActiveStatus;
    vehicleReturned?: VehicleReturned;
    inspectionStatus?: InspectionStatus;
    conpleteRentalStatus?: CompleteRentalStatus;
  },
) => {
  const cleanBookingId = bookingId.trim();

  // Validate fields if provided
  if (payload.bookingStatus && !Object.values(CarRentStatus).includes(payload.bookingStatus)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid bookingStatus");
  }
  if (payload.vehicleHandoverStatus && !Object.values(CarHandoverStatus).includes(payload.vehicleHandoverStatus)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid vehicleHandoverStatus");
  }
  if (payload.activeRentalStatus && !Object.values(ActiveStatus).includes(payload.activeRentalStatus)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid activeRentalStatus");
  }
  if (payload.vehicleReturned && !Object.values(VehicleReturned).includes(payload.vehicleReturned)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid vehicleReturned");
  }
  if (payload.inspectionStatus && !Object.values(InspectionStatus).includes(payload.inspectionStatus)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid inspectionStatus");
  }
  if (payload.conpleteRentalStatus && !Object.values(CompleteRentalStatus).includes(payload.conpleteRentalStatus)) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid conpleteRentalStatus");
  }

  const scope = await getCompanyScope(userId, role);
  const booking = await prisma.carRent.findUnique({
    where: { id: cleanBookingId },
    include: {
      vehicle: true,
      user: {
        select: userSelect,
      },
    },
  });

  if (!booking) {
    throw new ApiError(httpStatus.NOT_FOUND, "Car rental booking not found");
  }

  if (!booking.vehicleId || !booking.vehicle) {
    throw new ApiError(httpStatus.NOT_FOUND, "Vehicle not found for booking");
  }

  if (scope.companyId && booking.vehicle.companyId !== scope.companyId) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not allowed to update this booking",
    );
  }

  // Determine next vehicle status
  let nextVehicleStatus: CarStatus | undefined;
  if (payload.bookingStatus === CarRentStatus.ACCEPTED) {
    nextVehicleStatus = CarStatus.RENTED;
  } else if (
    payload.bookingStatus === CarRentStatus.COMPLETED ||
    payload.bookingStatus === CarRentStatus.REJECTED ||
    payload.bookingStatus === CarRentStatus.CANCELLED ||
    payload.conpleteRentalStatus === CompleteRentalStatus.COMPLETED
  ) {
    nextVehicleStatus = CarStatus.AVAILABLE;
  }

  const result = await prisma.$transaction(async (tx) => {
    const updatedBooking = await tx.carRent.update({
      where: { id: cleanBookingId },
      data: payload,
      include: {
        vehicle: true,
        user: {
          select: userSelect,
        },
      },
    });

    if (nextVehicleStatus) {
      await tx.vehicle.update({
        where: { id: booking.vehicleId as string },
        data: {
          carStatus: nextVehicleStatus,
          avalibilityStatus: nextVehicleStatus === CarStatus.AVAILABLE,
        },
      });
    }

    return updatedBooking;
  });

  if (booking.userId) {
    try {
      const statusUpdates = Object.entries(payload)
        .filter(([_, value]) => value !== undefined)
        .map(([key, value]) => `${key} updated to ${value}`)
        .join(", ");

      await NotificationService.sendSingleNotification(userId, booking.userId, {
        title: "Car rental status updated",
        body: `Your car rental: ${statusUpdates}`,
      });
    } catch (error) {
      console.error("Failed to send status notification:", error);
    }
  }

  return result;
};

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

// -------------------

const getAllCustomersFromDB = async (
  filters: { searchTerm?: string; status?: string; role?: string },
  options: IPaginationOptions,
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options);
  const { searchTerm, ...filterData } = filters;

  const andConditions: Prisma.UserWhereInput[] = [];

  // Strictly filter for customers (role = USER)
  andConditions.push({
    role: UserRole.USER,
  });

  if (searchTerm) {
    andConditions.push({
      OR: [
        { firstName: { contains: searchTerm, mode: "insensitive" } },
        { middleName: { contains: searchTerm, mode: "insensitive" } },
        { lastName: { contains: searchTerm, mode: "insensitive" } },
        { email: { contains: searchTerm, mode: "insensitive" } },
        { phoneNumber: { contains: searchTerm, mode: "insensitive" } },
      ],
    });
  }

  if (Object.keys(filterData).length > 0) {
    andConditions.push({
      AND: Object.keys(filterData).map((key) => ({
        [key]: {
          equals: (filterData as any)[key],
        },
      })),
    });
  }

  const whereConditions: Prisma.UserWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const result = await prisma.user.findMany({
    where: whereConditions,
    skip,
    take: limit,
    orderBy:
      options.sortBy && options.sortOrder
        ? { [options.sortBy]: options.sortOrder }
        : { createdAt: "desc" },
    include: {
      _count: {
        select: { carRentals: true },
      },
    },
  });

  const total = await prisma.user.count({
    where: whereConditions,
  });

  // Adding fullName and processing data
  const customers = result.map((user) => {
    const fullName = [user.firstName, user.middleName, user.lastName]
      .filter(Boolean)
      .join(" ");
    return {
      ...user,
      fullName,
    };
  });

  return {
    meta: {
      total,
      page,
      limit,
    },
    data: customers,
  };
};

const getEarningsSummaryFromDB = async () => {
  const totalEarnings = await prisma.carRent.aggregate({
    _sum: {
      totalPrice: true,
    },
  });

  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const monthlyEarnings = await prisma.carRent.aggregate({
    where: {
      createdAt: {
        gte: firstDayOfMonth,
      },
    },
    _sum: {
      totalPrice: true,
    },
  });

  const totalTransactions = await prisma.carRent.count();

  return {
    totalEarnings: totalEarnings._sum.totalPrice || 0,
    monthlyEarnings: monthlyEarnings._sum.totalPrice || 0,
    totalTransactions,
  };
};

const getEarningsTrendFromDB = async () => {
  const now = new Date();
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const earnings = await prisma.carRent.findMany({
    where: {
      createdAt: {
        gte: twelveMonthsAgo,
      },
    },
    select: {
      totalPrice: true,
      createdAt: true,
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const trendMap: Record<string, number> = {};
  const months: string[] = [];

  // Initialize last 12 months in correct order (ASC)
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthName = monthNames[d.getMonth()];
    const key = `${monthName}`;
    trendMap[key] = 0;
    months.push(key);
  }

  earnings.forEach((item) => {
    const monthName = monthNames[item.createdAt.getMonth()];
    if (trendMap[monthName] !== undefined) {
      trendMap[monthName] += item.totalPrice || 0;
    }
  });

  const result = months.map((month) => ({
    month,
    total: trendMap[month],
  }));

  return result;
};

const getRevenueBreakdownFromDB = async () => {
  // Use any to bypass potential TS errors if prisma generate hasn't finished
  const result = await (prisma.carRent as any).aggregate({
    _sum: {
      basePrice: true,
      lateFee: true,
      damageFee: true,
    },
  });

  return {
    rental: result._sum.basePrice || 0,
    lateFee: result._sum.lateFee || 0,
    damageFee: result._sum.damageFee || 0,
  };
};

const getTransactionsFromDB = async (
  filters: { searchTerm?: string },
  options: IPaginationOptions,
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options);
  const { searchTerm } = filters;

  const andConditions: Prisma.CarRentWhereInput[] = [];

  if (searchTerm) {
    andConditions.push({
      OR: [
        {
          user: {
            firstName: { contains: searchTerm, mode: "insensitive" },
          },
        },
        {
          user: {
            lastName: { contains: searchTerm, mode: "insensitive" },
          },
        },
        {
          user: {
            email: { contains: searchTerm, mode: "insensitive" },
          },
        },
      ],
    });
  }

  const whereConditions: Prisma.CarRentWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const result = await prisma.carRent.findMany({
    where: whereConditions,
    skip,
    take: limit,
    orderBy:
      options.sortBy && options.sortOrder
        ? { [options.sortBy]: options.sortOrder }
        : { createdAt: "desc" },
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
        },
      },
      vehicle: {
        select: {
          carBrand: true,
          carModel: true,
        },
      },
    },
  });

  const total = await prisma.carRent.count({
    where: whereConditions,
  });

  const transactions = result.map((item) => {
    const userName = item.user
      ? [item.user.firstName, item.user.lastName].filter(Boolean).join(" ")
      : "Unknown User";

    const userEmail = item.user?.email || "N/A";

    return {
      bookingId: item.id,
      "user name": userName,
      vehicle: item.vehicle
        ? `${item.vehicle.carBrand} ${item.vehicle.carModel}`
        : "N/A",
      rentalFee: item.basePrice || 0,
      lateFee: (item as any).lateFee || 0,
      damageFee: (item as any).damageFee || 0,
      total: item.totalPrice || 0,
      createdAt: item.createdAt,
    };
  });

  return {
    meta: {
      total,
      page,
      limit,
    },
    data: transactions,
  };
};

export const CarRentalDashboardService = {
  getReviewsFromDB,
  getMyVehiclesFromDB,
  updateVehicleStatusIntoDB,
  getTopEarningVehiclesFromDB,
  getBookingsFromDB,
  updateBookingStatusIntoDB,
  replayReviewIntoDB,
  getAllCustomersFromDB,
  getEarningsSummaryFromDB,
  getEarningsTrendFromDB,
  getRevenueBreakdownFromDB,
  getTransactionsFromDB,
}
