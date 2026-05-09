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

export const AdminController = {
  getDashboardData,
};
