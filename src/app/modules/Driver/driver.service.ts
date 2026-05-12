import { DeliveryStatus, DriverRegistrationRole, FreightStatus, HiringStatus, Prisma, RideStatus, User, UserRole } from "@prisma/client"
import prisma from "../../../shared/prisma"
import ApiError from "../../../errors/ApiErrors"
import redis from "../../../redis"
import { AuthServices } from "../Auth/auth.service"
import { userService } from "../User/user.services"
import httpStatus from "http-status"


// Helper function to calculate distance using Haversine formula
const calculateDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number => {
  const R = 6371 // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}


const createDriver = async (payload: {
  UserData: User
  DriverData: {
    licenseNumber: string
    vehicleDetails: string
  }
}) => {
  const { UserData, DriverData } = payload
  UserData.role = UserRole.USER

  const driver = await prisma.$transaction(async (tx) => {
    const existingUser = await tx.user.findUnique({
      where: { email: UserData.email },
    })

    if (existingUser) {
      throw new ApiError(400, "User already exists!")
    }

    const user = await userService.createUserIntoDb(
      UserData,
      UserRole.USER,
      tx,
      true,
    )

    const driverData = {
      userId: user.id,
      ...DriverData,
    }

    return await tx.driver.create({ data: driverData })
  })

  // Send OTP after transaction completes successfully
  await AuthServices.sendOtp(UserData.email)

  return driver
}

/**
 * Get a single driver's public profile with stats and ratings
 */
const getDriverById = async (id: string) => {
  const driver = await prisma.driver.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          phoneNumber: true,
          profileImage: true,
          createdAt: true,
        },
      },
      registration: {
        include: {
          personalInfo: true,
          vehicleInformation: true,
        },
      },
      rideRatings: {
        select: { rating: true, comment: true, tags: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      hiringRatings: {
        select: { rating: true, feedback: true, tags: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      _count: {
        select: { rides: true, rideRatings: true, hiringRatings: true },
      },
    },
  })

  if (!driver) {
    throw new ApiError(404, "Driver not found")
  }

  // Compute average rating from all sources
  const allRatings = [
    ...driver.rideRatings.map((r) => r.rating),
    ...driver.hiringRatings.map((r) => r.rating),
  ]

  const averageRating =
    allRatings.length > 0
      ? parseFloat(
        (allRatings.reduce((a, b) => a + b, 0) / allRatings.length).toFixed(
          1,
        ),
      )
      : null

  return {
    id: driver.id,
    userId: driver.userId,
    firstName: driver.user?.firstName,
    lastName: driver.user?.lastName,
    email: driver.user?.email,
    phoneNumber: driver.user?.phoneNumber,
    profileImage: driver.user?.profileImage,
    licenseNumber: driver.licenseNumber,
    vehicleDetails: driver.vehicleDetails,
    isAvailable: driver.isAvailable,
    isVerified: driver.isVerified,
    memberSince: driver.user?.createdAt,
    registration: driver.registration
      ? {
        status: driver.registration.status,
        role: driver.registration.registrationRole,
        vehicle: driver.registration.vehicleInformation,
      }
      : null,
    stats: {
      totalRides: driver._count.rides,
      totalRatings: driver._count.rideRatings + driver._count.hiringRatings,
      averageRating,
    },
    recentReviews: [
      ...driver.rideRatings.map((r) => ({
        type: "ride",
        rating: r.rating,
        comment: r.comment,
        tags: r.tags,
        createdAt: r.createdAt,
      })),
      ...driver.hiringRatings.map((r) => ({
        type: "hiring",
        rating: r.rating,
        comment: r.feedback,
        tags: r.tags,
        createdAt: r.createdAt,
      })),
    ].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    ),
  }
}

const getAllDrivers = async () => {
  return await prisma.driver.findMany({})
}

export const updateDriverLocation = async (data: {
  driverId: string
  location: { lat: number; lng: number }
}) => {
  const { driverId, location } = data
  const { lat, lng } = location

  console.log("INPUT DATA:", data)

  if (!driverId || lat === undefined || lng === undefined) {
    throw new Error("Invalid driver location data")
  }

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new Error("Invalid latitude or longitude values")
  }

  const memberName = `driver:${driverId}`
  console.log("DRIVER KEY:", memberName)

  try {
    const existingStatus = await redis.hget(memberName, "status")

    await redis.geoadd("drivers:live", lng, lat, memberName)
    await redis.del(memberName)

    await redis.hset(memberName, {
      lat: String(lat),
      lng: String(lng),
      lastUpdated: new Date().toISOString(),
      isOnline: "true",
    })

    if (existingStatus && existingStatus !== "OFFLINE") {
      await redis.hset(memberName, "status", existingStatus)
    } else {
      await redis.hset(memberName, "status", "ONLINE_AVAILABLE")
    }

    console.log(`Driver ${driverId} location updated successfully`)
  } catch (err) {
    console.error("Error updating driver location:", err)
    throw err
  }
}

const findNearbyDrivers = async (params: {
  latitude: number
  longitude: number
  radiusMeters?: number
  limit?: number
}): Promise<{
  count: number
  drivers: Array<{
    driverId: string
    distanceKm: string
    latitude: number
    longitude: number
    name?: string
    vehicleDetails?: string
    licenseNumber?: string
  }>
}> => {
  const { latitude, longitude, radiusMeters = 7000, limit = 10 } = params

  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new ApiError(400, "Invalid latitude or longitude")
  }

  if (radiusMeters < 100 || radiusMeters > 50000) {
    throw new ApiError(400, "Radius must be between 100m and 50km")
  }

  try {
    const nearby = await redis.georadius(
      "drivers:live",
      longitude,
      latitude,
      radiusMeters,
      "m",
      "WITHCOORD",
      "WITHDIST",
      "ASC",
      "COUNT",
      Math.min(limit, 20),
    )

    if (nearby.length === 0) {
      return { count: 0, drivers: [] }
    }

    const driversList = await Promise.all(
      nearby.map(async (item: any) => {
        const driverId = item[0].split(":")[1]

        const driver = await prisma.driver.findFirst({
          where: { id: driverId },
          include: { user: { select: { firstName: true, lastName: true } } },
        })

        if (!driver) return null

        return {
          driverId: String(driverId),
          distanceKm: item[1]
            ? (parseFloat(item[1]) / 1000).toFixed(1)
            : "unknown",
          latitude: item[2] ? parseFloat(item[2][1]) : 0,
          longitude: item[2] ? parseFloat(item[2][0]) : 0,
          firstName: driver.user?.firstName || "Unknown",
          lastName: driver.user?.lastName || "Unknown",
          vehicleDetails: driver.vehicleDetails ?? undefined,
          licenseNumber: driver.licenseNumber ?? undefined,
        }
      }),
    )

    const validDrivers = driversList.filter(
      (d): d is NonNullable<typeof d> => d !== null,
    )

    return { count: validDrivers.length, drivers: validDrivers }
  } catch (error) {
    console.error("Error finding nearby drivers:", error)
    throw new ApiError(500, "Failed to find nearby drivers")
  }
}

/**
 * Get driver's performance stats
 * @param userId - Driver's user ID
 * @param period - 'daily' for last 7 days, 'monthly' for current month
 */
const getDriverPerformance = async (
  userId: string,
  period: "daily" | "monthly" = "daily",
) => {
  // Get driver by userId
  const driver = await prisma.driver.findUnique({
    where: { userId },
    select: { id: true },
  })

  if (!driver) {
    throw new ApiError(404, "Driver not found")
  }

  const now = new Date()
  let startDate: Date
  let endDate: Date = now

  if (period === "daily") {
    // Last 7 days
    startDate = new Date(now)
    startDate.setDate(startDate.getDate() - 6)
    startDate.setHours(0, 0, 0, 0)
  } else {
    // Current month
    startDate = new Date(now.getFullYear(), now.getMonth(), 1)
    endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
  }

  // Fetch all completed rides in the period
  const rides = await prisma.ride.findMany({
    where: {
      driverId: driver.id,
      status: "COMPLETED",
      completedAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      rating: {
        select: { rating: true },
      },
    },
    orderBy: { completedAt: "asc" },
  })

  // Fetch all completed courier deliveries
  const courierDeliveries = await prisma.courierDelivery.findMany({
    where: {
      courierId: driver.id,
      status: "COMPLETED",
      completedAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      rating: true,
    },
    orderBy: { completedAt: "asc" },
  })

  // Fetch all completed freight deliveries
  const freightDeliveries = await prisma.freightDelivery.findMany({
    where: {
      driverId: driver.id,
      status: "COMPLETED",
      completedAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      rating: {
        select: { rating: true },
      },
    },
    orderBy: { completedAt: "asc" },
  })

  // Fetch all completed hirings
  const hirings = await prisma.driverHiring.findMany({
    where: {
      hiredDriverId: driver.id,
      requestStatus: "COMPLETED",
      completedAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      rating: {
        select: { rating: true },
      },
    },
    orderBy: { completedAt: "asc" },
  })


  // Calculate day-wise breakdown
  const dayWiseData: Record<
    string,
    {
      deliveries: number
      distance: number
      totalRating: number
      ratingCount: number
      totalTime: number
      timeCount: number
    }
  > = {}

  // Initialize days
  if (period === "daily") {
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ]
    for (let i = 0; i < 7; i++) {
      const date = new Date(startDate)
      date.setDate(date.getDate() + i)
      const dayName = days[date.getDay()]
      dayWiseData[dayName] = {
        deliveries: 0,
        distance: 0,
        totalRating: 0,
        ratingCount: 0,
        totalTime: 0,
        timeCount: 0,
      }
    }
  }

  const getDayKey = (date: Date) => {
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ]
    return days[date.getDay()]
  }

  // Process rides
  rides.forEach((ride) => {
    const distance = calculateDistance(
      ride.pickupLat,
      ride.pickupLng,
      ride.destinationLat,
      ride.destinationLng,
    )

    const duration =
      ride.startedAt && ride.completedAt
        ? (new Date(ride.completedAt).getTime() -
          new Date(ride.startedAt).getTime()) /
        (1000 * 60)
        : 0 // minutes

    const rating = ride.rating?.rating || 0

    if (period === "daily" && ride.completedAt) {
      const dayKey = getDayKey(new Date(ride.completedAt))
      if (dayWiseData[dayKey]) {
        dayWiseData[dayKey].deliveries++
        dayWiseData[dayKey].distance += distance
        if (rating > 0) {
          dayWiseData[dayKey].totalRating += rating
          dayWiseData[dayKey].ratingCount++
        }
        if (duration > 0) {
          dayWiseData[dayKey].totalTime += duration
          dayWiseData[dayKey].timeCount++
        }
      }
    }
  })

  // Process courier deliveries
  courierDeliveries.forEach((delivery) => {
    const distance = calculateDistance(
      delivery.pickupLat,
      delivery.pickupLng,
      delivery.destinationLat,
      delivery.destinationLng,
    )

    const duration =
      delivery.startedAt && delivery.completedAt
        ? (new Date(delivery.completedAt).getTime() -
          new Date(delivery.startedAt).getTime()) /
        (1000 * 60)
        : 0

    const rating = delivery.rating?.rating || 0

    if (period === "daily" && delivery.completedAt) {
      const dayKey = getDayKey(new Date(delivery.completedAt))
      if (dayWiseData[dayKey]) {
        dayWiseData[dayKey].deliveries++
        dayWiseData[dayKey].distance += distance
        if (rating > 0) {
          dayWiseData[dayKey].totalRating += rating
          dayWiseData[dayKey].ratingCount++
        }
        if (duration > 0) {
          dayWiseData[dayKey].totalTime += duration
          dayWiseData[dayKey].timeCount++
        }
      }
    }
  })

  // Process freight deliveries
  freightDeliveries.forEach((delivery) => {
    const distance = calculateDistance(
      delivery.pickupLat,
      delivery.pickupLng,
      delivery.destinationLat,
      delivery.destinationLng,
    )

    const duration =
      delivery.startedAt && delivery.completedAt
        ? (new Date(delivery.completedAt).getTime() -
          new Date(delivery.startedAt).getTime()) /
        (1000 * 60)
        : 0

    const rating = delivery.rating?.rating || 0

    if (period === "daily" && delivery.completedAt) {
      const dayKey = getDayKey(new Date(delivery.completedAt))
      if (dayWiseData[dayKey]) {
        dayWiseData[dayKey].deliveries++
        dayWiseData[dayKey].distance += distance
        if (rating > 0) {
          dayWiseData[dayKey].totalRating += rating
          dayWiseData[dayKey].ratingCount++
        }
        if (duration > 0) {
          dayWiseData[dayKey].totalTime += duration
          dayWiseData[dayKey].timeCount++
        }
      }
    }
  })

  // Process hirings
  hirings.forEach((hiring) => {
    const distance = 0 // Hiring doesn't have pickup/dropoff, could be multiple trips
    const duration =
      hiring.startedAt && hiring.completedAt
        ? (new Date(hiring.completedAt).getTime() -
          new Date(hiring.startedAt).getTime()) /
        (1000 * 60)
        : 0

    const rating = hiring.rating?.rating || 0

    if (period === "daily" && hiring.completedAt) {
      const dayKey = getDayKey(new Date(hiring.completedAt))
      if (dayWiseData[dayKey]) {
        dayWiseData[dayKey].deliveries++
        if (rating > 0) {
          dayWiseData[dayKey].totalRating += rating
          dayWiseData[dayKey].ratingCount++
        }
        if (duration > 0) {
          dayWiseData[dayKey].totalTime += duration
          dayWiseData[dayKey].timeCount++
        }
      }
    }
  })

  // Calculate aggregated stats
  const totalDeliveries =
    rides.length +
    courierDeliveries.length +
    freightDeliveries.length +
    hirings.length

  const totalDistance =
    rides.reduce(
      (sum, r) =>
        sum +
        calculateDistance(
          r.pickupLat,
          r.pickupLng,
          r.destinationLat,
          r.destinationLng,
        ),
      0,
    ) +
    courierDeliveries.reduce(
      (sum, d) =>
        sum +
        calculateDistance(
          d.pickupLat,
          d.pickupLng,
          d.destinationLat,
          d.destinationLng,
        ),
      0,
    ) +
    freightDeliveries.reduce(
      (sum, f) =>
        sum +
        calculateDistance(
          f.pickupLat,
          f.pickupLng,
          f.destinationLat,
          f.destinationLng,
        ),
      0,
    )

  const allRatings = [
    ...rides.map((r) => r.rating?.rating).filter((r): r is number => r !== undefined),
    ...courierDeliveries.map((d) => d.rating?.rating).filter((r): r is number => r !== undefined),
    ...freightDeliveries.map((f) => f.rating?.rating).filter((f): f is number => f !== undefined),
    ...hirings.map((h) => h.rating?.rating).filter((r): r is number => r !== undefined),
  ]

  const averageRating =
    allRatings.length > 0
      ? parseFloat(
        (allRatings.reduce((a, b) => a + b, 0) / allRatings.length).toFixed(
          1,
        ),
      )
      : 0

  const allTimes = [
    ...rides
      .filter((r) => r.startedAt && r.completedAt)
      .map(
        (r) =>
          (new Date(r.completedAt!).getTime() -
            new Date(r.startedAt!).getTime()) /
          (1000 * 60),
      ),
    ...courierDeliveries
      .filter((d) => d.startedAt && d.completedAt)
      .map(
        (d) =>
          (new Date(d.completedAt!).getTime() -
            new Date(d.startedAt!).getTime()) /
          (1000 * 60),
      ),
    ...freightDeliveries
      .filter((f) => f.startedAt && f.completedAt)
      .map(
        (f) =>
          (new Date(f.completedAt!).getTime() -
            new Date(f.startedAt!).getTime()) /
          (1000 * 60),
      ),
    ...hirings
      .filter((h) => h.startedAt && h.completedAt)
      .map(
        (h) =>
          (new Date(h.completedAt!).getTime() -
            new Date(h.startedAt!).getTime()) /
          (1000 * 60),
      ),
  ]

  const averageDeliveryTime =
    allTimes.length > 0
      ? parseFloat(
        (allTimes.reduce((a, b) => a + b, 0) / allTimes.length).toFixed(1),
      )
      : 0

  // Format day-wise data for response
  const days =
    period === "daily"
      ? Object.entries(dayWiseData).map(([day, data]) => ({
        day,
        deliveries: data.deliveries,
        distance: parseFloat(data.distance.toFixed(2)),
        averageRating:
          data.ratingCount > 0
            ? parseFloat((data.totalRating / data.ratingCount).toFixed(1))
            : 0,
        averageTime:
          data.timeCount > 0
            ? parseFloat((data.totalTime / data.timeCount).toFixed(1))
            : 0,
      }))
      : []

  return {
    period,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    days: period === "daily" ? days : undefined,
    summary: {
      totalDeliveries,
      totalDistanceCovered: parseFloat(totalDistance.toFixed(2)),
      averageCustomerRating: averageRating,
      averageDeliveryTime: averageDeliveryTime,
    },
  }
}

/**
 * Get driver's earnings
 * @param userId - Driver's user ID
 * @param period - 'daily' for last 7 days, 'weekly' for last 4 weeks, 'monthly' for last 12 months
 */
const getDriverEarnings = async (
  userId: string,
  period: "daily" | "weekly" | "monthly" = "daily",
) => {
  // Get driver by userId
  const driver = await prisma.driver.findUnique({
    where: { userId },
    select: { id: true },
  })

  if (!driver) {
    throw new ApiError(404, "Driver not found")
  }

  const now = new Date()
  let startDate: Date
  let endDate: Date = now

  if (period === "daily") {
    // Last 7 days
    startDate = new Date(now)
    startDate.setDate(startDate.getDate() - 6)
    startDate.setHours(0, 0, 0, 0)
  } else if (period === "weekly") {
    // Last 4 weeks
    startDate = new Date(now)
    startDate.setDate(startDate.getDate() - 27) // 4 weeks = 28 days
    startDate.setHours(0, 0, 0, 0)
  } else {
    // Last 12 months
    startDate = new Date(now)
    startDate.setMonth(startDate.getMonth() - 11)
    startDate.setDate(1)
    startDate.setHours(0, 0, 0, 0)
  }

  // Fetch all completed rides with earnings
  const rides = await prisma.ride.findMany({
    where: {
      driverId: driver.id,
      status: "COMPLETED",
      completedAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      finalPrice: true,
      completedAt: true,
    },
    orderBy: { completedAt: "asc" },
  })

  // Fetch courier deliveries
  const courierDeliveries = await prisma.courierDelivery.findMany({
    where: {
      courierId: driver.id,
      status: "COMPLETED",
      completedAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      finalPrice: true,
      completedAt: true,
    },
    orderBy: { completedAt: "asc" },
  })

  // Fetch freight deliveries
  const freightDeliveries = await prisma.freightDelivery.findMany({
    where: {
      driverId: driver.id,
      status: "COMPLETED",
      completedAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      finalPrice: true,
      completedAt: true,
    },
    orderBy: { completedAt: "asc" },
  })

  // Fetch hiring services
  const hirings = await prisma.driverHiring.findMany({
    where: {
      hiredDriverId: driver.id,
      requestStatus: "COMPLETED",
      completedAt: {
        gte: startDate,
        lte: endDate,
      },
    },
    select: {
      finalPrice: true,
      completedAt: true,
    },
    orderBy: { completedAt: "asc" },
  })

  // Calculate day-wise breakdown (for daily period)
  const dayWiseData: Record<string, number> = {}

  if (period === "daily") {
    const days = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ]
    for (let i = 0; i < 7; i++) {
      const date = new Date(startDate)
      date.setDate(date.getDate() + i)
      const dayName = days[date.getDay()]
      dayWiseData[dayName] = 0
    }

    const getDayKey = (date: Date) => {
      const days = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ]
      return days[date.getDay()]
    }

    // Process rides
    rides.forEach((ride) => {
      if (ride.completedAt && ride.finalPrice) {
        const dayKey = getDayKey(new Date(ride.completedAt))
        if (dayWiseData[dayKey] !== undefined) {
          dayWiseData[dayKey] += ride.finalPrice
        }
      }
    })

    // Process courier
    courierDeliveries.forEach((delivery) => {
      if (delivery.completedAt && delivery.finalPrice) {
        const dayKey = getDayKey(new Date(delivery.completedAt))
        if (dayWiseData[dayKey] !== undefined) {
          dayWiseData[dayKey] += delivery.finalPrice
        }
      }
    })

    // Process freight
    freightDeliveries.forEach((delivery) => {
      if (delivery.completedAt && delivery.finalPrice) {
        const dayKey = getDayKey(new Date(delivery.completedAt))
        if (dayWiseData[dayKey] !== undefined) {
          dayWiseData[dayKey] += delivery.finalPrice
        }
      }
    })

    // Process hirings
    hirings.forEach((hiring) => {
      if (hiring.completedAt && hiring.finalPrice) {
        const dayKey = getDayKey(new Date(hiring.completedAt))
        if (dayWiseData[dayKey] !== undefined) {
          dayWiseData[dayKey] += hiring.finalPrice
        }
      }
    })
  }

  // Calculate total earnings
  const totalEarnings =
    rides.reduce((sum, r) => sum + (r.finalPrice || 0), 0) +
    courierDeliveries.reduce((sum, d) => sum + (d.finalPrice || 0), 0) +
    freightDeliveries.reduce((sum, f) => sum + (f.finalPrice || 0), 0) +
    hirings.reduce((sum, h) => sum + (h.finalPrice || 0), 0)

  // Calculate withdrawable balance (assuming 90% goes to driver, 10% platform fee)
  const platformFeePercentage = 0.1
  const withdrawableBalance = parseFloat(
    (totalEarnings * (1 - platformFeePercentage)).toFixed(2),
  )

  // Format day-wise data for response
  const days =
    period === "daily"
      ? Object.entries(dayWiseData).map(([day, earning]) => ({
        day,
        earning: parseFloat(earning.toFixed(2)),
      }))
      : []

  return {
    period,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    days: period === "daily" ? days : undefined,
    summary: {
      totalEarnings: parseFloat(totalEarnings.toFixed(2)),
      withdrawableBalance,
      platformFee: parseFloat((totalEarnings * platformFeePercentage).toFixed(2)),
    },
  }
}

const getTodayRideStats = async (userId: string) => {
  const driver = await prisma.driver.findUnique({
    where: { userId },
    include: { registration: true },
  })

  if (!driver) {
    throw new ApiError(httpStatus.NOT_FOUND, "Driver profile not found")
  }

  const role = driver.registration?.registrationRole
  const startOfDay = new Date()
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date()
  endOfDay.setHours(23, 59, 59, 999)

  let todayEarning = 0
  let rideCount = 0

  if (role === DriverRegistrationRole.RIDE_SERVICE) {
    const stats = await prisma.ride.aggregate({
      where: {
        driverId: driver.id,
        status: RideStatus.COMPLETED,
        completedAt: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      _sum: {
        finalPrice: true,
      },
      _count: {
        _all: true,
      },
    })
    todayEarning = stats._sum.finalPrice || 0
    rideCount = stats._count._all
  } else if (role === DriverRegistrationRole.COURIER_SERVICE) {
    const stats = await prisma.courierDelivery.aggregate({
      where: {
        courierId: driver.id,
        status: DeliveryStatus.COMPLETED,
        completedAt: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      _sum: {
        finalPrice: true,
      },
      _count: {
        _all: true,
      },
    })
    todayEarning = stats._sum.finalPrice || 0
    rideCount = stats._count._all
  } else if (role === DriverRegistrationRole.FREIGHT_SERVICE) {
    const stats = await prisma.freightDelivery.aggregate({
      where: {
        driverId: driver.id,
        status: FreightStatus.COMPLETED,
        completedAt: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      _sum: {
        finalPrice: true,
      },
      _count: {
        _all: true,
      },
    })
    todayEarning = stats._sum.finalPrice || 0
    rideCount = stats._count._all
  } else if (role === DriverRegistrationRole.HIRE_DRIVER) {
    const stats = await prisma.driverHiring.aggregate({
      where: {
        hiredDriverId: driver.id,
        requestStatus: HiringStatus.COMPLETED,
        completedAt: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      _sum: {
        finalPrice: true,
      },
      _count: {
        _all: true,
      },
    })
    todayEarning = stats._sum.finalPrice || 0
    rideCount = stats._count._all
  }

  return {
    todayEarning,
    rideCount,
  }
}

const getRidePerformance = async (userId: string) => {
  const driver = await prisma.driver.findUnique({
    where: { userId },
    include: { registration: true },
  })

  if (!driver) {
    throw new ApiError(httpStatus.NOT_FOUND, "Driver profile not found")
  }

  const role = driver.registration?.registrationRole
  const now = new Date()

  // Define date thresholds
  const startOfYear5 = new Date(now.getFullYear() - 4, 0, 1) // Start of 5 years ago
  const startOfYear = new Date(now.getFullYear(), 0, 1)      // Start of current year
  const last7Days = new Date(now)
  last7Days.setDate(last7Days.getDate() - 6)
  last7Days.setHours(0, 0, 0, 0)

  let data: { completedAt: Date | null }[] = []

  // Fetch data based on registration role
  if (role === DriverRegistrationRole.RIDE_SERVICE) {
    data = await prisma.ride.findMany({
      where: {
        driverId: driver.id,
        status: RideStatus.COMPLETED,
        completedAt: { gte: startOfYear5 },
      },
      select: { completedAt: true },
    })
  } else if (role === DriverRegistrationRole.COURIER_SERVICE) {
    data = await prisma.courierDelivery.findMany({
      where: {
        courierId: driver.id,
        status: DeliveryStatus.COMPLETED,
        completedAt: { gte: startOfYear5 },
      },
      select: { completedAt: true },
    })
  } else if (role === DriverRegistrationRole.FREIGHT_SERVICE) {
    data = await prisma.freightDelivery.findMany({
      where: {
        driverId: driver.id,
        status: FreightStatus.COMPLETED,
        completedAt: { gte: startOfYear5 },
      },
      select: { completedAt: true },
    })
  } else if (role === DriverRegistrationRole.HIRE_DRIVER) {
    data = await prisma.driverHiring.findMany({
      where: {
        hiredDriverId: driver.id,
        requestStatus: HiringStatus.COMPLETED,
        completedAt: { gte: startOfYear5 },
      },
      select: { completedAt: true },
    })
  }

  // Initialize response structures
  const daily: Record<string, number> = {
    Saturday: 0,
    Sunday: 0,
    Monday: 0,
    Tuesday: 0,
    Wednesday: 0,
    Thursday: 0,
    Friday: 0,
  }

  const monthly: Record<string, number> = {
    january: 0,
    february: 0,
    march: 0,
    april: 0,
    may: 0,
    june: 0,
    july: 0,
    august: 0,
    september: 0,
    october: 0,
    november: 0,
    december: 0,
  }

  const yearly: Record<string, number> = {}
  for (let i = 0; i < 5; i++) {
    yearly[now.getFullYear() - i] = 0
  }

  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  const monthNames = [
    "january", "february", "march", "april", "may", "june",
    "july", "august", "september", "october", "november", "december"
  ]

  // Aggregate data
  let dailyRide = 0
  let monthlyRide = 0
  let yearlyRide = 0

  data.forEach((item) => {
    if (!item.completedAt) return
    const date = new Date(item.completedAt)

    // Daily stats (last 7 days)
    if (date >= last7Days) {
      const dayName = dayNames[date.getDay()]
      if (daily[dayName] !== undefined) {
        daily[dayName]++
        dailyRide++
      }
    }

    // Monthly stats (current year)
    if (date >= startOfYear) {
      const monthName = monthNames[date.getMonth()]
      if (monthly[monthName] !== undefined) {
        monthly[monthName]++
        monthlyRide++
      }
    }

    // Yearly stats (last 5 years)
    const year = date.getFullYear()
    if (yearly[year] !== undefined) {
      yearly[year]++
      yearlyRide++
    }
  })

  return {
    totalride: data.length,
    daily: {
      ...daily,
      ride: dailyRide,
    },
    monthly: {
      ...monthly,
      ride: monthlyRide,
    },
    yearly: {
      ...yearly,
      ride: yearlyRide,
    },
  }
}

const getEarningOverview = async (userId: string) => {
  const driver = await prisma.driver.findUnique({
    where: { userId },
    include: { registration: true },
  })

  if (!driver) {
    throw new ApiError(httpStatus.NOT_FOUND, "Driver profile not found")
  }

  const role = driver.registration?.registrationRole
  const now = new Date()

  const startOfYear5 = new Date(now.getFullYear() - 4, 0, 1)
  const startOfYear = new Date(now.getFullYear(), 0, 1)
  const last7Days = new Date(now)
  last7Days.setDate(last7Days.getDate() - 6)
  last7Days.setHours(0, 0, 0, 0)

  let data: { completedAt: Date | null; finalPrice: number | null }[] = []

  if (role === DriverRegistrationRole.RIDE_SERVICE) {
    data = await prisma.ride.findMany({
      where: {
        driverId: driver.id,
        status: RideStatus.COMPLETED,
        completedAt: { gte: startOfYear5 },
      },
      select: { completedAt: true, finalPrice: true },
    })
  } else if (role === DriverRegistrationRole.COURIER_SERVICE) {
    data = await prisma.courierDelivery.findMany({
      where: {
        courierId: driver.id,
        status: DeliveryStatus.COMPLETED,
        completedAt: { gte: startOfYear5 },
      },
      select: { completedAt: true, finalPrice: true },
    })
  } else if (role === DriverRegistrationRole.FREIGHT_SERVICE) {
    data = await prisma.freightDelivery.findMany({
      where: {
        driverId: driver.id,
        status: FreightStatus.COMPLETED,
        completedAt: { gte: startOfYear5 },
      },
      select: { completedAt: true, finalPrice: true },
    })
  } else if (role === DriverRegistrationRole.HIRE_DRIVER) {
    data = await prisma.driverHiring.findMany({
      where: {
        hiredDriverId: driver.id,
        requestStatus: HiringStatus.COMPLETED,
        completedAt: { gte: startOfYear5 },
      },
      select: { completedAt: true, finalPrice: true },
    })
  }

  const daily: Record<string, number> = { Saturday: 0, Sunday: 0, Monday: 0, Tuesday: 0, Wednesday: 0, Thursday: 0, Friday: 0 }
  const monthly: Record<string, number> = {
    january: 0, february: 0, march: 0, april: 0, may: 0, june: 0,
    july: 0, august: 0, september: 0, october: 0, november: 0, december: 0
  }
  const yearly: Record<string, number> = {}
  for (let i = 0; i < 5; i++) {
    yearly[now.getFullYear() - i] = 0
  }

  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  const monthNames = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]

  let totalearning = 0
  let dailyEarning = 0
  let monthlyEarning = 0
  let yearlyEarning = 0

  data.forEach((item) => {
    if (!item.completedAt || !item.finalPrice) return
    const date = new Date(item.completedAt)
    const price = item.finalPrice

    totalearning += price

    if (date >= last7Days) {
      const dayName = dayNames[date.getDay()]
      if (daily[dayName] !== undefined) {
        daily[dayName] += price
        dailyEarning += price
      }
    }

    if (date >= startOfYear) {
      const monthName = monthNames[date.getMonth()]
      if (monthly[monthName] !== undefined) {
        monthly[monthName] += price
        monthlyEarning += price
      }
    }

    const year = date.getFullYear()
    if (yearly[year] !== undefined) {
      yearly[year] += price
      yearlyEarning += price
    }
  })

  // Format numbers to 2 decimal places
  const format = (num: number) => parseFloat(num.toFixed(2))

  return {
    totalearning: format(totalearning),
    withdrawnAmount: format(driver?.withdrawnEarnings || 0),
    daily: {
      ...Object.fromEntries(Object.entries(daily).map(([k, v]) => [k, format(v)])),
      earning: format(dailyEarning),
    },
    monthly: {
      ...Object.fromEntries(Object.entries(monthly).map(([k, v]) => [k, format(v)])),
      earning: format(monthlyEarning),
    },
    yearly: {
      ...Object.fromEntries(Object.entries(yearly).map(([k, v]) => [k, format(v)])),
      earning: format(yearlyEarning),
    },
  }
}

const getRideMetrics = async (userId: string) => {
  const driver = await prisma.driver.findUnique({
    where: { userId },
    include: { registration: true },
  })

  if (!driver) {
    throw new ApiError(httpStatus.NOT_FOUND, "Driver profile not found")
  }

  const role = driver.registration?.registrationRole
  let totalCompleteTrips = 0
  let avgTripTime = 0
  let totalDistanceCovered = 0
  let AverageCustomerRating = 0

  if (role === DriverRegistrationRole.RIDE_SERVICE) {
    const rides = await prisma.ride.findMany({
      where: {
        driverId: driver.id,
        status: RideStatus.COMPLETED,
      },
      include: {
        rating: true,
      },
    })

    totalCompleteTrips = rides.length
    if (totalCompleteTrips > 0) {
      let totalTime = 0
      let totalDistance = 0
      let totalRating = 0
      let ratingCount = 0

      rides.forEach((ride) => {
        if (ride.startedAt && ride.completedAt) {
          totalTime += (new Date(ride.completedAt).getTime() - new Date(ride.startedAt).getTime()) / (1000 * 60)
        }
        totalDistance += calculateDistance(ride.pickupLat, ride.pickupLng, ride.destinationLat, ride.destinationLng)
        if (ride.rating) {
          totalRating += ride.rating.rating
          ratingCount++
        }
      })

      avgTripTime = totalTime / totalCompleteTrips
      totalDistanceCovered = totalDistance
      AverageCustomerRating = ratingCount > 0 ? totalRating / ratingCount : 0
    }
  } else if (role === DriverRegistrationRole.COURIER_SERVICE) {
    const deliveries = await prisma.courierDelivery.findMany({
      where: {
        courierId: driver.id,
        status: DeliveryStatus.COMPLETED,
      },
      include: {
        rating: true,
      },
    })

    totalCompleteTrips = deliveries.length
    if (totalCompleteTrips > 0) {
      let totalTime = 0
      let totalDistance = 0
      let totalRating = 0
      let ratingCount = 0

      deliveries.forEach((delivery) => {
        if (delivery.startedAt && delivery.completedAt) {
          totalTime += (new Date(delivery.completedAt).getTime() - new Date(delivery.startedAt).getTime()) / (1000 * 60)
        }
        totalDistance += calculateDistance(delivery.pickupLat, delivery.pickupLng, delivery.destinationLat, delivery.destinationLng)
        if (delivery.rating) {
          totalRating += delivery.rating.rating
          ratingCount++
        }
      })

      avgTripTime = totalTime / totalCompleteTrips
      totalDistanceCovered = totalDistance
      AverageCustomerRating = ratingCount > 0 ? totalRating / ratingCount : 0
    }
  } else if (role === DriverRegistrationRole.FREIGHT_SERVICE) {
    const deliveries = await prisma.freightDelivery.findMany({
      where: {
        driverId: driver.id,
        status: FreightStatus.COMPLETED,
      },
      include: {
        rating: true,
      },
    })

    totalCompleteTrips = deliveries.length
    if (totalCompleteTrips > 0) {
      let totalTime = 0
      let totalDistance = 0
      let totalRating = 0
      let ratingCount = 0

      deliveries.forEach((delivery) => {
        if (delivery.startedAt && delivery.completedAt) {
          totalTime += (new Date(delivery.completedAt).getTime() - new Date(delivery.startedAt).getTime()) / (1000 * 60)
        }
        totalDistance += calculateDistance(delivery.pickupLat, delivery.pickupLng, delivery.destinationLat, delivery.destinationLng)
        if (delivery.rating) {
          totalRating += delivery.rating.rating
          ratingCount++
        }
      })

      avgTripTime = totalTime / totalCompleteTrips
      totalDistanceCovered = totalDistance
      AverageCustomerRating = ratingCount > 0 ? totalRating / ratingCount : 0
    }
  } else if (role === DriverRegistrationRole.HIRE_DRIVER) {
    const hirings = await prisma.driverHiring.findMany({
      where: {
        hiredDriverId: driver.id,
        requestStatus: HiringStatus.COMPLETED,
      },
      include: {
        rating: true,
      },
    })

    totalCompleteTrips = hirings.length
    if (totalCompleteTrips > 0) {
      let totalTime = 0
      let totalRating = 0
      let ratingCount = 0

      hirings.forEach((hiring) => {
        if (hiring.startedAt && hiring.completedAt) {
          totalTime += (new Date(hiring.completedAt).getTime() - new Date(hiring.startedAt).getTime()) / (1000 * 60)
        }
        if (hiring.rating) {
          totalRating += hiring.rating.rating
          ratingCount++
        }
      })

      avgTripTime = totalTime / totalCompleteTrips
      totalDistanceCovered = 0 // Not tracked for hiring
      AverageCustomerRating = ratingCount > 0 ? totalRating / ratingCount : 0
    }
  }

  return {
    totalCompleteTrips,
    avgTripTime: parseFloat(avgTripTime.toFixed(1)),
    totalDistanceCovered: parseFloat(totalDistanceCovered.toFixed(2)),
    AverageCustomerRating: parseFloat(AverageCustomerRating.toFixed(1)),
  }
}

export const DriverServices = {
  createDriver,
  getDriverById,
  getAllDrivers,
  updateDriverLocation,
  findNearbyDrivers,
  getDriverPerformance,
  getDriverEarnings,
  getTodayRideStats,
  getRidePerformance,
  getEarningOverview,
  getRideMetrics,
}
