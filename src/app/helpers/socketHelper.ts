import { Server as SocketIOServer } from "socket.io"

let socketIO: SocketIOServer | null = null

/**
 * Initialize Socket.IO reference for use in services
 */
export const initializeSocketIO = (io: SocketIOServer) => {
  socketIO = io
}

/**
 * Get Socket.IO instance (null-safe)
 */
export const getSocketIO = (): SocketIOServer | null => {
  return socketIO
}

/**
 * Send notification via Socket.IO to a specific user
 */
export const emitToUser = (userId: string, event: string, data: any) => {
  if (socketIO) {
    socketIO.to(`user:${userId}`).emit(event, data)
  }
}

/**
 * Send notification via Socket.IO to a specific driver
 */
export const emitToDriver = (driverId: string, event: string, data: any) => {
  if (socketIO) {
    socketIO.to(`driver:${driverId}`).emit(event, data)
  }
}

/**
 * Broadcast to all users watching a specific ride
 */
export const emitToRide = (rideId: string, event: string, data: any) => {
  if (socketIO) {
    socketIO.to(`ride:${rideId}`).emit(event, data)
  }
}

/**
 * Broadcast to all drivers
 */
export const emitToDrivers = (event: string, data: any) => {
  if (socketIO) {
    socketIO.to("drivers").emit(event, data)
  }
}

/**
 * Broadcast to all users
 */
export const emitToUsers = (event: string, data: any) => {
  if (socketIO) {
    socketIO.to("users").emit(event, data)
  }
}
