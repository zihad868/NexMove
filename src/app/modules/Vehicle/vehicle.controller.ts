import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import httpStatus from 'http-status';
import { VehicleService } from './vehicle.service';
import pick from '../../../shared/pick';
import { vehicleFilterableFields } from './vehicle.constants';

import { uploadImageToSpaces } from '../../utils/uploadImage';

const createVehicle = catchAsync(async (req: Request, res: Response) => {
  const { ...vehicleData } = req.body;
  const files = req.files as
    | { [fieldname: string]: Express.Multer.File[] }
    | undefined;

  // Handle vehiclePictures
  if (files?.vehiclePictures) {
    const uploadedUrls = [];
    for (const file of files.vehiclePictures) {
      const url = await uploadImageToSpaces(file);
      uploadedUrls.push(url);
    }
    vehicleData.vehiclePictures = [
      ...(Array.isArray(vehicleData.vehiclePictures)
        ? vehicleData.vehiclePictures
        : []),
      ...uploadedUrls,
    ];
  }

  // Handle performancePictures
  if (files?.performancePictures) {
    const uploadedUrls = [];
    for (const file of files.performancePictures) {
      const url = await uploadImageToSpaces(file);
      uploadedUrls.push(url);
    }
    vehicleData.performancePictures = [
      ...(Array.isArray(vehicleData.performancePictures)
        ? vehicleData.performancePictures
        : []),
      ...uploadedUrls,
    ];
  }

  // Handle functionalityPictures
  if (files?.functionalityPictures) {
    const uploadedUrls = [];
    for (const file of files.functionalityPictures) {
      const url = await uploadImageToSpaces(file);
      uploadedUrls.push(url);
    }
    vehicleData.functionalityPictures = [
      ...(Array.isArray(vehicleData.functionalityPictures)
        ? vehicleData.functionalityPictures
        : []),
      ...uploadedUrls,
    ];
  }

  // Handle thumbnail if provided as a file
  if (files?.thumbnail) {
    const url = await uploadImageToSpaces(files.thumbnail[0]);
    vehicleData.thumbnail = url;
  }

  const userId = (req as any).user?.id;
  const result = await VehicleService.createVehicle(userId, vehicleData);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Vehicle created successfully',
    data: result,
  });
});

const getAllVehicles = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, vehicleFilterableFields);
  const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
  const result = await VehicleService.getAllVehicles(filters, options);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Vehicles fetched successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getSingleVehicle = catchAsync(async (req: Request, res: Response) => {
  const result = await VehicleService.getSingleVehicle(req.params.id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Vehicle fetched successfully',
    data: result,
  });
});

const updateVehicle = catchAsync(async (req: Request, res: Response) => {
  const { ...vehicleData } = req.body;
  const files = req.files as
    | { [fieldname: string]: Express.Multer.File[] }
    | undefined;

  // Handle vehiclePictures
  if (files?.vehiclePictures) {
    const uploadedUrls = [];
    for (const file of files.vehiclePictures) {
      const url = await uploadImageToSpaces(file);
      uploadedUrls.push(url);
    }
    vehicleData.vehiclePictures = [
      ...(Array.isArray(vehicleData.vehiclePictures)
        ? vehicleData.vehiclePictures
        : []),
      ...uploadedUrls,
    ];
  }

  // Handle performancePictures
  if (files?.performancePictures) {
    const uploadedUrls = [];
    for (const file of files.performancePictures) {
      const url = await uploadImageToSpaces(file);
      uploadedUrls.push(url);
    }
    vehicleData.performancePictures = [
      ...(Array.isArray(vehicleData.performancePictures)
        ? vehicleData.performancePictures
        : []),
      ...uploadedUrls,
    ];
  }

  // Handle functionalityPictures
  if (files?.functionalityPictures) {
    const uploadedUrls = [];
    for (const file of files.functionalityPictures) {
      const url = await uploadImageToSpaces(file);
      uploadedUrls.push(url);
    }
    vehicleData.functionalityPictures = [
      ...(Array.isArray(vehicleData.functionalityPictures)
        ? vehicleData.functionalityPictures
        : []),
      ...uploadedUrls,
    ];
  }

  // Handle thumbnail if provided as a file
  if (files?.thumbnail) {
    const url = await uploadImageToSpaces(files.thumbnail[0]);
    vehicleData.thumbnail = url;
  }

  const result = await VehicleService.updateVehicle(req.params.id, vehicleData);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Vehicle updated successfully',
    data: result,
  });
});

const deleteVehicle = catchAsync(async (req: Request, res: Response) => {
  const result = await VehicleService.deleteVehicle(req.params.id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Vehicle deleted successfully',
    data: result,
  });
});

export const VehicleController = {
  createVehicle,
  getAllVehicles,
  getSingleVehicle,
  updateVehicle,
  deleteVehicle,
};
