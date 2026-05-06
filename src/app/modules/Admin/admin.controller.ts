import { Request, Response } from 'express';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import httpStatus from 'http-status';
import { AdminService } from './admin.service';
import pick from '../../../shared/pick';

const getAllCustomers = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, ['searchTerm', 'status', 'role']);
  const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);

  const result = await AdminService.getAllCustomersFromDB(filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Customers retrieved successfully',
    meta: result.meta,
    data: result.data,
  });
});

const getEarningsSummary = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getEarningsSummaryFromDB();

  sendResponse(res, {
    statusCode: httpStatus.OK,

    message: 'Earnings summary retrieved successfully',
    data: result,
  });
});

const getEarningsTrend = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getEarningsTrendFromDB();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Earnings trend retrieved successfully',
    data: result,
  });
});

const getRevenueBreakdown = catchAsync(async (req: Request, res: Response) => {
  const result = await AdminService.getRevenueBreakdownFromDB();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Revenue breakdown retrieved successfully',
    data: result,
  });
});

const getTransactions = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, ['searchTerm']);
  const options = pick(req.query, ['limit', 'page', 'sortBy', 'sortOrder']);

  const result = await AdminService.getTransactionsFromDB(filters, options);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: 'Transactions retrieved successfully',
    meta: result.meta,
    data: result.data,
  });
});

export const AdminController = {
  getAllCustomers,
  getEarningsSummary,
  getEarningsTrend,
  getRevenueBreakdown,
  getTransactions,
};
