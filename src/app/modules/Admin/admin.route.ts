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

export const AdminRoutes = router;