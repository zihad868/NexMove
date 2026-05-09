import {
  CarRentStatus,
  DeliveryStatus,
  DriverRegistrationRole,
  FreightStatus,
  HiringStatus,
  Prisma,
  RideStatus,
  UserRole,
} from "@prisma/client";
import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";
import { QueryBuilder } from "../../utils/queryBuilder";

const getDashboardDataFromDB = async () => {
  const now = new Date();
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  // Fetch counts, revenue and ratings in parallel
  const [
    rideStats,
    courierStats,
    freightStats,
    hiringStats,
    carRentStats,
    activeDriversCount,
    rideRatings,
    deliveryRatings,
    freightRatings,
    hiringRatings,
    carRentRatings,
    recentRides,
    recentCouriers,
    recentFreights,
    recentHirings,
    recentCarRents,
  ] = await Promise.all([
    // Ride stats
    prisma.ride.aggregate({
      where: { status: RideStatus.COMPLETED },
      _sum: { finalPrice: true },
      _count: { _all: true },
    }),
    // Courier stats
    prisma.courierDelivery.aggregate({
      where: { status: DeliveryStatus.COMPLETED },
      _sum: { finalPrice: true },
      _count: { _all: true },
    }),
    // Freight stats
    prisma.freightDelivery.aggregate({
      where: { status: FreightStatus.COMPLETED },
      _sum: { finalPrice: true },
      _count: { _all: true },
    }),
    // Hiring stats
    prisma.driverHiring.aggregate({
      where: { requestStatus: HiringStatus.COMPLETED },
      _sum: { finalPrice: true },
      _count: { _all: true },
    }),
    // Car Rent stats
    prisma.carRent.aggregate({
      where: { requestStatus: CarRentStatus.COMPLETED },
      _sum: { totalPrice: true },
      _count: { _all: true },
    }),
    // Active Drivers
    prisma.driver.count({
      where: { isVerified: true, isAvailable: true },
    }),
    // Ratings
    prisma.rideRating.aggregate({ _avg: { rating: true } }),
    prisma.deliveryRating.aggregate({ _avg: { rating: true } }),
    prisma.freightRating.aggregate({ _avg: { rating: true } }),
    prisma.hiringRating.aggregate({ _avg: { rating: true } }),
    prisma.carRentRating.aggregate({ _avg: { rating: true } }),

    // Recent Activities (Latest 5 from each)
    prisma.ride.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { firstName: true, lastName: true } } },
    }),
    prisma.courierDelivery.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { firstName: true, lastName: true } } },
    }),
    prisma.freightDelivery.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { firstName: true, lastName: true } } },
    }),
    prisma.driverHiring.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { firstName: true, lastName: true } } },
    }),
    prisma.carRent.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { firstName: true, lastName: true } } },
    }),
  ]);

  // Total Rides (Sum of all service counts)
  const totalRides =
    (rideStats._count?._all || 0) +
    (courierStats._count?._all || 0) +
    (freightStats._count?._all || 0) +
    (hiringStats._count?._all || 0) +
    (carRentStats._count?._all || 0);

  // Total Revenue
  const totalRevenue =
    (rideStats._sum?.finalPrice || 0) +
    (courierStats._sum?.finalPrice || 0) +
    (freightStats._sum?.finalPrice || 0) +
    (hiringStats._sum?.finalPrice || 0) +
    (carRentStats._sum?.totalPrice || 0);

  // Average Rating
  const allRatingAvgs = [
    rideRatings._avg.rating,
    deliveryRatings._avg.rating,
    freightRatings._avg.rating,
    hiringRatings._avg.rating,
    carRentRatings._avg.rating,
  ].filter((r): r is number => r !== null);

  const customerRating =
    allRatingAvgs.length > 0
      ? allRatingAvgs.reduce((a, b) => a + b, 0) / allRatingAvgs.length
      : 0;

  // Revenue Analytics (last 12 months)
  const [
    rideMonthly,
    courierMonthly,
    freightMonthly,
    hiringMonthly,
    carRentMonthly,
  ] = await Promise.all([
    prisma.ride.findMany({
      where: { status: RideStatus.COMPLETED, createdAt: { gte: twelveMonthsAgo } },
      select: { finalPrice: true, createdAt: true },
    }),
    prisma.courierDelivery.findMany({
      where: { status: DeliveryStatus.COMPLETED, createdAt: { gte: twelveMonthsAgo } },
      select: { finalPrice: true, createdAt: true },
    }),
    prisma.freightDelivery.findMany({
      where: { status: FreightStatus.COMPLETED, createdAt: { gte: twelveMonthsAgo } },
      select: { finalPrice: true, createdAt: true },
    }),
    prisma.driverHiring.findMany({
      where: { requestStatus: HiringStatus.COMPLETED, createdAt: { gte: twelveMonthsAgo } },
      select: { finalPrice: true, createdAt: true },
    }),
    prisma.carRent.findMany({
      where: { requestStatus: CarRentStatus.COMPLETED, createdAt: { gte: twelveMonthsAgo } },
      select: { totalPrice: true, createdAt: true },
    }),
  ]);

  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const revenueMap: Record<string, number> = {};

  // Initialize last 12 months in order
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${monthNames[d.getMonth()]}`;
    revenueMap[key] = 0;
  }

  const processRevenue = (items: any[], priceField: string) => {
    items.forEach((item) => {
      const d = new Date(item.createdAt);
      const month = monthNames[d.getMonth()];
      if (revenueMap[month] !== undefined) {
        revenueMap[month] += item[priceField] || 0;
      }
    });
  };

  processRevenue(rideMonthly, "finalPrice");
  processRevenue(courierMonthly, "finalPrice");
  processRevenue(freightMonthly, "finalPrice");
  processRevenue(hiringMonthly, "finalPrice");
  processRevenue(carRentMonthly, "totalPrice");

  const revenueAnalytics = Object.entries(revenueMap).map(([month, revenue]) => ({
    month,
    revenue: parseFloat(revenue.toFixed(2)),
  }));

  // Service Distribution
  const serviceDistribution = [
    { service: "Ride", total: rideStats._count?._all || 0 },
    { service: "Courier", total: courierStats._count?._all || 0 },
    { service: "Freight", total: freightStats._count?._all || 0 },
    { service: "Driver Hiring", total: hiringStats._count?._all || 0 },
    { service: "Car Rent", total: carRentStats._count?._all || 0 },
  ];

  // Recent Activities
  const formatActivity = (item: any, type: string, priceField: string, statusField: string) => {
    const customerName = item.user
      ? [item.user.firstName, item.user.lastName].filter(Boolean).join(" ")
      : "Unknown User";
    return {
      id: item.id,
      serviceType: type,
      status: item[statusField],
      amount: item[priceField] || 0,
      customerName,
      createdAt: item.createdAt,
    };
  };

  const combinedActivities = [
    ...recentRides.map((r) => formatActivity(r, "Ride", "finalPrice", "status")),
    ...recentCouriers.map((c) => formatActivity(c, "Courier", "finalPrice", "status")),
    ...recentFreights.map((f) => formatActivity(f, "Freight", "finalPrice", "status")),
    ...recentHirings.map((h) => formatActivity(h, "Driver Hiring", "finalPrice", "requestStatus")),
    ...recentCarRents.map((cr) => formatActivity(cr, "Car Rent", "totalPrice", "requestStatus")),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  return {
    counts: {
      totalRides,
      activeDrivers: activeDriversCount,
      totalRevenue: parseFloat(totalRevenue.toFixed(2)),
      customerRating: parseFloat(customerRating.toFixed(2)),
    },
    revenueAnalytics,
    serviceDistribution,
    recentActivities: combinedActivities,
  };
};

const getAllCustomersFromDB = async (query: Record<string, any>) => {
  const customerQuery = new QueryBuilder<Prisma.UserWhereInput>(
    prisma.user as any,
    query,
    {
      searchableFields: ["firstName", "lastName", "email", "phoneNumber"],
      filterableFields: ["status"],
    },
  )
    .search()
    .filter()
    .sort()
    .paginate()
    .where({ role: UserRole.USER })
    .include({
      _count: {
        select: {
          rides: true,
          deliveries: true,
          freightDeliveries: true,
          driverHirings: true,
          carRentals: true,
        },
      },
      rideRatings: { select: { rating: true } },
      deliveryRatings: { select: { rating: true } },
      freightRatings: { select: { rating: true } },
      hiringRatings: { select: { rating: true } },
      carRentRatings: { select: { rating: true } },
    });

  const result = await customerQuery.execute();

  const data = result.data.map((user: any) => {
    const totalRides =
      (user._count?.rides || 0) +
      (user._count?.deliveries || 0) +
      (user._count?.freightDeliveries || 0) +
      (user._count?.driverHirings || 0) +
      (user._count?.carRentals || 0);

    const allRatings = [
      ...user.rideRatings.map((r: any) => r.rating),
      ...user.deliveryRatings.map((r: any) => r.rating),
      ...user.freightRatings.map((r: any) => r.rating),
      ...user.hiringRatings.map((r: any) => r.rating),
      ...user.carRentRatings.map((r: any) => r.rating),
    ];

    const averageRating =
      allRatings.length > 0
        ? allRatings.reduce((a, b) => a + b, 0) / allRatings.length
        : 0;

    return {
      id: user.id,
      fullName: [user.firstName, user.middleName, user.lastName]
        .filter(Boolean)
        .join(" "),
      email: user.email,
      phoneNumber: user.phoneNumber,
      profileImage: user.profileImage,
      status: user.status,
      totalRides,
      averageRating: parseFloat(averageRating.toFixed(2)),
      createdAt: user.createdAt,
    };
  });

  return {
    meta: result.meta,
    data,
  };
};

const getAllDriversFromDB = async (query: Record<string, any>) => {
  const driverQuery = new QueryBuilder<Prisma.DriverWhereInput>(
    prisma.driver as any,
    query,
    {
      searchableFields: [
        "user.firstName",
        "user.lastName",
        "user.email",
        "licenseNumber",
        "vehicleDetails",
      ],
      filterableFields: ["status", "isAvailable", "isVerified"],
    },
  )
    .search()
    .filter()
    .sort()
    .paginate()
    .include({
      user: true,
      _count: {
        select: {
          rides: true,
          deliveries: true,
          freightDeliveries: true,
          driverHirings: true,
        },
      },
      rideRatings: { select: { rating: true } },
      deliveryRatings: { select: { rating: true } },
      freightRatings: { select: { rating: true } },
      hiringRatings: { select: { rating: true } },
    });

  const result = await driverQuery.execute();

  const data = result.data.map((driver: any) => {
    const totalRides =
      (driver._count?.rides || 0) +
      (driver._count?.deliveries || 0) +
      (driver._count?.freightDeliveries || 0) +
      (driver._count?.driverHirings || 0);

    const allRatings = [
      ...driver.rideRatings.map((r: any) => r.rating),
      ...driver.deliveryRatings.map((r: any) => r.rating),
      ...driver.freightRatings.map((r: any) => r.rating),
      ...driver.hiringRatings.map((r: any) => r.rating),
    ];

    const averageRating =
      allRatings.length > 0
        ? allRatings.reduce((a, b) => a + b, 0) / allRatings.length
        : 0;

    return {
      id: driver.id,
      fullName: driver.user
        ? [driver.user.firstName, driver.user.middleName, driver.user.lastName]
            .filter(Boolean)
            .join(" ")
        : "Unknown",
      email: driver.user?.email,
      phoneNumber: driver.user?.phoneNumber,
      profileImage: driver.user?.profileImage,
      licenseNumber: driver.licenseNumber,
      vehicleDetails: driver.vehicleDetails,
      isAvailable: driver.isAvailable,
      isVerified: driver.isVerified,
      status: driver.user?.status,
      totalRides,
      averageRating: parseFloat(averageRating.toFixed(2)),
      createdAt: driver.createdAt,
    };
  });

  return {
    meta: result.meta,
    data,
  };
};

const getAllServicesFromDB = async (
  serviceRole: DriverRegistrationRole,
  query: Record<string, any>,
) => {
  const serviceQuery = new QueryBuilder<Prisma.DriverRegistrationWhereInput>(
    prisma.driverRegistration as any,
    query,
    {
      searchableFields: [
        "driver.user.firstName",
        "driver.user.lastName",
        "driver.user.email",
        "driver.licenseNumber",
        "driver.vehicleDetails",
      ],
      filterableFields: ["status", "driver.isVerified", "driver.isAvailable"],
    },
  )
    .search()
    .filter()
    .sort()
    .paginate()
    .where({ registrationRole: serviceRole })
    .include({
      driver: {
        include: {
          user: true,
        },
      },
      personalInfo: true,
      documentVerification: true,
      driverLicense: true,
      vehicleInformation: true,
      vehicleDocuments: true,
      bankAccounts: true,
      artisan: true,
    });

  const result = await serviceQuery.execute();

  const data = result.data.map((reg: any) => ({
    id: reg.id,
    registrationRole: reg.registrationRole,
    status: reg.status,
    currentStep: reg.currentStep,
    createdAt: reg.createdAt,
    driverInfo: {
      driverId: reg.driverId,
      licenseNumber: reg.driver?.licenseNumber,
      vehicleDetails: reg.driver?.vehicleDetails,
      isAvailable: reg.driver?.isAvailable,
      isVerified: reg.driver?.isVerified,
    },
    userInfo: {
      firstName: reg.driver?.user?.firstName,
      lastName: reg.driver?.user?.lastName,
      email: reg.driver?.user?.email,
      phoneNumber: reg.driver?.user?.phoneNumber,
      profileImage: reg.driver?.user?.profileImage,
    },
    registrationRelatedInfo: {
      personalInfo: reg.personalInfo,
      documentVerification: reg.documentVerification,
      driverLicense: reg.driverLicense,
      vehicleInformation: reg.vehicleInformation,
      vehicleDocuments: reg.vehicleDocuments,
      bankAccounts: reg.bankAccounts,
      artisan: reg.artisan,
    },
  }));

  return {
    meta: result.meta,
    data,
  };
};

const updateServiceIntoDB = async (id: string, payload: any) => {
  const { isVerified, isAvailable, ...registrationData } = payload;

  const registration = await prisma.driverRegistration.findUnique({
    where: { id },
  });

  if (!registration) {
    throw new ApiError(httpStatus.NOT_FOUND, "Service registration not found");
  }

  return await prisma.$transaction(async (tx) => {
    // Update Registration
    const updatedRegistration = await tx.driverRegistration.update({
      where: { id },
      data: registrationData,
    });

    // Update Driver if needed
    if (isVerified !== undefined || isAvailable !== undefined) {
      await tx.driver.update({
        where: { id: registration.driverId },
        data: {
          ...(isVerified !== undefined && { isVerified }),
          ...(isAvailable !== undefined && { isAvailable }),
        },
      });
    }

    return updatedRegistration;
  });
};

const deleteServiceFromDB = async (id: string) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id },
  });

  if (!registration) {
    throw new ApiError(httpStatus.NOT_FOUND, "Service registration not found");
  }

  return await prisma.driverRegistration.delete({
    where: { id },
  });
};

export const AdminService = {
  getDashboardDataFromDB,
  getAllCustomersFromDB,
  getAllDriversFromDB,
  getAllServicesFromDB,
  updateServiceIntoDB,
  deleteServiceFromDB,
};
