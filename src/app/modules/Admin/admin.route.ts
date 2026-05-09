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

export const AdminRoutes = router;