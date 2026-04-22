import { Artisan, ArtisanAvailability } from "@prisma/client";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";
import {
  ICreateArtisanRequest,
  IUpdateArtisanRequest,
  ICreateArtisanAvailabilityRequest,
  IUpdateArtisanAvailabilityRequest,
} from "./artisan.interface";

/**
 * Create or update an artisan profile (upsert by registrationId)
 */
const createArtisan = async (
  payload: ICreateArtisanRequest,
): Promise<Artisan> => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: payload.registrationId },
  });

  if (!registration) {
    throw new ApiError(404, "Driver registration not found");
  }

  const { registrationId, craft, teamSize } = payload;

  const artisan = await prisma.artisan.upsert({
    where: { registrationId },
    create: { registrationId, craft, teamSize },
    update: { craft, teamSize },
  });

  return artisan;
};

/**
 * Get all artisans with pagination
 */
export const getAllArtisans = async (query: any) => {
  const { page = 1, limit = 10, craft, available } = query;

  const skip = (Number(page) - 1) * Number(limit);
  const take = Number(limit);

  const whereConditions: any = {};

  if (craft) {
    whereConditions.craft = {
      contains: craft,
      mode: "insensitive",
    };
  }

  let artisans;

  if (available === "true") {
    artisans = await prisma.artisan.findMany({
      where: {
        ...whereConditions,
        availabilities: {
          some: {
            available: true,
          },
        },
      },
      skip,
      take,
      include: {
        availabilities: true,
        registration: {
          include: {
            driver: {
              include: {
                user: true,
              },
            },
          },
        },
      },
    });
  } else {
    artisans = await prisma.artisan.findMany({
      where: whereConditions,
      skip,
      take,
      include: {
        availabilities: true,
        registration: {
          include: {
            driver: {
              include: {
                user: true,
              },
            },
          },
        },
      },
    });
  }

  const totalCount = await prisma.artisan.count({
    where: whereConditions,
  });

  return {
    meta: {
      page: Number(page),
      limit: Number(limit),
      totalCount,
      totalPages: Math.ceil(totalCount / Number(limit)),
    },
    data: artisans,
  };
};

/**
 * Get single artisan by ID
 */
const getSingleArtisan = async (
  id: string,
): Promise<Artisan & { availabilities: ArtisanAvailability[] }> => {
  const artisan = await prisma.artisan.findUnique({
    where: { id },
    include: {
      availabilities: true,
      registration: {
        include: {
          driver: {
            include: {
              user: true,
            },
          },
        },
      },
    },
  });

  if (!artisan) {
    throw new ApiError(404, "Artisan not found");
  }

  return artisan;
};

/**
 * Update artisan profile
 */
const updateArtisan = async (
  id: string,
  payload: IUpdateArtisanRequest,
): Promise<Artisan> => {
  const artisan = await prisma.artisan.findUnique({
    where: { id },
  });

  if (!artisan) {
    throw new ApiError(404, "Artisan not found");
  }

  const updatedArtisan = await prisma.artisan.update({
    where: { id },
    data: payload,
    include: {
      availabilities: true,
      registration: {
        include: {
          driver: {
            include: {
              user: true,
            },
          },
        },
      },
    },
  });

  return updatedArtisan;
};

/**
 * Delete artisan profile
 */
const deleteArtisan = async (id: string): Promise<Artisan> => {
  const artisan = await prisma.artisan.findUnique({
    where: { id },
  });

  if (!artisan) {
    throw new ApiError(404, "Artisan not found");
  }

  await prisma.artisanAvailability.deleteMany({
    where: { artisanId: id },
  });

  const deletedArtisan = await prisma.artisan.delete({
    where: { id },
  });

  return deletedArtisan;
};

/**
 * Get artisan by registration ID
 */
const getArtisanByRegistrationId = async (registrationId: string) => {
  const artisan = await prisma.artisan.findUnique({
    where: { registrationId },
    include: {
      availabilities: true,
      registration: {
        include: {
          driver: {
            include: {
              user: true,
            },
          },
        },
      },
    },
  });

  if (!artisan) {
    throw new ApiError(404, "Artisan not found");
  }

  return artisan;
};

/**
 * Create artisan availability
 */
const createArtisanAvailability = async (
  payload: ICreateArtisanAvailabilityRequest,
): Promise<ArtisanAvailability> => {
  const artisan = await prisma.artisan.findUnique({
    where: { id: payload.artisanId },
  });

  if (!artisan) {
    throw new ApiError(404, "Artisan not found");
  }

  const availability = await prisma.artisanAvailability.create({
    data: payload,
  });

  return availability;
};

/**
 * Get artisan availabilities
 */
const getArtisanAvailabilities = async (
  artisanId: string,
): Promise<ArtisanAvailability[]> => {
  const artisan = await prisma.artisan.findUnique({
    where: { id: artisanId },
  });

  if (!artisan) {
    throw new ApiError(404, "Artisan not found");
  }

  const availabilities = await prisma.artisanAvailability.findMany({
    where: { artisanId },
  });

  return availabilities;
};

/**
 * Update artisan availability for a specific day
 */
const updateArtisanAvailability = async (
  artisanId: string,
  day: string,
  payload: IUpdateArtisanAvailabilityRequest,
): Promise<ArtisanAvailability> => {
  const existing = await prisma.artisanAvailability.findFirst({
    where: { artisanId, day },
  });

  if (!existing) {
    throw new ApiError(404, "Availability not found for this day");
  }

  const updated = await prisma.artisanAvailability.update({
    where: { id: existing.id },
    data: payload,
  });

  return updated;
};

/**
 * Delete artisan availability for a specific day
 */
const deleteArtisanAvailability = async (
  artisanId: string,
  day: string,
): Promise<ArtisanAvailability> => {
  const existing = await prisma.artisanAvailability.findFirst({
    where: { artisanId, day },
  });

  if (!existing) {
    throw new ApiError(404, "Availability not found for this day");
  }

  const deleted = await prisma.artisanAvailability.delete({
    where: { id: existing.id },
  });

  return deleted;
};

export const ArtisanServices = {
  createArtisan,
  getAllArtisans,
  getSingleArtisan,
  getArtisanByRegistrationId,
  updateArtisan,
  deleteArtisan,
  createArtisanAvailability,
  getArtisanAvailabilities,
  updateArtisanAvailability,
  deleteArtisanAvailability,
};
