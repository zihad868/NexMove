import express from "express";
import { userRoutes } from "../modules/User/user.route";
import { AuthRoutes } from "../modules/Auth/auth.routes";
import { DriverRoutes } from "../modules/Driver/driver.route";
import { RideRoutes } from "../modules/Ride/ride.route";
import { notificationRoutes } from "../modules/Notification/notification.route";
import { locationRoutes } from "../modules/Location/location.route";
import { PricingRoutes } from "../modules/Pricing/pricing.route";
import { DriverRegistrationRoutes } from "../modules/DriverRegistration/driverRegistration.route";
import { CourierRoutes } from "../modules/CourierService/courier.route";
import { freightRoutes } from "../modules/FreightService/freight.route";
import { DriverHiringRoutes } from "../modules/DriverHiring/driverHiring.route";
import { ChatRoutes } from "../modules/Chat/chat.route";
import { ArtisanRoutes } from "../modules/Artisan/artisan.route";
import { CraftRoutes } from "../modules/Craft/craft.route";
import { VehicleRoutes } from "../modules/Vehicle/vehicle.route";
import { CarRentRoutes } from "../modules/CarRent/carRent.route";
import { CompanyRoutes } from "../modules/Company/company.route";
import { AdminRoutes } from "../modules/Admin/admin.route";
import { CarRentalDashboardRoutes } from "../modules/CarRentalDashboard/carRentalDashboard.route";

const router = express.Router();

const moduleRoutes = [
  {
    path: "/users",
    route: userRoutes,
  },
  {
    path: "/auth",
    route: AuthRoutes,
  },
  {
    path: "/drivers",
    route: DriverRoutes,
  },
  {
    path: "/driver-registration",
    route: DriverRegistrationRoutes,
  },
  {
    path: "/rides",
    route: RideRoutes,
  },
  {
    path: "/courier",
    route: CourierRoutes,
  },
  {
    path: "/freight",
    route: freightRoutes,
  },
  {
    path: "/driver-hiring",
    route: DriverHiringRoutes,
  },
  {
    path: "/artisan",
    route: ArtisanRoutes,
  },
  {
    path: "/notifications",
    route: notificationRoutes,
  },
  {
    path: "/locations",
    route: locationRoutes,
  },
  {
    path: "/admin/pricing",
    route: PricingRoutes,
  },
  {
    path: "/chat",
    route: ChatRoutes,
  },
  {
    path: "/crafts",
    route: CraftRoutes,
  },
  {
    path: "/vehicles",
    route: VehicleRoutes,
  },
  {
    path: "/car-rent",
    route: CarRentRoutes,
  },
  {
    path: "/companies",
    route: CompanyRoutes,
  },
  {
    path: "/car-rental-dashboard",
    route: CarRentalDashboardRoutes,
  },
  {
    path: "/admin",
    route: AdminRoutes,
  },
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;
