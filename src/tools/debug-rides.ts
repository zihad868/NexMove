import redis from "../redis"
import prisma from "../shared/prisma"

async function debugRides() {
  try {
    console.log("\n=== RIDE DEBUGGING ===\n")

    // 1. Check drivers in Redis
    console.log("📍 DRIVERS IN REDIS:")
    const keys = await redis.keys("driver:*")
    console.log(`Found ${keys.length} drivers in Redis`)

    for (const key of keys) {
      const data = await redis.hgetall(key)
      console.log(`  ${key}:`, data)
    }

    // 2. Check all rides in database
    console.log("\n📋 ALL RIDES IN DATABASE:")
    const allRides = await prisma.ride.findMany({
      select: {
        id: true,
        userId: true,
        driverId: true,
        status: true,
        offeredPrice: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    })
    console.log(`Found ${allRides.length} rides total`)
    console.table(allRides)

    // Show raw data
    if (allRides.length > 0) {
      console.log("\n🔍 RAW RIDE DATA (first ride):")
      console.log(JSON.stringify(allRides[0], null, 2))
    }

    // 3. Check pending rides - test different approaches
    console.log(
      "\n⏳ ATTEMPT 1: Find all rides without driver (OLD WHERE approach):"
    )
    const ridesByDriver = await prisma.ride.findMany({
      where: { driverId: { equals: null } },
    })
    console.log(`  Found ${ridesByDriver.length} rides`)

    console.log("\n⏳ ATTEMPT 2: Find all rides:")
    const allRideCount = await prisma.ride.findMany({})
    console.log(`  Found ${allRideCount.length} rides total`)

    console.log(
      "\n⏳ ATTEMPT 3: NEW APPROACH - Fetch all pending, filter in JS:"
    )
    const allPending = await prisma.ride.findMany({
      where: {
        status: "PENDING",
      },
    })
    const unassignedRides = allPending.filter((ride) => !ride.driverId)
    console.log(
      `  Fetched ${allPending.length} pending rides, ${unassignedRides.length} are unassigned ✅`
    )

    console.log("\n⏳ ATTEMPT 4: Check one ride directly by ID:")
    if (allRides.length > 0) {
      const oneRide = await prisma.ride.findUnique({
        where: { id: allRides[0].id },
      })
      console.log(
        `  Found ride: ${oneRide?.id}, driverId: ${oneRide?.driverId}`
      )
    }

    const pendingRides: any[] = []

    console.log("\n=== END DEBUGGING ===\n")
  } catch (error) {
    console.error("Debug error:", error)
  } finally {
    redis.disconnect()
    process.exit(0)
  }
}

function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371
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

function toRad(deg: number): number {
  return deg * (Math.PI / 180)
}

debugRides()
