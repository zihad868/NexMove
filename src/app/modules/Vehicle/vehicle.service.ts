import { Prisma, Vehicle } from '@prisma/client';
import ApiError from '../../../errors/ApiErrors';
import httpStatus from 'http-status';
import prisma from '../../../shared/prisma';
import { IPaginationOptions } from '../../../interfaces/paginations';
import { IVehicleFilterRequest } from './vehicle.interface';
import { vehicleSearchableFields } from './vehicle.constants';
import { paginationHelper } from '../../../helpers/paginationHelper';

const createVehicle = async (
  userId: string,
  data: Omit<Vehicle, 'id' | 'companyId' | 'createdAt' | 'updatedAt' | 'avalibilityStatus'>,
): Promise<Vehicle> => {
  // Look up the company that belongs to the authenticated user
  const cleanUserId = userId.trim()
  const company = await prisma.company.findUnique({
    where: { userId: cleanUserId },
  });

  if (!company) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      'No company found for this user. Please register a company first.',
    );
  }

  const result = await prisma.vehicle.create({
    data: {
      ...data,
      companyId: company.id,
    },
  });
  return result;
};

const getAllVehicles = async (
  filters: IVehicleFilterRequest,
  options: IPaginationOptions,
) => {
  const { limit, page, skip } = paginationHelper.calculatePagination(options);
  const { searchTerm, ...filterData } = filters;

  const andConditions = [];

  if (searchTerm) {
    andConditions.push({
      OR: vehicleSearchableFields.map((field) => ({
        [field]: {
          contains: searchTerm,
          mode: 'insensitive',
        },
      })),
    });
  }

  if (Object.keys(filterData).length > 0) {
    andConditions.push({
      AND: Object.keys(filterData).map((key) => {
        if (key === 'avalibilityStatus') {
          return {
            [key]: filterData[key as keyof typeof filterData] === 'true',
          };
        }
        return {
          [key]: {
            equals: filterData[key as keyof typeof filterData],
          },
        };
      }),
    });
  }

  const whereConditions: Prisma.VehicleWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const result = await prisma.vehicle.findMany({
    where: whereConditions,
    skip,
    take: limit,
    orderBy:
      options.sortBy && options.sortOrder
        ? { [options.sortBy]: options.sortOrder }
        : { createdAt: 'desc' },
  });

  const total = await prisma.vehicle.count({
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

const getSingleVehicle = async (id: string): Promise<any | null> => {
  const cleanId = id.trim();
  const vehicle = await prisma.vehicle.findUnique({
    where: {
      id: cleanId,
    },
    include: {
      company: {
        include: {
          ratings: {
            orderBy: {
              createdAt: 'desc',
            },
            take: 3,
            include: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  profileImage: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!vehicle) return null;

  // Calculate average rating for the company
  const aggregateResult = await prisma.carRentRating.aggregate({
    where: {
      companyId: vehicle.companyId,
    },
    _avg: {
      rating: true,
    },
    _count: {
      rating: true,
    },
  });

  return {
    ...vehicle,
    company: {
      ...vehicle?.company,
      avgRating: aggregateResult._avg.rating || 0,
      totalRatings: aggregateResult._count.rating,
    },
  };
};

const updateVehicle = async (
  id: string,
  payload: Partial<Vehicle>,
): Promise<Vehicle | null> => {
  const cleanId = id.trim();
  const result = await prisma.vehicle.update({
    where: {
      id: cleanId,
    },
    data: payload,
  });
  return result;
};

const deleteVehicle = async (id: string): Promise<Vehicle | null> => {
  const cleanId = id.trim();
  const result = await prisma.vehicle.delete({
    where: {
      id: cleanId,
    },
  });
  return result;
};

export const VehicleService = {
  createVehicle,
  getAllVehicles,
  getSingleVehicle,
  updateVehicle,
  deleteVehicle,
};
