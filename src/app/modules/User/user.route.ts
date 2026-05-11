import express from "express"
import validateRequest from "../../middlewares/validateRequest"
import { userController } from "./user.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"
import { upload } from "../../utils/multer"

const router = express.Router()

// *!register user
router.post("/register", userController.createUser)

router.post("/verify-otp", userController.verifyOtpAndRegister)
// *!get all  user
router.get(
  "/",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  userController.getUsers
)

// *!profile user
router.put("/profile", auth(), userController.updateProfile)

// *!update profile image only
router.patch(
  "/update-profile-image",
  auth(),
  upload.single("image"),
  userController.updateProfileImage
)

// *!update  user
router.put(
  "/:id",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  userController.updateUser
)

router.patch(
  "/switch-role",
  auth(),
  userController.switchRole
);

router.get(
  "/recent-activity",
  auth(),
  userController.getRecentActivity
);

export const userRoutes = router
