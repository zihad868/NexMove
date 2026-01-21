import redis from "../../redis"
import prisma from "../../shared/prisma"

const PRICING_CACHE_KEY = "pricing:config"
const PRICING_CACHE_TTL = 24 * 60 * 60 // 24 hours in seconds

/**
 * Get pricing config from Redis cache, if miss fetch from DB
 */
async function getPricingConfig() {
  // Try to get from Redis first
  const cachedConfig = await redis.get(PRICING_CACHE_KEY)
  if (cachedConfig) {
    return JSON.parse(cachedConfig)
  }

  // Cache miss - fetch from database
  let config = await prisma.pricingConfig.findFirst()

  // If no config exists, create default one
  if (!config) {
    config = await prisma.pricingConfig.create({
      data: {
        baseFare: 50,
        perKmRate: 10,
        perMinuteRate: 2,
        averageSpeedKmh: 30,
      },
    })
  }

  // Store in Redis cache
  await redis.setex(
    PRICING_CACHE_KEY,
    PRICING_CACHE_TTL,
    JSON.stringify(config),
  )

  return config
}

/**
 * Update pricing config in DB and Redis cache
 */
async function updatePricingConfig(updates: {
  baseFare?: number
  perKmRate?: number
  perMinuteRate?: number
  averageSpeedKmh?: number
}) {
  // Get existing config or create default
  let config = await prisma.pricingConfig.findFirst()

  if (!config) {
    // Create new config
    config = await prisma.pricingConfig.create({
      data: {
        baseFare: updates.baseFare || 50,
        perKmRate: updates.perKmRate || 10,
        perMinuteRate: updates.perMinuteRate || 2,
        averageSpeedKmh: updates.averageSpeedKmh || 30,
      },
    })
  } else {
    // Update existing config
    config = await prisma.pricingConfig.update({
      where: { id: config.id },
      data: {
        ...(updates.baseFare !== undefined && { baseFare: updates.baseFare }),
        ...(updates.perKmRate !== undefined && {
          perKmRate: updates.perKmRate,
        }),
        ...(updates.perMinuteRate !== undefined && {
          perMinuteRate: updates.perMinuteRate,
        }),
        ...(updates.averageSpeedKmh !== undefined && {
          averageSpeedKmh: updates.averageSpeedKmh,
        }),
      },
    })
  }

  // Update Redis cache immediately
  await redis.setex(
    PRICING_CACHE_KEY,
    PRICING_CACHE_TTL,
    JSON.stringify(config),
  )

  return config
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * Returns distance in kilometers
 */
function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371 // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

/**
 * Calculate base price for a ride
 * Formula: Base fare + (Distance * Per-km rate) + (Time estimate * Per-minute rate)
 */
async function calculateBasePrice(
  pickupLat: number,
  pickupLng: number,
  destinationLat: number,
  destinationLng: number,
  stops?: Array<{ lat: number; lng: number }>,
): Promise<number> {
  // Get pricing config from database/cache
  const config = await getPricingConfig()

  // Calculate total distance
  let totalDistance = calculateDistance(
    pickupLat,
    pickupLng,
    destinationLat,
    destinationLng,
  )

  // Add distances for stops
  if (stops && stops.length > 0) {
    let currentLat = pickupLat
    let currentLng = pickupLng

    for (const stop of stops) {
      totalDistance += calculateDistance(
        currentLat,
        currentLng,
        stop.lat,
        stop.lng,
      )
      currentLat = stop.lat
      currentLng = stop.lng
    }

    // Add distance from last stop to destination
    totalDistance += calculateDistance(
      currentLat,
      currentLng,
      destinationLat,
      destinationLng,
    )
  }

  // Estimate time based on average speed
  const estimatedTimeMinutes = (totalDistance / config.averageSpeedKmh) * 60

  // Calculate price
  const distancePrice = totalDistance * config.perKmRate
  const timePrice = estimatedTimeMinutes * config.perMinuteRate
  const basePrice = config.baseFare + distancePrice + timePrice

  // Round to nearest naira
  return Math.round(basePrice)
}

/**
 * Apply surge pricing if needed (based on time of day, demand, etc.)
 * For now, simple surge multiplier
 */
function applySurgePricing(basePrice: number, surgeFactor: number = 1): number {
  return Math.round(basePrice * surgeFactor)
}

export const pricingHelper = {
  calculateDistance,
  calculateBasePrice,
  applySurgePricing,
  getPricingConfig,
  updatePricingConfig,
}
