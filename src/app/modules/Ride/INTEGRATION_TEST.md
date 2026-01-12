# Quick Integration Test for Ride Availability

## Setup Prerequisites

```bash
# 1. Start Redis (Docker)
docker-compose -f redis-compose.yml up -d

# 2. Start server
npm run dev

# 3. In another terminal, run this guide
```

## Test Flow

### 1. Create a User (if needed)

```bash
curl -X POST http://localhost:3000/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d {
    "name": "John Rider",
    "email": "rider@test.com",
    "password": "password123",
    "phoneNumber": "+918234567890",
    "role": "user"
  }
# Save userId from response
RIDER_ID="<userId>"
```

### 2. Create a Driver (if needed)

```bash
curl -X POST http://localhost:3000/api/v1/auth/signup \
  -H "Content-Type: application/json" \
  -d {
    "name": "Bob Driver",
    "email": "driver@test.com",
    "password": "password123",
    "phoneNumber": "+919876543210",
    "role": "driver"
  }
# Save driverId from response
DRIVER_ID="<driverId>"
```

### 3. Update Driver Location (in Redis)

```bash
# Run the test script which sets up Redis
npm run ride:test
```

### 4. Create a Ride (as User)

```bash
curl -X POST http://localhost:3000/api/v1/rides \
  -H "Content-Type: application/json" \
  -d {
    "userId": "RIDER_ID",
    "pickup": {
      "lat": 23,
      "lng": 90.14,
      "address": "Pickup Location"
    },
    "destination": {
      "lat": 23.5,
      "lng": 90.5,
      "address": "Destination"
    },
    "offeredPrice": 250,
    "stops": [
      {
        "lat": 23.2,
        "lng": 90.3,
        "address": "Intermediate Stop"
      }
    ]
  }
# Save rideId from response
RIDE_ID="<rideId>"
```

### 5. Get Available Rides (as Driver) ← **THIS IS THE FIX**

```bash
# This should now return the ride created in step 4
curl -X GET "http://localhost:3000/api/v1/rides/available?driverId=DRIVER_ID" \
  -H "Content-Type: application/json"
```

**Expected Response (working after fix):**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Available rides fetched successfully",
  "data": {
    "availableRides": [
      {
        "id": "RIDE_ID",
        "pickupLat": 23,
        "pickupLng": 90.14,
        "pickupAddress": "Pickup Location",
        "destinationLat": 23.5,
        "destinationLng": 90.5,
        "destinationAddress": "Destination",
        "offeredPrice": 250,
        "status": "PENDING",
        "driverId": null,
        "distance": "0.00",
        "user": {
          "id": "RIDER_ID",
          "name": "John Rider",
          "phoneNumber": "+918234567890"
        },
        "stops": [
          {
            "lat": 23.2,
            "lng": 90.3,
            "address": "Intermediate Stop",
            "sequence": 1
          }
        ],
        "offers": []
      }
    ]
  }
}
```

### 6. Make Counter Offer (as Driver)

```bash
curl -X POST http://localhost:3000/api/v1/rides/RIDE_ID/counter-offer \
  -H "Content-Type: application/json" \
  -d {
    "driverId": "DRIVER_ID",
    "offeredPrice": 220
  }
# Save offerId from response
OFFER_ID="<offerId>"
```

### 7. Accept Counter Offer (as User)

```bash
curl -X POST http://localhost:3000/api/v1/rides/RIDE_ID/accept-offer \
  -H "Content-Type: application/json" \
  -d {
    "offerId": "OFFER_ID"
  }
```

### 8. Complete Ride (Update Status)

```bash
curl -X PATCH http://localhost:3000/api/v1/rides/RIDE_ID/status \
  -H "Content-Type: application/json" \
  -d {
    "status": "COMPLETED"
  }
```

---

## Debug Commands

**Check Redis driver location:**

```bash
npm run geo:inspect
```

**Check database rides and query states:**

```bash
npm run ride:debug
```

**Test the availability query directly:**

```bash
npm run ride:test
```

---

## Success Criteria

✅ Step 5 returns the ride with distance calculation
✅ Distance shows as 0.00km (or small value)
✅ Ride status is PENDING
✅ Driver can make counter offers on the ride
✅ User can accept the driver's offer
✅ Ride transitions through statuses correctly
