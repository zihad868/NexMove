import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { ArtisanServices } from "./artisan.service";

/**
 * POST /artisan
 * Create a new artisan profile
 */
export const createArtisan = catchAsync(async (req: Request, res: Response) => {
  const artisan = await ArtisanServices.createArtisan(req.body);

  sendResponse(res, {
    statusCode: 201,
    message: "Artisan profile created successfully",
    data: artisan,
  });
});




/**
 * GET /artisan/registration/:registrationId
 * Get artisan by registration ID
 */
export const getArtisanByRegistrationId = catchAsync(
  async (req: Request, res: Response) => {
    const artisan = await ArtisanServices.getArtisanByRegistrationId(
      req.params.registrationId,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Artisan retrieved successfully",
      data: artisan,
    });
  },
);


/**
 * DELETE /artisan/:id
 * Delete artisan profile
 */
export const deleteArtisan = catchAsync(async (req: Request, res: Response) => {
  const artisan = await ArtisanServices.deleteArtisan(req.params.id);

  sendResponse(res, {
    statusCode: 200,
    message: "Artisan profile deleted successfully",
    data: artisan,
  });
});

/**
 * POST /artisan/availability
 * Create artisan availability
 */
export const createArtisanAvailability = catchAsync(
  async (req: Request, res: Response) => {
    const availability = await ArtisanServices.createArtisanAvailability(req.body);

    sendResponse(res, {
      statusCode: 201,
      message: "Artisan availability created successfully",
      data: availability,
    });
  },
);

/**
 * GET /artisan/:artisanId/availability
 * Get artisan availabilities
 */
export const getArtisanAvailabilities = catchAsync(
  async (req: Request, res: Response) => {
    const availabilities = await ArtisanServices.getArtisanAvailabilities(
      req.params.artisanId,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Artisan availabilities retrieved successfully",
      data: availabilities,
    });
  },
);

/**
 * PATCH /artisan/:artisanId/availability/:day
 * Update artisan availability for a specific day
 */
export const updateArtisanAvailability = catchAsync(
  async (req: Request, res: Response) => {
    const availability = await ArtisanServices.updateArtisanAvailability(
      req.params.artisanId,
      req.params.day,
      req.body,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Artisan availability updated successfully",
      data: availability,
    });
  },
);

/**
 * DELETE /artisan/:artisanId/availability/:day
 * Delete artisan availability for a specific day
 */
export const deleteArtisanAvailability = catchAsync(
  async (req: Request, res: Response) => {
    const availability = await ArtisanServices.deleteArtisanAvailability(
      req.params.artisanId,
      req.params.day,
    );

    sendResponse(res, {
      statusCode: 200,
      message: "Artisan availability deleted successfully",
      data: availability,
    });
  },
);

export const ArtisanController = {
  createArtisan,
  getArtisanByRegistrationId,
  deleteArtisan,
  createArtisanAvailability,
  getArtisanAvailabilities,
  updateArtisanAvailability,
  deleteArtisanAvailability,
};