import { Router } from "express"
import { DriverRegistrationController } from "./driverRegistration.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = Router()

// Initialize registration (User/Driver)
router.post(
  "/initialize",
  auth(UserRole.USER, UserRole.USER),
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
  DriverRegistrationController.savePersonalInfo,
)

// Save document verification (User/Driver)
router.post(
  "/:registrationId/document-verification",
  auth(UserRole.USER, UserRole.USER),
  DriverRegistrationController.saveDocumentVerification,
)

// Save driver's license (User/Driver)
router.post(
  "/:registrationId/driver-license",
  auth(UserRole.USER, UserRole.USER),
  DriverRegistrationController.saveDriverLicense,
)

// Save vehicle information (User/Driver)
router.post(
  "/:registrationId/vehicle-information",
  auth(UserRole.USER, UserRole.USER),
  DriverRegistrationController.saveVehicleInformation,
)

// Save vehicle documents (User/Driver)
router.post(
  "/:registrationId/vehicle-documents",
  auth(UserRole.USER, UserRole.USER),
  DriverRegistrationController.saveVehicleDocuments,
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
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  DriverRegistrationController.approveRegistration,
)

// Reject registration (Admin only)
router.patch(
  "/:registrationId/reject",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  DriverRegistrationController.rejectRegistration,
)

export const DriverRegistrationRoutes = router
