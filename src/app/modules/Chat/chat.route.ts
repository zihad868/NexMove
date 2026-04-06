import { Router } from "express"
import { ChatController } from "./chat.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = Router()

// All chat routes require authentication
router.post("/send", auth(UserRole.USER, UserRole.DRIVER), ChatController.sendMessage)

router.get(
  "/conversations",
  auth(UserRole.USER, UserRole.DRIVER),
  ChatController.getMyConversations,
)

router.get(
  "/conversation/:otherUserId",
  auth(UserRole.USER, UserRole.DRIVER),
  ChatController.getConversation,
)

export const ChatRoutes = router
