import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import httpStatus from 'http-status';
import { CarRentService } from './carRent.service';
import pick from '../../../shared/pick';
import { carRentFilterableFields } from './carRent.constants';
import { CarRentStatus } from '@prisma/client';

const applyCarRent = catchAsync(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const result = await CarRentService.applyCarRent(user.userId, req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Car rental application submitted successfully',
    data: result,
  });
});

const getAllCarRentals = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, carRentFilterableFields);
  const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
  const result = await CarRentService.getAllCarRentals(filters, options);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Car rentals fetched successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getMyCarRentals = catchAsync(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const filters = pick(req.query, carRentFilterableFields);
  filters.userId = user.userId;
  const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);
  const result = await CarRentService.getAllCarRentals(filters, options);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'My car rentals fetched successfully',
    meta: result.meta,
    data: result.data,
  });
});

const updateCarRentStatus = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { requestStatus } = req.body;
  const result = await CarRentService.updateCarRentStatus(id, requestStatus);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Car rental status updated successfully',
    data: result,
  });
});

const cancelCarRentByUser = catchAsync(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const { id } = req.params;
  const result = await CarRentService.cancelCarRentByUser(id, user.userId);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Car rental cancelled successfully',
    data: result,
  });
});

const adminCancelCarRent = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await CarRentService.updateCarRentStatus(id, CarRentStatus.CANCELLED);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Car rental cancelled by admin successfully',
    data: result,
  });
});

const createRating = catchAsync(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const result = await CarRentService.createRating(user.userId, req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Rating submitted successfully',
    data: result,
  });
});

export const CarRentController = {
  applyCarRent,
  getAllCarRentals,
  getMyCarRentals,
  updateCarRentStatus,
  cancelCarRentByUser,
  adminCancelCarRent,
  createRating,
};
