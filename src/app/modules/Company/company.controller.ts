import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { CompanyService } from "./company.service";

const registerCompany = catchAsync(async (req: Request, res: Response) => {
  const result = await CompanyService.registerCompany(req.body);
  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Company registered successfully! Please verify your email via OTP.",
    data: result,
  });
});

const getMyCompany = catchAsync(async (req: Request & { user?: any }, res: Response) => {
  const userId = req.user.id;
  const result = await CompanyService.getMyCompany(userId);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Company information retrieved successfully!",
    data: result,
  });
});

export const CompanyController = {
  registerCompany,
  getMyCompany,
};
