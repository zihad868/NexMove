import { Request, Response } from "express"
import httpStatus from "http-status"
import catchAsync from "../../../shared/catchAsync"
import pick from "../../../shared/pick"
import sendResponse from "../../../shared/sendResponse"
import { CarRentalDashboardService } from "./carRentalDashboard.service"

const getReviews = catchAsync(async (req: Request, res: Response) => {
  const options = pick(req.query, ["limit", "page", "sortBy", "sortOrder"])
  const result = await CarRentalDashboardService.getReviewsFromDB(
    req.user.id,
    req.user.role,
    options,
  )

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Car rent reviews retrieved successfully",
    meta: result.meta,
    data: result.data,
  })
})

const getMyVehicles = catchAsync(async (req: Request, res: Response) => {
  const options = pick(req.query, ["limit", "page", "sortBy", "sortOrder"])
  const result = await CarRentalDashboardService.getMyVehiclesFromDB(
    req.user.id,
    req.user.role,
    options,
  )

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "My vehicles retrieved successfully",
    meta: result.meta,
    data: {
      stats: result.stats,
      vehicles: result.data,
    },
  })
})

const updateVehicleStatus = catchAsync(async (req: Request, res: Response) => {
  const { vehicleId } = req.params
  const result = await CarRentalDashboardService.updateVehicleStatusIntoDB(
    req.user.id,
    req.user.role,
    vehicleId,
    req.body,
  )

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Vehicle status updated successfully",
    data: result,
  })
})

const getTopEarningVehicles = catchAsync(
  async (req: Request, res: Response) => {
    const result = await CarRentalDashboardService.getTopEarningVehiclesFromDB(
      req.user.id,
      req.user.role,
    )

    sendResponse(res, {
      statusCode: httpStatus.OK,
      message: "Top earning vehicles retrieved successfully",
      data: result,
    })
  },
)

const getBookings = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, [
    "bookingStatus",
    "vehicleHandoverStatus",
    "activeRentalStatus",
    "vehicleReturned",
    "inspectionStatus",
    "conpleteRentalStatus",
  ]);
  const options = pick(req.query, ["limit", "page", "sortBy", "sortOrder"])
  const result = await CarRentalDashboardService.getBookingsFromDB(
    req.user.id,
    req.user.role,
    filters,
    options,
  )

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Car rental bookings retrieved successfully",
    meta: result.meta,
    data: {
      activeRantal: result.activeRantal,
      pendinRantal: result.pendinRantal,
      toalEarningRental: result.toalEarningRental,
      cancelBoking: result.cancelBoking,
      bookings: result.data,
    },
  })
})

const updateBookingStatus = catchAsync(async (req: Request, res: Response) => {
  const { bookingId } = req.params
  const result = await CarRentalDashboardService.updateBookingStatusIntoDB(
    req.user.id,
    req.user.role,
    bookingId,
    req.body,
  )

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Booking status updated successfully",
    data: result,
  })
})

const replayReview = catchAsync(async (req: Request, res: Response) => {
  const { reviewId } = req.params
  const adminId = req.user.id

  const result = await CarRentalDashboardService.replayReviewIntoDB(
    reviewId,
    adminId,
    req.user.role,
    req.body,
  )

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Review replay sent successfully",
    data: result,
  })
})



// --------------

const getAllCustomers = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, ["searchTerm", "status", "role"]);
  const options = pick(req.query, ["limit", "page", "sortBy", "sortOrder"]);

  const result = await CarRentalDashboardService.getAllCustomersFromDB(
    filters,
    options,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Customers retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const getEarningsSummary = catchAsync(async (req: Request, res: Response) => {
  const result = await CarRentalDashboardService.getEarningsSummaryFromDB();

  sendResponse(res, {
    statusCode: httpStatus.OK,

    message: "Earnings summary retrieved successfully",
    data: result,
  });
});

const getEarningsTrend = catchAsync(async (req: Request, res: Response) => {
  const result = await CarRentalDashboardService.getEarningsTrendFromDB();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Earnings trend retrieved successfully",
    data: result,
  });
});

const getRevenueBreakdown = catchAsync(async (req: Request, res: Response) => {
  const result = await CarRentalDashboardService.getRevenueBreakdownFromDB();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Revenue breakdown retrieved successfully",
    data: result,
  });
});

const getTransactions = catchAsync(async (req: Request, res: Response) => {
  const filters = pick(req.query, ["searchTerm"]);
  const options = pick(req.query, ["limit", "page", "sortBy", "sortOrder"]);

  const result = await CarRentalDashboardService.getTransactionsFromDB(
    filters,
    options,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Transactions retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

export const CarRentalDashboardController = {
  getReviews,
  getMyVehicles,
  updateVehicleStatus,
  getTopEarningVehicles,
  getBookings,
  updateBookingStatus,
  replayReview,
  getAllCustomers,
  getEarningsSummary,
  getEarningsTrend,
  getRevenueBreakdown,
  getTransactions,
}
