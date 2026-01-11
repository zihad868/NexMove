import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { DriverServices } from "./driver.service"

const createDriver = catchAsync(async (req, res) => {
  const driver = await DriverServices.createDriver(req.body)

  sendResponse(res, {
    statusCode: 201,
    message: "Driver created successfully",
    data: driver,
  })
})

const getAllDrivers = catchAsync(async (req, res) => {
  const drivers = await DriverServices.getAllDrivers()
  sendResponse(res, {
    statusCode: 200,
    message: "Drivers fetched successfully",
    data: drivers,
  })
})

const updateDriverLocation = catchAsync(async (req, res) => {
  console.log("updating driver location")
  await DriverServices.updateDriverLocation(req.body)
  sendResponse(res, {
    statusCode: 200,
    message: "Driver location updated successfully",
    data: null,
  })
})

export const DriverController = {
  createDriver,
  getAllDrivers,
  updateDriverLocation,
}
