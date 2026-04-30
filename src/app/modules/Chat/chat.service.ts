import prisma from "../../../shared/prisma"
import ApiError from "../../../errors/ApiErrors"

// Allowed context types for a conversation
type ChatContext = {
  rideId?: string
  hiringId?: string
  deliveryId?: string
  freightId?: string
  artisanId?: string
}

/**
 * Send a message and persist it to the database.
 * Returns the saved message.
 */
const sendMessage = async (payload: {
  senderId: string
  receiverId: string
  content: string
  context: ChatContext
}) => {
  const { senderId, receiverId, content, context } = payload

  if (!content?.trim()) {
    throw new ApiError(400, "Message content cannot be empty")
  }

  const message = await prisma.message.create({
    data: {
      senderId,
      receiverId,
      content: content.trim(),
      rideId: context.rideId,
      hiringId: context.hiringId,
      deliveryId: context.deliveryId,
      freightId: context.freightId,
      artisanId: context.artisanId,
    },
    include: {
      sender: { select: { id: true, firstName: true, lastName: true, profileImage: true } },
    },
  })

  return message
}

/**
 * Get message history between two users for a given context (rideId / hiringId etc.)
 */
const getConversation = async (params: {
  userId: string
  otherUserId: string
  context: ChatContext
  page?: number
  limit?: number
}) => {
  const { userId, otherUserId, context, page = 1, limit = 30 } = params
  const skip = (page - 1) * limit

  // Build context filter - at least one context id must be provided
  const contextFilter: any = {}
  if (context.rideId) contextFilter.rideId = context.rideId
  else if (context.hiringId) contextFilter.hiringId = context.hiringId
  else if (context.deliveryId) contextFilter.deliveryId = context.deliveryId
  else if (context.freightId) contextFilter.freightId = context.freightId

  const where = {
    ...contextFilter,
    OR: [
      { senderId: userId, receiverId: otherUserId },
      { senderId: otherUserId, receiverId: userId },
    ],
  }

  const [rawMessages, total] = await Promise.all([
    prisma.message.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.message.count({ where }),
  ])

  // Resolve users manually to prevent Prisma relationship errors on orphans
  const userIds = new Set(rawMessages.map(m => m.senderId));
  const users = await prisma.user.findMany({
    where: { id: { in: Array.from(userIds) } },
    select: { id: true, firstName: true, lastName: true, profileImage: true }
  });
  const userMap = new Map(users.map(u => [u.id, u]));

  const messages = rawMessages.map(msg => ({
    ...msg,
    sender: userMap.get(msg.senderId) || null
  }));

  // Mark unread messages as read (messages sent to this user)
  await prisma.message.updateMany({
    where: {
      ...contextFilter,
      senderId: otherUserId,
      receiverId: userId,
      read: false,
    },
    data: { read: true },
  })

  return { messages, total, page, limit }
}

/**
 * Get all conversations for a user (grouped by context)
 * Returns the most recent message per context
 */
const getMyConversations = async (userId: string) => {
  // Get all messages where user is sender or receiver
  const rawMessages = await prisma.message.findMany({
    where: {
      OR: [{ senderId: userId }, { receiverId: userId }],
    },
    orderBy: { createdAt: "desc" },
  })

  // Resolve users manually to prevent Prisma relationship errors on orphans
  const userIds = new Set(rawMessages.flatMap(m => [m.senderId, m.receiverId]));
  const users = await prisma.user.findMany({
    where: { id: { in: Array.from(userIds) } },
    select: { id: true, firstName: true, lastName: true, profileImage: true }
  });
  const userMap = new Map(users.map(u => [u.id, u]));

  // Group by conversation key (contextId + otherUserId)
  const conversationMap = new Map<string, any>()

  for (const msg of rawMessages) {
    const isSender = msg.senderId === userId;
    const otherUserId = isSender ? msg.receiverId : msg.senderId;
    const otherUser = userMap.get(otherUserId);
    
    // Skip if the other user was not found (orphaned record)
    if (!otherUser) continue;
    
    const contextId =
      msg.rideId || msg.hiringId || msg.deliveryId || msg.freightId || "direct"
    const key = `${contextId}:${otherUser.id}`

    if (!conversationMap.has(key)) {
      const unreadCount = await prisma.message.count({
        where: {
          receiverId: userId,
          senderId: otherUser.id,
          read: false,
          ...(msg.rideId ? { rideId: msg.rideId } : {}),
          ...(msg.hiringId ? { hiringId: msg.hiringId } : {}),
          ...(msg.deliveryId ? { deliveryId: msg.deliveryId } : {}),
          ...(msg.freightId ? { freightId: msg.freightId } : {}),
        },
      })

      conversationMap.set(key, {
        otherUser,
        lastMessage: {
          ...msg,
          sender: userMap.get(msg.senderId) || null,
          receiver: userMap.get(msg.receiverId) || null
        },
        contextId,
        contextType: msg.rideId
          ? "ride"
          : msg.hiringId
            ? "hiring"
            : msg.deliveryId
              ? "delivery"
              : msg.freightId
                ? "freight"
                : "direct",
        unreadCount,
      })
    }
  }

  return Array.from(conversationMap.values())
}

export const ChatService = {
  sendMessage,
  getConversation,
  getMyConversations,
}
