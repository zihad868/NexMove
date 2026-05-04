import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import httpStatus from 'http-status';
import { VehicleService } from './vehicle.service';
import pick from '../../../shared/pick';
import { vehicleFilterableFields } from './vehicle.constants';

const createVehicle = catchAsync(async (req: Request, res: Response) => {
  const result = await VehicleService.createVehicle(req.body);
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
  const result = await VehicleService.updateVehicle(req.params.id, req.body);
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
