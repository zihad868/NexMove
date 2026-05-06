import { Router, Request, Response, NextFunction } from "express"
import { DriverRegistrationController } from "./driverRegistration.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"
import { upload } from "../../utils/multer"

const router = Router()

const parseBody = (req: Request, res: Response, next: NextFunction) => {
  if (req.body.data && typeof req.body.data === "string") {
    try {
      const parsedData = JSON.parse(req.body.data)
      req.body = { ...req.body, ...parsedData }
      delete req.body.data
    } catch (err) {
      // Ignore parse errors
    }
  } else if (req.body.body && typeof req.body.body === "string") {
    try {
      const parsedData = JSON.parse(req.body.body)
      req.body = { ...req.body, ...parsedData }
      delete req.body.body
    } catch (err) {
      // Ignore parse errors
    }
  }
  next()
}

// Initialize registration (User/Driver)
router.post(
  "/initialize",
  auth(UserRole.USER, UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  DriverRegistrationController.initializeRegistration,
)

// Get my registration (User/Driver)
router.get(
  "/my-registration",
  auth(UserRole.USER, UserRole.USER),
  DriverRegistrationController.getMyRegistration,
)

// Save personal information (User/Driver)
router.post(
  "/:registrationId/personal-info",
  auth(UserRole.USER, UserRole.USER),
  upload.single("profileImage"),
  parseBody,
  DriverRegistrationController.savePersonalInfo,
)

// Save document verification (User/Driver)
router.post(
  "/:registrationId/document-verification",
  auth(UserRole.USER, UserRole.USER),
  upload.fields([
    { name: "passportPhotoUrl", maxCount: 1 },
    { name: "idCardFrontUrl", maxCount: 1 },
    { name: "idCardBackUrl", maxCount: 1 },
  ]),
  parseBody,
  DriverRegistrationController.saveDocumentVerification,
)

// Save driver's license (User/Driver)
router.post(
  "/:registrationId/driver-license",
  auth(UserRole.USER, UserRole.USER),
  upload.fields([
    { name: "licensePhotoUrl", maxCount: 1 },
    { name: "selfiePhotoUrl", maxCount: 1 },
  ]),
  parseBody,
  DriverRegistrationController.saveDriverLicense,
)

// Save vehicle information (User/Driver)
router.post(
  "/:registrationId/vehicle-information",
  auth(UserRole.USER, UserRole.USER),
  upload.array("vehiclePhotos", 10),
  parseBody,
  DriverRegistrationController.saveVehicleInformation,
)

// Save vehicle documents (User/Driver)
router.post(
  "/:registrationId/vehicle-documents",
  auth(UserRole.USER, UserRole.USER),
  upload.fields([
    { name: "vehicleRegistrationUrl", maxCount: 1 },
    { name: "roadworthinessCertUrl", maxCount: 1 },
  ]),
  parseBody,
  DriverRegistrationController.saveVehicleDocuments,
)

// Bank accounts
router.post(
  "/:registrationId/bank-account",
  auth(UserRole.USER, UserRole.USER),
  DriverRegistrationController.saveBankAccount,
)

router.patch(
  "/bank-account/:bankAccountId",
  auth(UserRole.USER, UserRole.USER),
  DriverRegistrationController.updateBankAccount,
)

router.delete(
  "/bank-account/:bankAccountId",
  auth(UserRole.USER, UserRole.USER),
  DriverRegistrationController.deleteBankAccount,
)

// Submit registration for approval (User/Driver)
router.post(
  "/:registrationId/submit",
  auth(UserRole.USER, UserRole.USER),
  DriverRegistrationController.submitRegistration,
)

// Get registration details (User/Driver/Admin)
router.get(
  "/:registrationId",
  auth(UserRole.USER, UserRole.USER, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  DriverRegistrationController.getRegistrationDetails,
)

// Approve registration (Admin only)
router.patch(
  "/:registrationId/approve",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.USER),
  DriverRegistrationController.approveRegistration,
)

// Reject registration (Admin only)
router.patch(
  "/:registrationId/reject",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.USER),
  DriverRegistrationController.rejectRegistration,
)

export const DriverRegistrationRoutes = router
