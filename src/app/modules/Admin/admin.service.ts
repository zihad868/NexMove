import { Prisma, User, UserRole } from '@prisma/client';
import prisma from '../../../shared/prisma';
import { IPaginationOptions } from '../../../interfaces/paginations';
import { paginationHelper } from '../../../helpers/paginationHelper';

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
        { firstName: { contains: searchTerm, mode: 'insensitive' } },
        { middleName: { contains: searchTerm, mode: 'insensitive' } },
        { lastName: { contains: searchTerm, mode: 'insensitive' } },
        { email: { contains: searchTerm, mode: 'insensitive' } },
        { phoneNumber: { contains: searchTerm, mode: 'insensitive' } },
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
        : { createdAt: 'desc' },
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
      .join(' ');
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
      createdAt: 'asc',
    },
  });

  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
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
            firstName: { contains: searchTerm, mode: 'insensitive' },
          },
        },
        {
          user: {
            lastName: { contains: searchTerm, mode: 'insensitive' },
          },
        },
        {
          user: {
            email: { contains: searchTerm, mode: 'insensitive' },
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
        : { createdAt: 'desc' },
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
      ? [item.user.firstName, item.user.lastName].filter(Boolean).join(' ')
      : 'Unknown User';

    const userEmail = item.user?.email || 'N/A';

    return {
      bookingId: item.id,
      'user name': userName,
      vehicle: item.vehicle
        ? `${item.vehicle.carBrand} ${item.vehicle.carModel}`
        : 'N/A',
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

export const AdminService = {
  getAllCustomersFromDB,
  getEarningsSummaryFromDB,
  getEarningsTrendFromDB,
  getRevenueBreakdownFromDB,
  getTransactionsFromDB,
};
