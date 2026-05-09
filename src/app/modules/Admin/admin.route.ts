import { UserRole } from "@prisma/client";
import express from "express";
import auth from "../../middlewares/auth";
import { AdminController } from "./admin.controller";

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
  "/drivers",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getAllDrivers,
);

router.get(
  "/services",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  AdminController.getAllServices,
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