import redis from "../redis"
import prisma from "../shared/prisma"

async function testAvailableRides() {
  try {
    console.log("=== TESTING AVAILABLE RIDES FLOW ===\n")

    // 1. Get driver ID
    const driverId = "696364cdd8c20f6ba7102192"

    // 2. Update driver location to match ride pickup location
    console.log("1️⃣ Setting driver location to match ride pickup...")
    await redis.hset(`driver:${driverId}`, "lat", "23")
    await redis.hset(`driver:${driverId}`, "lng", "90.14")
    await redis.hset(`driver:${driverId}`, "isOnline", "true")
    await redis.hset(
      `driver:${driverId}`,
      "lastUpdated",
      new Date().toISOString()
    )
    const location = await redis.hgetall(`driver:${driverId}`)
    console.log(`   Driver location: lat=${location.lat}, lng=${location.lng}`)

    // 3. Check current rides
    console.log("\n2️⃣ Current rides in database:")
    const allRides = await prisma.ride.findMany({
      select: {
        id: true,
        pickupLat: true,
        pickupLng: true,
        status: true,
        driverId: true,
        offeredPrice: true,
      },
    })
    console.log(`   Total rides: ${allRides.length}`)
    allRides.forEach((ride) => {
      console.log(
        `   - ${ride.id.substring(0, 8)}: pickup(${ride.pickupLat}, ${
          ride.pickupLng
        }), status=${ride.status}, driverId=${ride.driverId}, price=${
          ride.offeredPrice
        }`
      )
    })

    // 4. Test getAvailableRidesForDriver
    console.log("\n3️⃣ Testing getAvailableRidesForDriver()...")

    const driverLat = parseFloat(location.lat)
    const driverLng = parseFloat(location.lng)

    // Fetch all pending rides (the fix we implemented)
    const allPendingRides = await prisma.ride.findMany({
      where: {
        status: "PENDING",
      },
    })

    // Filter to only unassigned ones
    const unassignedRides = allPendingRides.filter((ride) => !ride.driverId)

    console.log(`   Found ${allPendingRides.length} pending rides`)
    console.log(`   Found ${unassignedRides.length} unassigned rides`)

    // Filter by distance
    function calculateDistance(
      lat1: number,
      lon1: number,
      lat2: number,
      lon2: number
    ): number {
      const R = 6371
      const dLat = ((lat2 - lat1) * Math.PI) / 180
      const dLon = ((lon2 - lon1) * Math.PI) / 180
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2)
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
      return R * c
    }

    const nearbyRides = unassignedRides.filter((ride) => {
      const distance = calculateDistance(
        driverLat,
        driverLng,
        ride.pickupLat,
        ride.pickupLng
      )
      return distance <= 10 // 10km radius
    })

    console.log(`   Found ${nearbyRides.length} nearby rides (within 10km)`)

    if (nearbyRides.length > 0) {
      console.log("\n   📍 Available rides for driver:")
      nearbyRides.forEach((ride) => {
        const distance = calculateDistance(
          driverLat,
          driverLng,
          ride.pickupLat,
          ride.pickupLng
        )
        console.log(
          `   - ${ride.id.substring(0, 8)}: Price ₹${
            ride.offeredPrice
          }, Distance: ${distance.toFixed(2)}km`
        )
      })
    } else {
      console.log("   ❌ No nearby rides found")
    }

    console.log("\n✅ Test complete!")
  } catch (error) {
    console.error("Error:", error)
  } finally {
    redis.disconnect()
    process.exit(0)
  }
}

testAvailableRides()
