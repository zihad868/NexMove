import {
  CarRentStatus,
  DeliveryStatus,
  FreightStatus,
  HiringStatus,
  RideStatus,
} from "@prisma/client";
import prisma from "../../../shared/prisma";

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

export const AdminService = {
  getDashboardDataFromDB,
};
