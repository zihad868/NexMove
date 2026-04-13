import express from "express"
import validateRequest from "../../middlewares/validateRequest"
import { AuthController } from "./auth.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = express.Router()

// user login route
router.post("/login", AuthController.loginUser)

router.post("/forgot-password", AuthController.forgotPassword)

router.post("/reset-password", AuthController.resetPassword)

router.post("/verify-forgot-password", AuthController.verifyForgetPassword)

router.post("/send-otp", AuthController.sendOtp)

router.post("/send-otp-phone-number", auth(), AuthController.sendOtpPhoneNumber)

// user logout route
router.post("/logout", AuthController.logoutUser)

router.get("/profile", auth(), AuthController.getMyProfile)

router.put("/change-password", auth(), AuthController.changePassword)

router.post("/verify-phone-number-otp", auth(), AuthController.verifyPhoneNumberOTP)



export const AuthRoutes = router
