import { Router } from "express"
import { ChatController } from "./chat.controller"
import auth from "../../middlewares/auth"
import { UserRole } from "@prisma/client"

const router = Router()

// All chat routes require authentication
router.post("/send", auth(), ChatController.sendMessage)

router.get(
  "/conversations",
  auth(),
  ChatController.getMyConversations,
)

router.get(
  "/conversation/:otherUserId",
  auth(),
  ChatController.getConversation,
)

export const ChatRoutes = router
