import redis from "../../../redis"

/**
 * Real-time Location Tracking Service
 * Handles driver location updates and broadcasts to users in real-time
 */

const DRIVER_LOCATION_TTL = 3600 // 1 hour
const LOCATION_UPDATE_INTERVAL = 5000 // 5 seconds

/**
 * Update driver's real-time location and broadcast to watching users
 */
const updateDriverLocation = async (
  driverId: string,
  lat: number,
  lng: number,
  rideId?: string,
) => {
  const driverKey = `driver:${driverId}`
  const liveKey = "drivers:live"

  const timestamp = new Date().toISOString()

  console.log(driverId, lat, lng)

  // Update location in Redis
  const results = await Promise.all([
    // Store in hash for location details (set all fields at once)
    redis.hset(driverKey, {
      lat: lat.toString(),
      lng: lng.toString(),
      lastUpdated: timestamp,
      isOnline: "true",
    }),

    // Add to sorted set for geo-spatial queries
    redis.geoadd(liveKey, lng, lat, driverKey),

    // Set expiration
    redis.expire(driverKey, DRIVER_LOCATION_TTL),
  ])

  console.log("driver location updated", results)

  // Verify the data was stored
  const verify = await redis.hgetall(driverKey)
  console.log("Verified driver data in Redis:", verify)

  // If driver is on an active ride, notify the user
  if (rideId) {
    await broadcastLocationToUser(rideId, driverId, lat, lng)
  }

  return {
    driverId,
    lat,
    lng,
    timestamp,
  }
}

/**
 * Broadcast driver location to watching user in real-time
 */
const broadcastLocationToUser = async (
  rideId: string,
  driverId: string,
  lat: number,
  lng: number,
) => {
  const channel = `ride:${rideId}:location`
  const payload = {
    driverId,
    lat,
    lng,
    timestamp: new Date().toISOString(),
  }

  await redis.publish(channel, JSON.stringify(payload))
}

/**
 * Get driver's current location
 */
const getDriverLocation = async (driverId: string) => {
  const driverKey = `driver:${driverId}`
  const location = await redis.hgetall(driverKey)

  if (
    !location ||
    Object.keys(location).length === 0 ||
    !location.lat ||
    !location.lng
  ) {
    return null
  }

  return {
    driverId,
    lat: parseFloat(location.lat),
    lng: parseFloat(location.lng),
    lastUpdated: location.lastUpdated,
    isOnline: location.isOnline === "true",
  }
}

/**
 * Find nearby drivers within radius
 */
const getNearbyDrivers = async (
  lat: number,
  lng: number,
  radiusMeters: number = 7000,
  limit: number = 20,
) => {
  const nearbyDrivers = await redis.georadius(
    "drivers:live",
    lng,
    lat,
    radiusMeters,
    "m",
    "WITHCOORD",
    "WITHDIST",
    "ASC",
    "COUNT",
    limit,
  )

  return nearbyDrivers.map((item: any) => ({
    driverId: item[0].split(":")[1],
    distance: parseFloat(item[1]),
    coordinates: {
      lat: item[2][1],
      lng: item[2][0],
    },
  }))
}

/**
 * Calculate ETA to destination
 * Simple calculation: distance / average speed
 * In production, use actual routing API (Google Maps, etc.)
 */
const calculateETA = (
  driverLat: number,
  driverLng: number,
  destLat: number,
  destLng: number,
  avgSpeedKmh: number = 40, // Average city speed
) => {
  const distance = haversineDistance(driverLat, driverLng, destLat, destLng)
  const etaMinutes = Math.ceil((distance / avgSpeedKmh) * 60)
  return etaMinutes
}

/**
 * Calculate distance between two coordinates (Haversine formula)
 */
const haversineDistance = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number => {
  const R = 6371 // Earth's radius in km
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

const toRad = (deg: number): number => {
  return deg * (Math.PI / 180)
}

/**
 * Set driver as online
 */
const setDriverOnline = async (driverId: string, lat: number, lng: number) => {
  return updateDriverLocation(driverId, lat, lng)
}

/**
 * Set driver as offline
 */
const setDriverOffline = async (driverId: string) => {
  const driverKey = `driver:${driverId}`
  await redis.hset(driverKey, { isOnline: "false" })
}

/**
 * Get driver's online status
 */
const isDriverOnline = async (driverId: string) => {
  const location = await getDriverLocation(driverId)
  return location?.isOnline ?? false
}

/**
 * Set driver's availability status
 * Status can be: ONLINE_AVAILABLE, IN_RIDE, OFFLINE
 */
const setDriverStatus = async (
  driverId: string,
  status: "ONLINE_AVAILABLE" | "IN_RIDE" | "OFFLINE",
) => {
  const driverKey = `driver:${driverId}`
  await redis.hset(driverKey, { status })
}

/**
 * Get driver's availability status
 */
const getDriverStatus = async (driverId: string) => {
  const driverKey = `driver:${driverId}`
  const status = await redis.hget(driverKey, "status")
  const validStatuses = ["ONLINE_AVAILABLE", "IN_RIDE", "OFFLINE"]
  if (status && validStatuses.includes(status)) {
    return status as "ONLINE_AVAILABLE" | "IN_RIDE" | "OFFLINE"
  }
  return "OFFLINE"
}

/**
 * Force driver offline and cancel any pending active services
 * Use when driver disconnects while having stuck services
 */
const forceDriverOffline = async (driverId: string) => {
  const driverKey = `driver:${driverId}`
  await redis.hset(driverKey, { status: "OFFLINE", isOnline: "false" })
}

/**
 * Check if driver is available to receive new ride offers
 */
const isDriverAvailable = async (driverId: string) => {
  const status = await getDriverStatus(driverId)
  return status === "ONLINE_AVAILABLE"
}

/**
 * Subscribe to driver location updates (for real-time tracking)
 */
const subscribeToLocationUpdates = (rideId: string) => {
  const channel = `ride:${rideId}:location`
  return channel
}

/**
 * Subscribe to ride notifications
 */
const subscribeToRideNotifications = (rideId: string) => {
  const channel = `ride:${rideId}:notifications`
  return channel
}

/**
 * Publish location update to ride channel
 */
const publishLocationUpdate = async (
  rideId: string,
  location: {
    driverId: string
    lat: number
    lng: number
    timestamp: string
  },
) => {
  const channel = `ride:${rideId}:location`
  await redis.publish(channel, JSON.stringify(location))
}

// ============ USER LOCATION & STATUS FUNCTIONS ============

const USER_LOCATION_TTL = 3600 // 1 hour

/**
 * Update user's real-time location
 */
const updateUserLocation = async (
  userId: string,
  lat: number,
  lng: number,
) => {
  const userKey = `user:online:${userId}`
  const timestamp = new Date().toISOString()

  await Promise.all([
    redis.hset(userKey, {
      lat: lat.toString(),
      lng: lng.toString(),
      lastUpdated: timestamp,
      isOnline: "true",
    }),
    redis.expire(userKey, USER_LOCATION_TTL),
  ])

  return {
    userId,
    lat,
    lng,
    timestamp,
  }
}

/**
 * Get user's current location
 */
const getUserLocation = async (userId: string) => {
  const userKey = `user:online:${userId}`
  const location = await redis.hgetall(userKey)

  if (
    !location ||
    Object.keys(location).length === 0 ||
    !location.lat ||
    !location.lng
  ) {
    return null
  }

  return {
    userId,
    lat: parseFloat(location.lat),
    lng: parseFloat(location.lng),
    lastUpdated: location.lastUpdated,
    isOnline: location.isOnline === "true",
  }
}

/**
 * Set user as online with location
 */
const setUserOnline = async (userId: string, lat: number, lng: number) => {
  return updateUserLocation(userId, lat, lng)
}

/**
 * Set user as offline
 */
const setUserOffline = async (userId: string) => {
  const userKey = `user:online:${userId}`
  await redis.hset(userKey, { isOnline: "false" })
}

/**
 * Get user's online status
 */
const isUserOnline = async (userId: string) => {
  const location = await getUserLocation(userId)
  return location?.isOnline ?? false
}

/**
 * Set user's availability status
 * Status can be: ONLINE, OFFLINE
 */
const setUserStatus = async (
  userId: string,
  status: "ONLINE" | "OFFLINE",
) => {
  const userKey = `user:online:${userId}`
  await redis.hset(userKey, { status })
}

/**
 * Get user's availability status
 */
const getUserStatus = async (userId: string) => {
  const userKey = `user:online:${userId}`
  const status = await redis.hget(userKey, "status")
  return (status as "ONLINE" | "OFFLINE") || "OFFLINE"
}

export const locationTrackingService = {
  updateDriverLocation,
  broadcastLocationToUser,
  getDriverLocation,
  getNearbyDrivers,
  calculateETA,
  haversineDistance,
  setDriverOnline,
  setDriverOffline,
  isDriverOnline,
  setDriverStatus,
  getDriverStatus,
  isDriverAvailable,
  forceDriverOffline,
  subscribeToLocationUpdates,
  subscribeToRideNotifications,
  publishLocationUpdate,
  // User functions
  updateUserLocation,
  getUserLocation,
  setUserOnline,
  setUserOffline,
  isUserOnline,
  setUserStatus,
  getUserStatus,
}
