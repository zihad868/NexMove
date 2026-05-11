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

const getSingleCustomer = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await AdminService.getSingleCustomerFromDB(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Customer retrieved successfully",
    data: result,
  });
});

const updateUserStatus = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;
  const result = await AdminService.updateUserStatusIntoDB(id, status);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User status updated successfully",
    data: result,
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

const getSingleDriver = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await AdminService.getSingleDriverFromDB(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Driver retrieved successfully",
    data: result,
  });
});

const getAllServices = catchAsync(async (req: Request, res: Response) => {
  const { service } = req.body;
  const result = await AdminService.getAllServicesFromDB(service, req.query);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Services retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const getSingleService = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await AdminService.getSingleServiceFromDB(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Service retrieved successfully",
    data: result,
  });
});

const updateService = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await AdminService.updateServiceIntoDB(id, req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Service updated successfully",
    data: result,
  });
});

const deleteService = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await AdminService.deleteServiceFromDB(id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Service deleted successfully",
    data: result,
  });
});

const getServicePerformanceAnalytics = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getServicePerformanceAnalyticsFromDB();
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Service performance analytics retrieved successfully",
    data: result,
  });
});

const getUserAnalytics = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getUserAnalyticsFromDB();
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "User analytics retrieved successfully",
    data: result,
  });
});

const getFinancialReports = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getFinancialReportsFromDB();
  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Financial reports retrieved successfully",
    data: result,
  });
});

const updateCustomer = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await AdminService.updateCustomerIntoDB(id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Customer updated successfully",
    data: result,
  });
});

const updateDriver = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await AdminService.updateDriverIntoDB(id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Driver updated successfully",
    data: result,
  });
});

const createNotification = catchAsync(async (req: Request, res: Response) => {
  const user = (req as any).user;
  const result = await AdminService.createNotificationIntoDB({
    ...req.body,
    senderId: user?.id,
  });

  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    message: "Notification created successfully",
    data: result,
  });
});

const getAllNotifications = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getAllNotificationsFromDB(req.query);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Notifications retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const updateNotification = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await AdminService.updateNotificationIntoDB(id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Notification updated successfully",
    data: result,
  });
});

export const AdminController = {
  getDashboardData,
  getAllCustomers,
  getSingleCustomer,
  updateUserStatus,
  updateCustomer,
  getAllDrivers,
  getSingleDriver,
  updateDriver,
  getAllServices,
  getSingleService,
  updateService,
  deleteService,
  getServicePerformanceAnalytics,
  getUserAnalytics,
  getFinancialReports,
  createNotification,
  getAllNotifications,
  updateNotification,
};
