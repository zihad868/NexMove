import {
  CarRentStatus,
  DeliveryStatus,
  DriverRegistrationRole,
  FreightStatus,
  HiringStatus,
  Prisma,
  RideStatus,
  UserRole,
  UserStatus,
} from "@prisma/client";
import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";
import { QueryBuilder } from "../../utils/queryBuilder";

// --- Previous AdminService methods (kept for context) ---
// getDashboardDataFromDB, getAllCustomersFromDB, getAllDriversFromDB, etc.

const getDashboardDataFromDB = async () => {
  const now = new Date();
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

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
    prisma.ride.aggregate({
      where: { status: RideStatus.COMPLETED },
      _sum: { finalPrice: true },
      _count: { _all: true },
    }),
    prisma.courierDelivery.aggregate({
      where: { status: DeliveryStatus.COMPLETED },
      _sum: { finalPrice: true },
      _count: { _all: true },
    }),
    prisma.freightDelivery.aggregate({
      where: { status: FreightStatus.COMPLETED },
      _sum: { finalPrice: true },
      _count: { _all: true },
    }),
    prisma.driverHiring.aggregate({
      where: { requestStatus: HiringStatus.COMPLETED },
      _sum: { finalPrice: true },
      _count: { _all: true },
    }),
    prisma.carRent.aggregate({
      where: { requestStatus: CarRentStatus.COMPLETED },
      _sum: { totalPrice: true },
      _count: { _all: true },
    }),
    prisma.driver.count({
      where: { isVerified: true, isAvailable: true },
    }),
    prisma.rideRating.aggregate({ _avg: { rating: true } }),
    prisma.deliveryRating.aggregate({ _avg: { rating: true } }),
    prisma.freightRating.aggregate({ _avg: { rating: true } }),
    prisma.hiringRating.aggregate({ _avg: { rating: true } }),
    prisma.carRentRating.aggregate({ _avg: { rating: true } }),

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

  const totalRides =
    (rideStats._count?._all || 0) +
    (courierStats._count?._all || 0) +
    (freightStats._count?._all || 0) +
    (hiringStats._count?._all || 0) +
    (carRentStats._count?._all || 0);

  const totalRevenue =
    (rideStats._sum?.finalPrice || 0) +
    (courierStats._sum?.finalPrice || 0) +
    (freightStats._sum?.finalPrice || 0) +
    (hiringStats._sum?.finalPrice || 0) +
    (carRentStats._sum?.totalPrice || 0);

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

  const serviceDistribution = [
    { service: "Ride", total: rideStats._count?._all || 0 },
    { service: "Courier", total: courierStats._count?._all || 0 },
    { service: "Freight", total: freightStats._count?._all || 0 },
    { service: "Driver Hiring", total: hiringStats._count?._all || 0 },
    { service: "Car Rent", total: carRentStats._count?._all || 0 },
  ];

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

const getSingleCustomerFromDB = async (id: string) => {
  const user: any = await prisma.user.findUnique({
    where: { id, role: UserRole.USER },
    include: {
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
      // Fetch recent history
      rides: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { driver: { include: { user: { select: { firstName: true, lastName: true } } } } },
      },
      deliveries: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { courier: { include: { user: { select: { firstName: true, lastName: true } } } } },
      },
      freightDeliveries: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { driver: { include: { user: { select: { firstName: true, lastName: true } } } } },
      },
      driverHirings: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { hiredDriver: { include: { user: { select: { firstName: true, lastName: true } } } } },
      },
      carRentals: {
        take: 10,
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "Customer not found");
  }

  // Calculate stats
  const totalRidesCount =
    (user._count?.rides || 0) +
    (user._count?.deliveries || 0) +
    (user._count?.freightDeliveries || 0) +
    (user._count?.driverHirings || 0) +
    (user._count?.carRentals || 0);

  const ratings = [
    ...user.rideRatings.map((r: any) => r.rating),
    ...user.deliveryRatings.map((r: any) => r.rating),
    ...user.freightRatings.map((r: any) => r.rating),
    ...user.hiringRatings.map((r: any) => r.rating),
    ...user.carRentRatings.map((r: any) => r.rating),
  ];

  const averageRating =
    ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

  // Consolidate Transaction History
  const transactions = [
    ...user.rides.map((r: any) => ({
      id: r.id,
      type: "Ride",
      amount: r.finalPrice || 0,
      status: r.paymentStatus,
      method: r.paymentMethod,
      date: r.createdAt,
    })),
    ...user.deliveries.map((d: any) => ({
      id: d.id,
      type: "Courier",
      amount: d.finalPrice || 0,
      status: d.paymentStatus,
      method: d.paymentMethod,
      date: d.createdAt,
    })),
    ...user.freightDeliveries.map((f: any) => ({
      id: f.id,
      type: "Freight",
      amount: f.finalPrice || 0,
      status: f.paymentStatus,
      method: f.paymentMethod,
      date: f.createdAt,
    })),
    ...user.driverHirings.map((h: any) => ({
      id: h.id,
      type: "Driver Hiring",
      amount: h.finalPrice || 0,
      status: h.paymentStatus,
      method: h.paymentMethod,
      date: h.createdAt,
    })),
    ...user.carRentals.map((cr: any) => ({
      id: cr.id,
      type: "Car Rent",
      amount: cr.totalPrice || 0,
      status: "PAID", // Default for completed rent
      method: "CARD",
      date: cr.createdAt,
    })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 15);

  return {
    profile: {
      id: user.id,
      fullName: [user.firstName, user.middleName, user.lastName]
        .filter(Boolean)
        .join(" "),
      email: user.email,
      phoneNumber: user.phoneNumber,
      profileImage: user.profileImage,
      status: user.status,
      totalRides: totalRidesCount,
      averageRating: parseFloat(averageRating.toFixed(2)),
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    history: {
      rides: user.rides,
      deliveries: user.deliveries,
      freightDeliveries: user.freightDeliveries,
      driverHirings: user.driverHirings,
      carRentals: user.carRentals,
    },
    transactions,
  };
};

const updateUserStatusIntoDB = async (id: string, status: UserStatus) => {
  const user = await prisma.user.findUnique({
    where: { id },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "User not found");
  }

  return await prisma.user.update({
    where: { id },
    data: { status },
  });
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
    .where({ user: { email: { not: "" } } }) // Ensure user exists using a string field to avoid ObjectId validation error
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

const getSingleDriverFromDB = async (id: string) => {
  const driver: any = await prisma.driver.findUnique({
    where: { id },
    include: {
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
      // Fetch recent history
      rides: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { firstName: true, lastName: true } } },
      },
      deliveries: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { firstName: true, lastName: true } } },
      },
      freightDeliveries: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { firstName: true, lastName: true } } },
      },
      driverHirings: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { firstName: true, lastName: true } } },
      },
    },
  });

  if (!driver || !driver.user) {
    throw new ApiError(httpStatus.NOT_FOUND, "Driver not found");
  }

  const totalTrips =
    (driver._count?.rides || 0) +
    (driver._count?.deliveries || 0) +
    (driver._count?.freightDeliveries || 0) +
    (driver._count?.driverHirings || 0);

  const ratings = [
    ...driver.rideRatings.map((r: any) => r.rating),
    ...driver.deliveryRatings.map((r: any) => r.rating),
    ...driver.freightRatings.map((r: any) => r.rating),
    ...driver.hiringRatings.map((r: any) => r.rating),
  ];

  const averageRating =
    ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

  // Consolidated Earnings History
  const earnings = [
    ...driver.rides.map((r: any) => ({
      id: r.id,
      type: "Ride",
      amount: r.finalPrice || 0,
      status: r.paymentStatus,
      date: r.createdAt,
    })),
    ...driver.deliveries.map((d: any) => ({
      id: d.id,
      type: "Courier",
      amount: d.finalPrice || 0,
      status: d.paymentStatus,
      date: d.createdAt,
    })),
    ...driver.freightDeliveries.map((f: any) => ({
      id: f.id,
      type: "Freight",
      amount: f.finalPrice || 0,
      status: f.paymentStatus,
      date: f.createdAt,
    })),
    ...driver.driverHirings.map((h: any) => ({
      id: h.id,
      type: "Driver Hiring",
      amount: h.finalPrice || 0,
      status: h.paymentStatus,
      date: h.createdAt,
    })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 15);

  return {
    profile: {
      id: driver.id,
      fullName: [
        driver.user.firstName,
        driver.user.middleName,
        driver.user.lastName,
      ]
        .filter(Boolean)
        .join(" "),
      email: driver.user.email,
      phoneNumber: driver.user.phoneNumber,
      profileImage: driver.user.profileImage,
      licenseNumber: driver.licenseNumber,
      vehicleDetails: driver.vehicleDetails,
      isAvailable: driver.isAvailable,
      isVerified: driver.isVerified,
      status: driver.user.status,
      totalTrips,
      averageRating: parseFloat(averageRating.toFixed(2)),
      createdAt: driver.createdAt,
      updatedAt: driver.updatedAt,
    },
    history: {
      rides: driver.rides,
      deliveries: driver.deliveries,
      freightDeliveries: driver.freightDeliveries,
      driverHirings: driver.driverHirings,
    },
    earnings,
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
    .where({
      registrationRole: serviceRole,
      driver: { user: { email: { not: "" } } }, // Ensure driver and user exist using string field
    })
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

const getSingleServiceFromDB = async (id: string) => {
  const reg = await prisma.driverRegistration.findUnique({
    where: { id },
    include: {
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
    },
  });

  if (!reg) {
    throw new ApiError(httpStatus.NOT_FOUND, "Service registration not found");
  }

  return {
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
  };
};

const updateServiceIntoDB = async (id: string, payload: any) => {
  const { isVerified, isAvailable, ...registrationData } = payload;
  const registration = await prisma.driverRegistration.findUnique({ where: { id } });
  if (!registration) {
    throw new ApiError(httpStatus.NOT_FOUND, "Service registration not found");
  }
  return await prisma.$transaction(async (tx) => {
    const updatedRegistration = await tx.driverRegistration.update({
      where: { id },
      data: registrationData,
    });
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
  const registration = await prisma.driverRegistration.findUnique({ where: { id } });
  if (!registration) {
    throw new ApiError(httpStatus.NOT_FOUND, "Service registration not found");
  }
  return await prisma.driverRegistration.delete({ where: { id } });
};

// --- NEW ANALYTICS METHODS ---

const getServicePerformanceAnalyticsFromDB = async () => {
  const [rides, couriers, freights, hirings, carRents] = await Promise.all([
    prisma.ride.findMany({ select: { status: true, createdAt: true, startedAt: true } }),
    prisma.courierDelivery.findMany({ select: { status: true, createdAt: true, startedAt: true } }),
    prisma.freightDelivery.findMany({ select: { status: true, createdAt: true, acceptedAt: true, startedAt: true } }),
    prisma.driverHiring.findMany({ select: { requestStatus: true, createdAt: true, acceptedAt: true, startedAt: true } }),
    prisma.carRent.findMany({ select: { requestStatus: true, createdAt: true } }),
  ]);

  const allServices = [
    ...rides.map(s => ({ ...s, service: "Ride", status: s.status, isCompleted: s.status === RideStatus.COMPLETED, isCancelled: s.status === RideStatus.CANCELLED })),
    ...couriers.map(s => ({ ...s, service: "Courier", status: s.status, isCompleted: s.status === DeliveryStatus.COMPLETED, isCancelled: s.status === DeliveryStatus.CANCELLED })),
    ...freights.map(s => ({ ...s, service: "Freight", status: s.status, isCompleted: s.status === FreightStatus.COMPLETED, isCancelled: s.status === FreightStatus.CANCELLED })),
    ...hirings.map(s => ({ ...s, service: "Driver Hiring", status: s.requestStatus, isCompleted: s.requestStatus === HiringStatus.COMPLETED, isCancelled: s.requestStatus === HiringStatus.CANCELLED })),
    ...carRents.map(s => ({ ...s, service: "Car Rent", status: s.requestStatus, isCompleted: s.requestStatus === CarRentStatus.COMPLETED, isCancelled: s.requestStatus === CarRentStatus.CANCELLED })),
  ];

  const total = allServices.length;
  const completedCount = allServices.filter(s => s.isCompleted).length;
  const cancelledCount = allServices.filter(s => s.isCancelled).length;

  // Completion & Cancellation Rates
  const completionRate = total > 0 ? (completedCount / total) * 100 : 0;
  const cancellationRate = total > 0 ? (cancelledCount / total) * 100 : 0;

  // Avg Response Time (minutes)
  const responseTimes = allServices
    .map((s: any) => {
      const responseDate = s.acceptedAt || s.startedAt;
      if (responseDate && s.createdAt) {
        return (new Date(responseDate).getTime() - new Date(s.createdAt).getTime()) / 60000;
      }
      return null;
    })
    .filter((t): t is number => t !== null && t >= 0);

  const avgResponseTime = responseTimes.length > 0 ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0;

  // Peak Hours Analysis
  const hourMap: Record<number, number> = {};
  for (let i = 0; i < 24; i++) hourMap[i] = 0;

  allServices.forEach(s => {
    const hour = new Date(s.createdAt).getHours();
    hourMap[hour]++;
  });

  const hourNames = ["12 AM", "1 AM", "2 AM", "3 AM", "4 AM", "5 AM", "6 AM", "7 AM", "8 AM", "9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM", "5 PM", "6 PM", "7 PM", "8 PM", "9 PM", "10 PM", "11 PM"];
  const peakHoursAnalysis = Object.entries(hourMap).map(([hour, total]) => ({
    hour: hourNames[parseInt(hour)],
    total,
  }));

  const serviceDistribution = [
    { service: "Ride", total: rides.length },
    { service: "Courier", total: couriers.length },
    { service: "Freight", total: freights.length },
    { service: "Driver Hiring", total: hirings.length },
    { service: "Car Rent", total: carRents.length },
  ];

  return {
    rates: {
      completionRate: parseFloat(completionRate.toFixed(2)),
      avgResponseTime: parseFloat(avgResponseTime.toFixed(2)),
      cancellationRate: parseFloat(cancellationRate.toFixed(2)),
    },
    charts: {
      serviceDistribution,
      peakHoursAnalysis,
    },
  };
};

const getUserAnalyticsFromDB = async () => {
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [users, drivers, newUsersThisMonth] = await Promise.all([
    prisma.user.findMany({
      include: {
        _count: {
          select: {
            rides: true,
            deliveries: true,
            freightDeliveries: true,
            driverHirings: true,
            carRentals: true,
          },
        },
        rides: { select: { finalPrice: true } },
        deliveries: { select: { finalPrice: true } },
        freightDeliveries: { select: { finalPrice: true } },
        driverHirings: { select: { finalPrice: true } },
        carRentals: { select: { totalPrice: true } },
      },
    }),
    prisma.driver.findMany({
      where: {
        user: { email: { not: "" } }, // Ensure user exists using a string field
      },
      include: {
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
      },
    }),
    prisma.user.count({ where: { createdAt: { gte: firstDayOfMonth } } }),
  ]);

  const totalUsers = users.filter(u => u.role === UserRole.USER).length;
  const totalDrivers = drivers.length;
  const activeUsers = users.filter(u => u.status === UserStatus.ACTIVE).length;
  const inactiveUsers = users.filter(u => u.status === UserStatus.INACTIVE).length;
  const verifiedDrivers = drivers.filter(d => d.isVerified).length;

  // Top Customers
  const topCustomers = users
    .filter(u => u.role === UserRole.USER)
    .map(u => {
      const totalOrders = (u._count?.rides || 0) + (u._count?.deliveries || 0) + (u._count?.freightDeliveries || 0) + (u._count?.driverHirings || 0) + (u._count?.carRentals || 0);
      const totalSpent = [...u.rides, ...u.deliveries, ...u.freightDeliveries, ...u.driverHirings].reduce((sum, r) => sum + (r.finalPrice || 0), 0) +
        u.carRentals.reduce((sum, cr) => sum + (cr.totalPrice || 0), 0);
      return {
        id: u.id,
        fullName: [u.firstName, u.lastName].filter(Boolean).join(" "),
        email: u.email,
        totalOrders,
        totalSpent: parseFloat(totalSpent.toFixed(2)),
      };
    })
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 5);

  // Top Drivers
  const topDrivers = drivers.map(d => {
    const totalTrips = (d._count?.rides || 0) + (d._count?.deliveries || 0) + (d._count?.freightDeliveries || 0) + (d._count?.driverHirings || 0);
    const ratings = [...d.rideRatings, ...d.deliveryRatings, ...d.freightRatings, ...d.hiringRatings].map(r => r.rating);
    const averageRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
    return {
      id: d.id,
      fullName: [d.user?.firstName, d.user?.lastName].filter(Boolean).join(" "),
      email: d.user?.email,
      totalTrips,
      averageRating: parseFloat(averageRating.toFixed(2)),
      completionRate: 100, // Placeholder as completion tracking per driver requires joining history
    };
  })
    .sort((a, b) => b.totalTrips - a.totalTrips)
    .slice(0, 5);

  // Role Distribution
  const roleDistribution = [
    { role: "USER", total: totalUsers },
    { role: "DRIVER", total: totalDrivers },
  ];

  // Monthly Growth (last 6 months)
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const growthMap: Record<string, number> = {};
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    growthMap[monthNames[d.getMonth()]] = 0;
  }
  users.forEach(u => {
    const m = monthNames[new Date(u.createdAt).getMonth()];
    if (growthMap[m] !== undefined) growthMap[m]++;
  });
  const monthlyUserGrowth = Object.entries(growthMap).map(([month, users]) => ({ month, users }));

  return {
    reports: {
      totalUsers,
      totalDrivers,
      activeUsers,
      inactiveUsers,
      verifiedDrivers,
      newUsersThisMonth,
    },
    data: {
      topCustomers,
      topDrivers,
    },
    charts: {
      roleDistribution,
      monthlyUserGrowth,
    },
  };
};

const getFinancialReportsFromDB = async () => {
  const [rides, couriers, freights, hirings, carRents] = await Promise.all([
    prisma.ride.findMany({ where: { status: RideStatus.COMPLETED }, select: { finalPrice: true, createdAt: true, paymentStatus: true } }),
    prisma.courierDelivery.findMany({ where: { status: DeliveryStatus.COMPLETED }, select: { finalPrice: true, createdAt: true, paymentStatus: true } }),
    prisma.freightDelivery.findMany({ where: { status: FreightStatus.COMPLETED }, select: { finalPrice: true, createdAt: true, paymentStatus: true } }),
    prisma.driverHiring.findMany({ where: { requestStatus: HiringStatus.COMPLETED }, select: { finalPrice: true, createdAt: true, paymentStatus: true } }),
    prisma.carRent.findMany({ where: { requestStatus: CarRentStatus.COMPLETED }, select: { totalPrice: true, createdAt: true } }),
  ]);

  const allRevenueItems = [
    ...rides.map(r => ({ service: "Ride", revenue: r.finalPrice || 0, date: r.createdAt, isPaid: r.paymentStatus === "PAID" })),
    ...couriers.map(r => ({ service: "Courier", revenue: r.finalPrice || 0, date: r.createdAt, isPaid: r.paymentStatus === "PAID" })),
    ...freights.map(r => ({ service: "Freight", revenue: r.finalPrice || 0, date: r.createdAt, isPaid: r.paymentStatus === "PAID" })),
    ...hirings.map(r => ({ service: "Driver Hiring", revenue: r.finalPrice || 0, date: r.createdAt, isPaid: r.paymentStatus === "PAID" })),
    ...carRents.map(r => ({ service: "Car Rent", revenue: r.totalPrice || 0, date: r.createdAt, isPaid: true })), // Assuming completed car rent is paid
  ];

  const totalRevenue = allRevenueItems.reduce((sum, item) => sum + item.revenue, 0);
  const totalTransactions = allRevenueItems.length;
  const averageOrderValue = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;
  const completedPayments = allRevenueItems.filter(i => i.isPaid).length;
  const pendingPayments = totalTransactions - completedPayments;

  // Revenue by Service
  const serviceRevenueMap: Record<string, number> = { "Ride": 0, "Courier": 0, "Freight": 0, "Driver Hiring": 0, "Car Rent": 0 };
  allRevenueItems.forEach(i => serviceRevenueMap[i.service] += i.revenue);
  const revenueByService = Object.entries(serviceRevenueMap).map(([service, revenue]) => ({ service, revenue: parseFloat(revenue.toFixed(2)) }));
  
  const highestRevenueService = revenueByService.sort((a, b) => b.revenue - a.revenue)[0]?.service || "N/A";

  // Monthly Revenue (last 12 months)
  const now = new Date();
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const revMap: Record<string, number> = {};
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    revMap[monthNames[d.getMonth()]] = 0;
  }
  allRevenueItems.forEach(i => {
    const m = monthNames[new Date(i.date).getMonth()];
    if (revMap[m] !== undefined) revMap[m] += i.revenue;
  });
  const revenueAnalytics = Object.entries(revMap).map(([month, revenue]) => ({ month, revenue: parseFloat(revenue.toFixed(2)) }));

  const currentMonth = monthNames[now.getMonth()];
  const monthlyRevenue = revMap[currentMonth] || 0;

  return {
    reports: {
      totalRevenue: parseFloat(totalRevenue.toFixed(2)),
      monthlyRevenue: parseFloat(monthlyRevenue.toFixed(2)),
      totalTransactions,
      averageOrderValue: parseFloat(averageOrderValue.toFixed(2)),
      highestRevenueService,
      pendingPayments,
      completedPayments,
    },
    charts: {
      revenueAnalytics,
      revenueByService,
    },
  };
};

const updateCustomerIntoDB = async (id: string, payload: any) => {
  const user = await prisma.user.findUnique({
    where: { id, role: UserRole.USER },
  });

  if (!user) {
    throw new ApiError(httpStatus.NOT_FOUND, "Customer not found");
  }

  const result = await prisma.user.update({
    where: { id },
    data: payload,
  });

  return result;
};

const updateDriverIntoDB = async (id: string, payload: any) => {
  const { user: userData, ...driverData } = payload;

  const driver = await prisma.driver.findUnique({
    where: { id },
  });

  if (!driver) {
    throw new ApiError(httpStatus.NOT_FOUND, "Driver not found");
  }

  const result = await prisma.$transaction(async (tx) => {
    // Update user if user data is provided
    if (userData) {
      await tx.user.update({
        where: { id: driver.userId },
        data: userData,
      });
    }

    // Update driver
    const updatedDriver = await tx.driver.update({
      where: { id },
      include: { user: true },
      data: driverData,
    });

    return updatedDriver;
  });

  return result;
};

const createNotificationIntoDB = async (payload: any) => {
  const { receiverId, rideId, deliveryId, hiringId, freightId } = payload;

  // Validate receiver existence
  const receiver = await prisma.user.findUnique({
    where: { id: receiverId },
  });
  if (!receiver) {
    throw new ApiError(httpStatus.NOT_FOUND, "Receiver not found");
  }

  // Validate optional related entities
  if (rideId) {
    const ride = await prisma.ride.findUnique({ where: { id: rideId } });
    if (!ride) throw new ApiError(httpStatus.NOT_FOUND, "Ride not found");
  }
  if (deliveryId) {
    const delivery = await prisma.courierDelivery.findUnique({
      where: { id: deliveryId },
    });
    if (!delivery)
      throw new ApiError(httpStatus.NOT_FOUND, "Courier Delivery not found");
  }
  if (hiringId) {
    const hiring = await prisma.driverHiring.findUnique({
      where: { id: hiringId },
    });
    if (!hiring)
      throw new ApiError(httpStatus.NOT_FOUND, "Driver Hiring not found");
  }
  if (freightId) {
    const freight = await prisma.freightDelivery.findUnique({
      where: { id: freightId },
    });
    if (!freight)
      throw new ApiError(httpStatus.NOT_FOUND, "Freight Delivery not found");
  }

  const result = await prisma.notifications.create({
    data: payload,
  });

  return result;
};

const getAllNotificationsFromDB = async (query: Record<string, any>) => {
  const notificationQuery = new QueryBuilder<Prisma.NotificationsWhereInput>(
    prisma.notifications as any,
    query,
    {
      searchableFields: ["title", "body"],
      filterableFields: ["read", "receiverId", "senderId"],
    },
  )
    .search()
    .filter()
    .sort()
    .paginate();

  const result = await notificationQuery.execute();
  return result;
};

const updateNotificationIntoDB = async (id: string, payload: any) => {
  const notification = await prisma.notifications.findUnique({
    where: { id },
  });

  if (!notification) {
    throw new ApiError(httpStatus.NOT_FOUND, "Notification not found");
  }

  const result = await prisma.notifications.update({
    where: { id },
    data: payload,
  });

  return result;
};

export const AdminService = {
  getDashboardDataFromDB,
  getAllCustomersFromDB,
  getSingleCustomerFromDB,
  updateUserStatusIntoDB,
  updateCustomerIntoDB,
  getAllDriversFromDB,
  getSingleDriverFromDB,
  updateDriverIntoDB,
  getAllServicesFromDB,
  getSingleServiceFromDB,
  updateServiceIntoDB,
  deleteServiceFromDB,
  getServicePerformanceAnalyticsFromDB,
  getUserAnalyticsFromDB,
  getFinancialReportsFromDB,
  createNotificationIntoDB,
  getAllNotificationsFromDB,
  updateNotificationIntoDB,
};
