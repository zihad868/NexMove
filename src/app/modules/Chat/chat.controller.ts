import { Request, Response } from "express"
import catchAsync from "../../../shared/catchAsync"
import sendResponse from "../../../shared/sendResponse"
import { ChatService } from "./chat.service"

/**
 * POST /chat/send
 * Send a message (REST fallback — real-time chat is via socket)
 */
const sendMessage = catchAsync(async (req: Request, res: Response) => {
  const senderId = req.user!.id
  const { receiverId, content, rideId, hiringId, deliveryId, freightId } =
    req.body

  const message = await ChatService.sendMessage({
    senderId,
    receiverId,
    content,
    context: { rideId, hiringId, deliveryId, freightId },
  })

  sendResponse(res, {
    statusCode: 201,
    message: "Message sent",
    data: message,
  })
})

/**
 * GET /chat/conversation/:otherUserId
 * Get message history with another user for a specific context
 */
const getConversation = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user!.id
  const { otherUserId } = req.params
  const { rideId, hiringId, deliveryId, freightId, page, limit } = req.query

  const result = await ChatService.getConversation({
    userId,
    otherUserId,
    context: {
      rideId: rideId as string,
      hiringId: hiringId as string,
      deliveryId: deliveryId as string,
      freightId: freightId as string,
    },
    page: page ? parseInt(page as string) : undefined,
    limit: limit ? parseInt(limit as string) : undefined,
  })

  sendResponse(res, {
    statusCode: 200,
    message: "Conversation fetched",
    data: result,
  })
})

/**
 * GET /chat/conversations
 * Get all conversations (inbox) for the logged-in user
 */
const getMyConversations = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user!.id

  const conversations = await ChatService.getMyConversations(userId)

  sendResponse(res, {
    statusCode: 200,
    message: "Conversations fetched",
    data: conversations,
  })
})

export const ChatController = {
  sendMessage,
  getConversation,
  getMyConversations,
}
