import { Request, Response } from "express"
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { DriverRegistrationService } from "./driverRegistration.service"
import ApiError from "../../../errors/ApiErrors"
import prisma from "../../../shared/prisma"
import { DriverRegistrationRole } from "@prisma/client"
import { uploadImageToSpaces } from "../../utils/uploadImage"

/**
 * Initialize driver registration
 * POST /driver-registration/initialize
 */
const initializeRegistration = catchAsync(
  async (req: Request, res: Response) => {
    const userId = req.user?.id

    if (!userId) {
      throw new ApiError(401, "Unauthorized")
    }

    const { registrationRole } = req.body

    // Validate role
    if (!Object.values(DriverRegistrationRole).includes(registrationRole)) {
      throw new ApiError(400, "Invalid registration role")
    }

    // Get or create driver profile
    let driver = await prisma.driver.findUnique({
      where: { userId },
    })

    if (!driver) {
      driver = await prisma.driver.create({
        data: { userId },
      })
    }

    const registration = await DriverRegistrationService.initializeRegistration(
      driver.id,
      registrationRole,
    )

    sendResponse(res, {
      statusCode: 201,
      message: "Registration initialized successfully",
      data: registration,
    })
  },
)

/**
 * Save personal information
 * POST /driver-registration/:registrationId/personal-info
 */
const savePersonalInfo = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id

  if (!userId) {
    throw new ApiError(401, "Unauthorized")
  }

  const { registrationId } = req.params
  const payload = req.body

  // Handle profileImage file upload to S3
  const uploadedFile = req.file as Express.Multer.File | undefined

  let profileImageUrl: string | undefined = payload.profileImage

  if (uploadedFile) {
    if (!uploadedFile.mimetype.startsWith("image/")) {
      throw new ApiError(400, "Only image files are accepted for profileImage")
    }
    profileImageUrl = await uploadImageToSpaces(uploadedFile)
  }

  const personalInfo = await DriverRegistrationService.savePersonalInfo(
    registrationId,
    userId,
    {
      ...payload,
      profileImage: profileImageUrl,
    },
  )

  sendResponse(res, {
    statusCode: 200,
    message: "Personal information saved successfully",
    data: personalInfo,
  })
})

/**
 * Save document verification
 * POST /driver-registration/:registrationId/document-verification
 */
const saveDocumentVerification = catchAsync(
  async (req: Request, res: Response) => {
    const { registrationId } = req.params
    const payload = req.body

    const documentVerification =
      await DriverRegistrationService.saveDocumentVerification(
        registrationId,
        payload,
      )

    sendResponse(res, {
      statusCode: 200,
      message: "Document verification saved successfully",
      data: documentVerification,
    })
  },
)

/**
 * Save driver's license
 * POST /driver-registration/:registrationId/driver-license
 */
const saveDriverLicense = catchAsync(async (req: Request, res: Response) => {
  const { registrationId } = req.params
  const payload = req.body

  const driverLicense = await DriverRegistrationService.saveDriverLicense(
    registrationId,
    payload,
  )

  sendResponse(res, {
    statusCode: 200,
    message: "Driver license saved successfully",
    data: driverLicense,
  })
})

/**
 * Save vehicle information
 * POST /driver-registration/:registrationId/vehicle-information
 */
const saveVehicleInformation = catchAsync(
  async (req: Request, res: Response) => {
    const { registrationId } = req.params
    const payload = req.body

    const vehicleInformation =
      await DriverRegistrationService.saveVehicleInformation(
        registrationId,
        payload,
      )

    sendResponse(res, {
      statusCode: 200,
      message: "Vehicle information saved successfully",
      data: vehicleInformation,
    })
  },
)

/**
 * Save vehicle documents
 * POST /driver-registration/:registrationId/vehicle-documents
 */
const saveVehicleDocuments = catchAsync(async (req: Request, res: Response) => {
  const { registrationId } = req.params
  const payload = req.body

  const vehicleDocuments = await DriverRegistrationService.saveVehicleDocuments(
    registrationId,
    payload,
  )

  sendResponse(res, {
    statusCode: 200,
    message: "Vehicle documents saved successfully",
    data: vehicleDocuments,
  })
})

/**
 * Get registration details
 * GET /driver-registration/:registrationId
 */
const getRegistrationDetails = catchAsync(
  async (req: Request, res: Response) => {
    const { registrationId } = req.params

    const registration =
      await DriverRegistrationService.getRegistrationDetails(registrationId)

    sendResponse(res, {
      statusCode: 200,
      message: "Registration details retrieved successfully",
      data: registration,
    })
  },
)

/**
 * Get my registration
 * GET /driver-registration/my-registration
 */
const getMyRegistration = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id

  if (!userId) {
    throw new ApiError(401, "Unauthorized")
  }

  const driver = await prisma.driver.findUnique({
    where: { userId },
  })

  if (!driver) {
    throw new ApiError(404, "Driver profile not found")
  }

  const registration =
    await DriverRegistrationService.getRegistrationByDriverId(driver.id)

  if (!registration) {
    throw new ApiError(404, "No registration found for this driver")
  }

  sendResponse(res, {
    statusCode: 200,
    message: "My registration retrieved successfully",
    data: registration,
  })
})

/**
 * Submit registration for approval
 * POST /driver-registration/:registrationId/submit
 */
const submitRegistration = catchAsync(async (req: Request, res: Response) => {
  const { registrationId } = req.params

  const registration =
    await DriverRegistrationService.submitRegistration(registrationId)

  sendResponse(res, {
    statusCode: 200,
    message: "Registration submitted successfully",
    data: registration,
  })
})

/**
 * Approve registration (Admin only)
 * PATCH /driver-registration/:registrationId/approve
 */
const approveRegistration = catchAsync(async (req: Request, res: Response) => {
  const { registrationId } = req.params

  const registration =
    await DriverRegistrationService.approveRegistration(registrationId)

  sendResponse(res, {
    statusCode: 200,
    message: "Registration approved successfully",
    data: registration,
  })
})

/**
 * Reject registration (Admin only)
 * PATCH /driver-registration/:registrationId/reject
 */
const rejectRegistration = catchAsync(async (req: Request, res: Response) => {
  const { registrationId } = req.params
  const { rejectionReason } = req.body

  if (!rejectionReason) {
    throw new ApiError(400, "Rejection reason is required")
  }

  const registration = await DriverRegistrationService.rejectRegistration(
    registrationId,
    rejectionReason,
  )

  sendResponse(res, {
    statusCode: 200,
    message: "Registration rejected successfully",
    data: registration,
  })
})

export const DriverRegistrationController = {
  initializeRegistration,
  savePersonalInfo,
  saveDocumentVerification,
  saveDriverLicense,
  saveVehicleInformation,
  saveVehicleDocuments,
  getRegistrationDetails,
  getMyRegistration,
  submitRegistration,
  approveRegistration,
  rejectRegistration,
}
