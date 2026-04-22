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
    craft: z.string().min(1, "Craft is required"),
    teamSize: z.number().int().min(1).optional(),
  }),
});

const updateArtisanSchema = z.object({
  body: z.object({
    craft: z.string().min(1).optional(),
    teamSize: z.number().int().min(1).optional(),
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
 * GET /artisan
 * Get all artisans with pagination and filters
 * Query params: page, limit, craft, available
 */
router.get("/", ArtisanController.getAllArtisans);

/**
 * GET /artisan/:id
 * Get single artisan by ID
 */
router.get("/:id", ArtisanController.getSingleArtisan);

/**
 * GET /artisan/registration/:registrationId
 * Get artisan by registration ID
 */
router.get(
  "/registration/:registrationId",
  ArtisanController.getArtisanByRegistrationId,
);

/**
 * PATCH /artisan/:id
 * Update artisan profile
 */
router.patch(
  "/:id",
  authMiddleware(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(updateArtisanSchema),
  ArtisanController.updateArtisan,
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
  authMiddleware(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.DRIVER),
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
  authMiddleware(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.DRIVER),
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
