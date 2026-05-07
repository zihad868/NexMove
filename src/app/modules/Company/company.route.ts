import express from "express";
import { UserRole } from "@prisma/client";
import auth from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import { CompanyController } from "./company.controller";
import { CompanyValidation } from "./company.validation";

const router = express.Router();

router.post(
  "/register",
  validateRequest(CompanyValidation.createCompanySchema),
  CompanyController.registerCompany
);

router.get(
  "/my-company",
  auth(UserRole.RENT_CAR, UserRole.SUPER_ADMIN, UserRole.ADMIN),
  CompanyController.getMyCompany
);

export const CompanyRoutes = router;
