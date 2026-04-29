import { Artisan, ArtisanAvailability } from "@prisma/client";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../shared/prisma";
import {
  ICreateArtisanRequest,
  IUpdateArtisanRequest,
  ICreateArtisanAvailabilityRequest,
  IUpdateArtisanAvailabilityRequest,
} from "./artisan.interface";
import httpStatus from "http-status";

// ─── Haversine helper ───────────────────────────────────────────────────────
const haversineDistanceKm = (
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number => {
  const R = 6371; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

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

  const {
    registrationId,
    craftId,
    teamSize,
    businessName,
    businessEmail,
    lat,
    lng,
    address,
    paymentType,
    paymentMethod,
  } = payload;

  const artisan = await prisma.artisan.upsert({
    where: { registrationId },
    create: {
      registrationId,
      craftId,
      teamSize,
      businessName,
      businessEmail,
      lat,
      lng,
      address,
      paymentType,
      paymentMethod,
    },
    update: {
      craftId,
      teamSize,
      businessName,
      businessEmail,
      lat,
      lng,
      address,
      paymentType,
      paymentMethod,
    },
  });

  return artisan;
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
 * Get artisan by ID and increment view count
 * NOTE: MongoDB via Prisma does not support the `increment` operator,
 * so we manually read the current count and write count + 1.
 */
const getSingleArtisan = async (id: string) => {
  const artisan = await prisma.artisan.findUnique({
    where: { id },
  });

  if (!artisan) {
    throw new ApiError(httpStatus.NOT_FOUND, "Artisan not found");
  }

  const newViewCount = (artisan.viewCount ?? 0) + 1;

  await prisma.artisan.update({
    where: { id },
    data: { viewCount: newViewCount },
  });
};

/**
 * Get artisan by registration ID and increment view count
 */
const getArtisanByRegistrationId = async (registrationId: string) => {
  const artisan = await prisma.artisan.update({
    where: { registrationId },
    data: {
      viewCount: {
        increment: 1,
      },
    },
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
 * Get current user's artisan profile
 */
const getMyArtisanProfile = async (userId: string) => {
  const artisan = await prisma.artisan.findFirst({
    where: {
      registration: {
        driver: {
          userId,
        },
      },
    },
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
    throw new ApiError(404, "Artisan profile not found for this user");
  }

  return artisan;
};

/**
 * Update current user's artisan profile
 */
const updateMyArtisanProfile = async (
  userId: string,
  payload: IUpdateArtisanRequest,
): Promise<Artisan> => {
  const artisan = await prisma.artisan.findFirst({
    where: {
      registration: {
        driver: {
          userId,
        },
      },
    },
  });

  if (!artisan) {
    throw new ApiError(404, "Artisan profile not found for this user");
  }

  const updatedArtisan = await prisma.artisan.update({
    where: { id: artisan.id },
    data: payload,
  });

  return updatedArtisan;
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

  const availability = await prisma.artisanAvailability.upsert({
    where: {
      artisanId_day: {
        artisanId: payload.artisanId,
        day: payload.day,
      },
    },
    create: payload,
    update: payload,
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

/**
 * Find artisans by craftId within a 50 km radius
 */
const findArtisans = async (
  craftId: string,
  lat: number,
  lng: number,
  radiusKm = 500,
) => {
  // Verify the craft exists
  const craft = await prisma.craft.findUnique({ where: { id: craftId } });
  if (!craft) {
    throw new ApiError(404, "Craft not found");
  }

  // Fetch all artisans for this craft with full profile data
  const artisans = await prisma.artisan.findMany({
    where: { craftId },
    include: {
      craft: true,
      availabilities: true,
      registration: {
        include: {
          driver: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  middleName: true,
                  lastName: true,
                  email: true,
                  phoneNumber: true,
                  profileImage: true,
                },
              },
            },
          },
        },
      },
    },
  });


  // Filter by radius using Haversine and attach distance
  const nearby = artisans
    .filter((a) => a.lat !== null && a.lng !== null)
    .map((a) => ({
      ...a,
      distanceKm: parseFloat(
        haversineDistanceKm(lat, lng, a.lat!, a.lng!).toFixed(2),
      ),
    }))
    .filter((a) => a.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return { artisans: nearby };
};

export const ArtisanServices = {
  createArtisan,
  getArtisanByRegistrationId,
  getSingleArtisan,
  getMyArtisanProfile,
  deleteArtisan,
  createArtisanAvailability,
  getArtisanAvailabilities,
  updateArtisanAvailability,
  deleteArtisanAvailability,
  findArtisans,
  updateMyArtisanProfile,
};
