import express from "express"
import validateRequest from "../../middlewares/validateRequest"
import { AuthController } from "./auth.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = express.Router()

// user login route
router.post("/login", AuthController.loginUser)
router.post("/continue-mobile-number", AuthController.loginWithPhone)
router.post("/verify-mobile-number", AuthController.verifyPhoneLogin)
router.post("/google-login", AuthController.googleLogin)

router.post("/forgot-password", AuthController.forgotPassword)

router.post("/reset-password", AuthController.resetPassword)

router.post("/verify-forgot-password", AuthController.verifyForgetPassword)

router.post("/send-otp", AuthController.sendOtp)

router.post("/add-phone-number", auth(), AuthController.addPhoneNumber)

// user logout route
router.post("/logout", AuthController.logoutUser)

router.get("/profile", auth(), AuthController.getMyProfile)

router.put("/change-password", auth(), AuthController.changePassword)

router.post("/verify-phone-number-otp", AuthController.verifyPhoneNumberOTP)



export const AuthRoutes = router
