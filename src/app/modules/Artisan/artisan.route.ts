import express from "express";
import authMiddleware from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { ArtisanController } from "./artisan.controller";

const router = express.Router();

// ============ VALIDATION SCHEMAS ============

const createArtisanSchema = z.object({
  body: z.object({
    registrationId: z.string(),
    craftId: z.string().min(1, "Craft is required"),
    teamSize: z.string(),
    businessName: z.string().optional(),
    businessEmail: z.string().email().optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
    address: z.string().optional(),
    paymentType: z.string().optional(),
    paymentMethod: z.string().optional(),
  }),
});

const updateArtisanSchema = z.object({
  body: z.object({
    craftId: z.string().min(1).optional(),
    teamSize: z.string().optional(),
    businessName: z.string().optional(),
    businessEmail: z.string().email().optional(),
    lat: z.number().optional(),
    lng: z.number().optional(),
    address: z.string().optional(),
    paymentType: z.string().optional(),
    paymentMethod: z.string().optional(),
  }),
});

const createAvailabilitySchema = z.object({
  body: z.object({
    artisanId: z.string(),
    day: z.string().min(1, "Day is required"),
    openingHour: z.string().optional(),
    closingHour: z.string().optional(),
    available: z.boolean().optional(),
  }),
});

const updateAvailabilitySchema = z.object({
  body: z.object({
    openingHour: z.string().optional(),
    closingHour: z.string().optional(),
    available: z.boolean().optional(),
  }),
});

const searchArtisanSchema = z.object({
  query: z.object({
    craftId: z.string().min(1, "craftId is required"),
    lat: z.string().min(1, "lat is required"),
    lng: z.string().min(1, "lng is required"),
  }),
});

// ============ ARTISAN ROUTES ============

/**
 * POST /artisan
 * Create a new artisan profile
 */
router.post(
  "/",
  authMiddleware(),
  validateRequest(createArtisanSchema),
  ArtisanController.createArtisan,
);

/**
 * GET /artisan/search
 * Find artisans by craftId and location (lat, lng)
 */
router.get(
  "/search",
  validateRequest(searchArtisanSchema),
  ArtisanController.findArtisans,
);



/**
 * GET /artisan/registration/:registrationId
 * Get artisan by registration ID
 */
router.get(
  "/registration/:registrationId",
  ArtisanController.getArtisanByRegistrationId,
);

/**
 * GET /artisan/my-profile
 * Get current user's artisan profile
 */
router.get(
  "/my-profile",
  authMiddleware(),
  ArtisanController.getMyArtisanProfile,
);

/**
 * PATCH /artisan/update-profile
 * Update current user's artisan profile
 */
router.patch(
  "/update-profile",
  authMiddleware(),
  validateRequest(updateArtisanSchema),
  ArtisanController.updateMyArtisanProfile,
);

/**
 * GET /artisan/:id
 * Get single artisan by ID
 */
router.get(
  "/view-artisan/:id",
  ArtisanController.getSingleArtisan,
);


/**
 * DELETE /artisan/:id
 * Delete artisan profile
 */
router.delete(
  "/:id",
  authMiddleware(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  ArtisanController.deleteArtisan,
);

// ============ ARTISAN AVAILABILITY ROUTES ============

/**
 * POST /artisan/availability
 * Create artisan availability
 */
router.post(
  "/availability",
  authMiddleware(),
  validateRequest(createAvailabilitySchema),
  ArtisanController.createArtisanAvailability,
);

/**
 * GET /artisan/:artisanId/availability
 * Get artisan availabilities
 */
router.get(
  "/:artisanId/availability",
  ArtisanController.getArtisanAvailabilities,
);

/**
 * PATCH /artisan/:artisanId/availability/:day
 * Update artisan availability for a specific day
 */
router.patch(
  "/:artisanId/availability/:day",
  authMiddleware(),
  validateRequest(updateAvailabilitySchema),
  ArtisanController.updateArtisanAvailability,
);

/**
 * DELETE /artisan/:artisanId/availability/:day
 * Delete artisan availability for a specific day
 */
router.delete(
  "/:artisanId/availability/:day",
  authMiddleware(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.DRIVER),
  ArtisanController.deleteArtisanAvailability,
);

export const ArtisanRoutes = router;
