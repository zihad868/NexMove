import { CarRent, CarRentStatus, Prisma } from '@prisma/client';
import prisma from '../../../shared/prisma';
import { IPaginationOptions } from '../../../interfaces/paginations';
import { ICarRentFilterRequest } from './carRent.interface';
import { carRentSearchableFields } from './carRent.constants';
import { paginationHelper } from '../../../helpers/paginationHelper';
import ApiError from '../../../errors/ApiErrors';
import httpStatus from 'http-status';

const applyCarRent = async (userId: string, data: CarRent): Promise<CarRent> => {
  if (!data.vehicleId) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Vehicle ID is required');
  }

  // Check if vehicle exists
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: data.vehicleId as string },
  });

  if (!vehicle) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Vehicle not found');
  }

  // Calculate duration in days
  const start = new Date(data.pickupDate);
  const end = new Date(data.returnDate);
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;

  // Calculate Base Price
  const basePrice = (vehicle.rentalperDay || 0) * diffDays;

  // Calculate Add-ons Price
  let addOnsPrice = 0;
  if (data.hasChildSeat) addOnsPrice += vehicle.childSeatPrice || 0;
  if (data.hasDashCam) addOnsPrice += vehicle.dashCamPrice || 0;
  if (data.hasCleaning) addOnsPrice += vehicle.cleaningFee || 0;
  if (data.hasPetFriendly) addOnsPrice += vehicle.petFriendlyFee || 0;

  const totalPrice = basePrice + addOnsPrice;

  // Create rental request
  const result = await prisma.carRent.create({
    data: {
      ...data,
      userId,
      basePrice,
      addOnsPrice,
      totalPrice,
      bookingStatus: CarRentStatus.PENDING,
    },
    include: {
      vehicle: true,
      user: true,
    },
  });
  return result;
};

const getAllCarRentals = async (
  filters: ICarRentFilterRequest,
  options: IPaginationOptions,
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options);
  const { searchTerm, filterType, ...filterData } = filters;
  const andConditions = [];

  if (searchTerm) {
    andConditions.push({
      OR: carRentSearchableFields.map((field) => ({
        [field]: {
          contains: searchTerm,
          mode: 'insensitive',
        },
      })),
    });
  }

  if (filterType) {
    const now = new Date();
    if (filterType === 'Ongoing') {
      andConditions.push({
        bookingStatus: CarRentStatus.ACCEPTED,
      });
    } else if (filterType === 'Upcoming') {
      andConditions.push({
        bookingStatus: { in: [CarRentStatus.PENDING] },
      });
    } else if (filterType === 'Past') {
      andConditions.push({
        OR: [
          { bookingStatus: { in: [CarRentStatus.CANCELLED, CarRentStatus.REJECTED, CarRentStatus.COMPLETED] } },
        ],
      });
    }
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
      vehicle: true,
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phoneNumber: true,
          profileImage: true,
        },
      },
    },
  });

  const total = await prisma.carRent.count({
    where: whereConditions,
  });

  return {
    meta: {
      total,
      page,
      limit,
    },
    data: result,
  };
};

const getSingleCarRent = async (id: string): Promise<CarRent | null> => {
  const result = await prisma.carRent.findUnique({
    where: {
      id,
    },
    include: {
      vehicle: true,
      user: true,
    },
  });
  return result;
};

const updateCarRentStatus = async (
  id: string,
  status: CarRentStatus,
  adminId?: string,
): Promise<CarRent | null> => {
  const isExist = await prisma.carRent.findUnique({
    where: { id },
  });

  if (!isExist) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Car rental request not found');
  }

  const result = await prisma.carRent.update({
    where: {
      id,
    },
    data: {
      bookingStatus: status,
    },
    include: {
      vehicle: true,
      user: true,
    },
  });

  return result;
};

const cancelCarRentByUser = async (
  id: string,
  userId: string,
): Promise<CarRent | null> => {
  const isExist = await prisma.carRent.findUnique({
    where: { id },
  });

  if (!isExist) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Car rental request not found');
  }

  if (isExist.userId !== userId) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Unauthorized to cancel this request');
  }

  if (isExist.bookingStatus !== CarRentStatus.PENDING) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Can only cancel pending requests');
  }

  const result = await prisma.carRent.update({
    where: {
      id,
    },
    data: {
      bookingStatus: CarRentStatus.CANCELLED,
    },
  });

  return result;
};

const createRating = async (userId: string, data: any) => {
  const { carRentId, rating, comment, tags } = data;

  // Check if car rent exists
  const carRent = await prisma.carRent.findUnique({
    where: { id: carRentId },
    include: { vehicle: true },
  });

  if (!carRent) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Car rental not found');
  }

  if (carRent.userId !== userId) {
    throw new ApiError(httpStatus.FORBIDDEN, 'Unauthorized to rate this rental');
  }

  // Check if already rated
  const isRated = await prisma.carRentRating.findUnique({
    where: { carRentId },
  });

  if (isRated) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'You have already rated this rental');
  }

  if (!carRent.vehicleId || !carRent.vehicle) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Vehicle not found for this rental');
  }

  const result = await prisma.carRentRating.create({
    data: {
      carRentId,
      userId,
      vehicleId: carRent.vehicleId as string,
      companyId: carRent.vehicle.companyId,
      rating,
      comment,
      tags,
    },
    include: {
      user: true,
      vehicle: true,
      company: true,
    },
  });

  return result;
};

export const CarRentService = {
  applyCarRent,
  getAllCarRentals,
  getSingleCarRent,
  updateCarRentStatus,
  cancelCarRentByUser,
  createRating,
};
