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
 * Formula: Base fee + (Distance * Per-km rate) + (Time estimate * Per-minute rate)
 */
function calculateBasePrice(
  pickupLat: number,
  pickupLng: number,
  destinationLat: number,
  destinationLng: number,
  stops?: Array<{ lat: number; lng: number }>,
): number {
  // Pricing configuration
  const BASE_FARE = 50 // Base fare in rupees (adjust as needed)
  const PER_KM_RATE = 10 // Rupees per km
  const PER_MINUTE_RATE = 2 // Rupees per minute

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

  // Estimate time: average speed ~30 km/h in city
  const estimatedTimeMinutes = (totalDistance / 30) * 60

  // Calculate price
  const distancePrice = totalDistance * PER_KM_RATE
  const timePrice = estimatedTimeMinutes * PER_MINUTE_RATE
  const basePrice = BASE_FARE + distancePrice + timePrice

  // Round to nearest rupee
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
}
