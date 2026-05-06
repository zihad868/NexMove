import { Request, Response } from "express"
import httpStatus from "http-status"
import catchAsync from "../../../shared/catchAsync"
import pick from "../../../shared/pick"
import sendResponse from "../../../shared/sendResponse"
import { CarRentalDashboardService } from "./carRentalDashboard.service"

const getReviews = catchAsync(async (req: Request, res: Response) => {
  const options = pick(req.query, ["limit", "page", "sortBy", "sortOrder"])
  const result = await CarRentalDashboardService.getReviewsFromDB(options)

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Car rent reviews retrieved successfully",
    meta: result.meta,
    data: result.data,
  })
})

const replayReview = catchAsync(async (req: Request, res: Response) => {
  const { reviewId } = req.params
  const adminId = req.user.id

  const result = await CarRentalDashboardService.replayReviewIntoDB(
    reviewId,
    adminId,
    req.body,
  )

  sendResponse(res, {
    statusCode: httpStatus.OK,
    message: "Review replay sent successfully",
    data: result,
  })
})

export const CarRentalDashboardController = {
  getReviews,
  replayReview,
}
