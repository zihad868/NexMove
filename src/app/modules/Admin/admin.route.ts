import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import { AdminController } from "./admin.controller";
import { AdminValidation } from "./admin.validation";

const router = express.Router();

router.get(
  "/dashboard",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getDashboardData,
);

router.get(
  "/customers",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getAllCustomers,
);

router.get(
  "/customers/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getSingleCustomer,
);

router.patch(
  "/customers/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(AdminValidation.updateCustomer),
  AdminController.updateCustomer,
);

router.patch(
  "/users/status/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.updateUserStatus,
);

router.get(
  "/drivers",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getAllDrivers,
);

router.get(
  "/drivers/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getSingleDriver,
);

router.patch(
  "/drivers/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(AdminValidation.updateDriver),
  AdminController.updateDriver,
);

router.get(
  "/services",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getAllServices,
);

router.get(
  "/services/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getSingleService,
);

router.patch(
  "/services/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.updateService,
);

router.delete(
  "/services/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.deleteService,
);

router.post(
  "/notifications",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(AdminValidation.createNotification),
  AdminController.createNotification,
);

router.get(
  "/notifications",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getAllNotifications,
);

router.patch(
  "/notifications/:id",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(AdminValidation.updateNotification),
  AdminController.updateNotification,
);

// Analytics Routes
router.get(
  "/analytics/service-performance",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getServicePerformanceAnalytics,
);

router.get(
  "/analytics/user-analytics",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getUserAnalytics,
);

router.get(
  "/analytics/financial-reports",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getFinancialReports,
);

export const AdminRoutes = router;