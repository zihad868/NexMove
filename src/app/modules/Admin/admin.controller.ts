import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { AdminService } from "./admin.service";

const getDashboardData = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getDashboardDataFromDB();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Dashboard data retrieved successfully",
    data: result,
  });
});

const getAllCustomers = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getAllCustomersFromDB(req.query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Customers retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const getAllDrivers = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getAllDriversFromDB(req.query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Drivers retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

export const AdminController = {
  getDashboardData,
  getAllCustomers,
  getAllDrivers,
};
