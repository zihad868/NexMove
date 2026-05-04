import { CarRent, CarRentStatus, Prisma } from '@prisma/client';
import prisma from '../../../shared/prisma';
import { IPaginationOptions } from '../../../interfaces/paginations';
import { ICarRentFilterRequest } from './carRent.interface';
import { carRentSearchableFields } from './carRent.constants';
import { paginationHelper } from '../../../helpers/paginationHelper';
import ApiError from '../../../errors/ApiErrors';
import httpStatus from 'http-status';

const applyCarRent = async (userId: string, data: CarRent): Promise<CarRent> => {
  // Check if vehicle exists
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: data.vehicleId },
  });

  if (!vehicle) {
    throw new ApiError(httpStatus.NOT_FOUND, 'Vehicle not found');
  }

  // Create rental request
  const result = await prisma.carRent.create({
    data: {
      ...data,
      userId,
      requestStatus: CarRentStatus.PENDING,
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
  const { searchTerm, ...filterData } = filters;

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
      requestStatus: status,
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

  if (isExist.requestStatus !== CarRentStatus.PENDING) {
    throw new ApiError(httpStatus.BAD_REQUEST, 'Can only cancel pending requests');
  }

  const result = await prisma.carRent.update({
    where: {
      id,
    },
    data: {
      requestStatus: CarRentStatus.CANCELLED,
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
};
