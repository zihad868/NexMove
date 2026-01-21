# Test Scenarios - Uber-Practice Ride-Sharing System

> ⚠️ Socket.IO paths are deprecated. Real-time delivery now uses FCM push + REST/Redis. Scenarios below that reference sockets should be adapted accordingly.

## Table of Contents

1. [Setup Instructions](#setup-instructions)

# Test Scenarios - Uber-Practice Ride-Sharing System

## Table of Contents

1. [Setup Instructions](#setup-instructions)
2. [Scenario 1: Happy Path - Complete Ride with Negotiation](#scenario-1-happy-path---complete-ride-with-negotiation)
3. [Scenario 2: Driver Accepts Original Price](#scenario-2-driver-accepts-original-price)
4. [Scenario 3: Driver Status - Cannot Receive Rides While Busy](#scenario-3-driver-status---cannot-receive-rides-while-busy)
5. [Scenario 4: Multiple Drivers Competing](#scenario-4-multiple-drivers-competing)
6. [Scenario 5: Ride with Multiple Stops](#scenario-5-ride-with-multiple-stops)
7. [Scenario 6: User Cancels Before Acceptance](#scenario-6-user-cancels-before-acceptance)
8. [Scenario 7: User Cancels After Acceptance](#scenario-7-user-cancels-after-acceptance)
9. [Scenario 8: Driver Cancels After Acceptance](#scenario-8-driver-cancels-after-acceptance)
10. [Scenario 9: No Nearby Drivers Available](#scenario-9-no-nearby-drivers-available)
11. [Scenario 10: Real-Time Location Tracking](#scenario-10-real-time-location-tracking)
12. [Scenario 11: Driver Goes Offline During Active Ride](#scenario-11-driver-goes-offline-during-active-ride)
13. [Scenario 12: Concurrent Rides - Multiple Users](#scenario-12-concurrent-rides---multiple-users)

---

## Setup Instructions

### Prerequisites

1. **Start Backend Server**

   ```bash
   npm run dev
   ```

2. **Start Redis**

   ```bash
   redis-server
   ```

3. **Database Setup**
   ```bash
   npx prisma migrate dev
   npx prisma db seed # if you have seed data
   ```

### Test Users

Create these test accounts before running scenarios:

**User 1 (Rider)**

```json
{
  "name": "John Doe",
  "email": "john@test.com",
  "password": "password123",
  "phoneNumber": "+1234567890"
}
```

**User 2 (Rider)**

```json
{
  "name": "Jane Smith",
  "email": "jane@test.com",
  "password": "password123",
  "phoneNumber": "+1234567891"
}
```

**Driver 1**

```json
{
  "name": "Mike Driver",
  "email": "mike@driver.com",
  "password": "password123",
  "phoneNumber": "+1234567892",
  "licenseNumber": "DL12345",
  "vehicleDetails": "Toyota Camry - Black - ABC123"
}
```

**Driver 2**

```json
{
  "name": "Sarah Driver",
  "email": "sarah@driver.com",
  "password": "password123",
  "phoneNumber": "+1234567893",
  "licenseNumber": "DL67890",
  "vehicleDetails": "Honda Civic - White - XYZ789"
}
```

### Test Locations (Dhaka, Bangladesh)

```javascript
const locations = {
  gulshan: { lat: 23.8103, lng: 90.4125, address: "Gulshan Circle 1, Dhaka" },
  banani: { lat: 23.7808, lng: 90.4043, address: "Banani, Dhaka" },
  motijheel: { lat: 23.7461, lng: 90.3742, address: "Motijheel, Dhaka" },
  dhanmondi: { lat: 23.7465, lng: 90.3765, address: "Dhanmondi, Dhaka" },
  uttara: { lat: 23.8759, lng: 90.3795, address: "Uttara, Dhaka" },
}
```

---

## Scenario 1: Happy Path - Complete Ride with Negotiation

### Description

User creates a ride, driver makes counter offer, user accepts, ride completes successfully.

### Pre-conditions

- User and Driver registered and logged in
- Driver location updated and status is ONLINE_AVAILABLE
- Both connected to Socket.IO

### Test Steps

#### Step 1: Driver Goes Online

**API Request:**

```http
POST /api/v1/drivers/location
Authorization: Bearer <driver_token>
Content-Type: application/json

{
  "driverId": "driver-1-id",
  "location": {
    "lat": 23.8103,
    "lng": 90.4125
  }
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Driver location stored in Redis
- ✅ Driver status set to ONLINE_AVAILABLE

**Verification:**

```bash
# Redis CLI
HGETALL driver:driver-1-id
# Should show: status = "ONLINE_AVAILABLE"
```

---

#### Step 2: User Creates Ride

**API Request:**

```http
POST /api/v1/rides
Authorization: Bearer <user_token>
Content-Type: application/json

{
  "userId": "user-1-id",
  "pickup": {
    "lat": 23.8103,
    "lng": 90.4125,
    "address": "Gulshan Circle 1, Dhaka"
  },
  "destination": {
    "lat": 23.7461,
    "lng": 90.3742,
    "address": "Motijheel, Dhaka"
  },
  "offeredPrice": 350
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Ride created with status: PENDING
- ✅ Response includes: `rideId`, `notifiedDrivers` count

**Socket Event (Driver Receives):**

```json
Event: "notification"
{
  "type": "RIDE_REQUESTED",
  "title": "New Ride Available",
  "message": "A ride request is available near you. Offered price: ₹350",
  "metadata": {
    "rideId": "ride-123",
    "pickup": {
      "lat": 23.8103,
      "lng": 90.4125,
      "address": "Gulshan Circle 1, Dhaka"
    },
    "destination": {
      "lat": 23.7461,
      "lng": 90.3742,
      "address": "Motijheel, Dhaka"
    },
    "offeredPrice": 350
  }
}
```

---

#### Step 3: Driver Views Available Rides

**API Request:**

```http
GET /api/v1/rides/available?driverId=driver-1-id
Authorization: Bearer <driver_token>
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Array includes the ride created in Step 2
- ✅ Ride has no `driverId` assigned yet
- ✅ Distance calculated from driver's location

---

#### Step 4: Driver Makes Counter Offer

**API Request:**

```http
POST /api/v1/rides/ride-123/offers
Authorization: Bearer <driver_token>
Content-Type: application/json

{
  "driverId": "driver-1-id",
  "offeredPrice": 400,
  "message": "Traffic is heavy, need 400 BDT"
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Offer created with status: PENDING
- ✅ Ride status changed to: NEGOTIATING

**Socket Event (User Receives):**

```json
Event: "notification"
{
  "type": "OFFER_RECEIVED",
  "title": "Driver Made an Offer",
  "message": "Mike Driver offered ₹400 for your ride",
  "metadata": {
    "rideId": "ride-123",
    "offeredPrice": 400,
    "driverName": "Mike Driver"
  }
}
```

---

#### Step 5: User Accepts Counter Offer

**API Request:**

```http
POST /api/v1/rides/ride-123/offers/offer-456/accept
Authorization: Bearer <user_token>
Content-Type: application/json

{
  "userId": "user-1-id"
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Offer status: ACCEPTED
- ✅ Ride status: ACCEPTED
- ✅ Ride assigned to driver-1-id
- ✅ finalPrice: 400
- ✅ **Driver status changed to: IN_RIDE**
- ✅ Other pending offers rejected

**Socket Event (Driver Receives):**

```json
Event: "notification"
{
  "type": "OFFER_ACCEPTED",
  "title": "Offer Accepted!",
  "message": "John Doe accepted your offer. Start driving to pickup location.",
  "metadata": {
    "rideId": "ride-123",
    "userName": "John Doe"
  }
}
```

**Verification:**

```bash
# Redis CLI
HGET driver:driver-1-id status
# Should return: "IN_RIDE"
```

---

#### Step 6: User Watches Ride for Location Updates

**Socket Event (User Emits):**

```json
Event: "watch-ride"
{
  "rideId": "ride-123"
}
```

**Expected Result:**

- ✅ User joins room: `ride:ride-123`
- ✅ Confirmation received: `Event: "watching-ride"`

---

#### Step 7: Driver Updates Location (En Route to Pickup)

**Socket Event (Driver Emits):**

```json
Event: "driver-location"
{
  "driverId": "driver-1-id",
  "rideId": "ride-123",
  "lat": 23.8050,
  "lng": 90.4100
}
```

**Expected Result:**

- ✅ Location stored in Redis
- ✅ Driver status remains: IN_RIDE

**Socket Event (User Receives):**

```json
Event: "location-update"
{
  "driverId": "driver-1-id",
  "lat": 23.8050,
  "lng": 90.4100,
  "timestamp": "2026-01-15T10:30:00Z"
}
```

---

#### Step 8: Driver Starts Ride (Picked Up User)

**API Request:**

```http
PATCH /api/v1/rides/ride-123/status
Authorization: Bearer <driver_token>
Content-Type: application/json

{
  "status": "IN_PROGRESS",
  "requesterId": "driver-1-id"
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Ride status: IN_PROGRESS
- ✅ startedAt timestamp set
- ✅ Driver status remains: IN_RIDE

**Socket Event (Both Receive):**

```json
Event: "notification"
{
  "type": "RIDE_STARTED",
  "title": "Ride Started",
  "message": "Mike Driver has started your ride. Estimated time: 15 minutes"
}
```

---

#### Step 9: Driver Updates Location During Ride

**Socket Event (Driver Emits - Every 5-10 seconds):**

```json
Event: "driver-location"
{
  "driverId": "driver-1-id",
  "rideId": "ride-123",
  "lat": 23.7800,
  "lng": 90.3900
}
```

**Expected Result:**

- ✅ User receives real-time location updates
- ✅ Location trail can be tracked

---

#### Step 10: Driver Completes Ride

**API Request:**

```http
PATCH /api/v1/rides/ride-123/status
Authorization: Bearer <driver_token>
Content-Type: application/json

{
  "status": "COMPLETED",
  "requesterId": "driver-1-id"
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Ride status: COMPLETED
- ✅ completedAt timestamp set
- ✅ **Driver status changed to: ONLINE_AVAILABLE**
- ✅ Duration calculated

**Socket Event (Both Receive):**

```json
Event: "notification"
{
  "type": "RIDE_COMPLETED",
  "title": "Ride Completed",
  "message": "You earned 400 BDT", // Driver
  "message": "Thank you for riding with us!", // User
  "metadata": {
    "rideId": "ride-123",
    "finalPrice": 400,
    "duration": 18
  }
}
```

**Verification:**

```bash
# Redis CLI
HGET driver:driver-1-id status
# Should return: "ONLINE_AVAILABLE"
```

---

### Post-conditions

- ✅ Ride marked as COMPLETED in database
- ✅ Driver available for new rides
- ✅ Both parties notified

---

## Scenario 2: Driver Accepts Original Price

### Description

Driver accepts ride without negotiation at user's offered price.

### Pre-conditions

- User and Driver logged in
- Driver status: ONLINE_AVAILABLE

### Test Steps

#### Step 1: User Creates Ride

```http
POST /api/v1/rides
{
  "userId": "user-1-id",
  "pickup": { "lat": 23.8103, "lng": 90.4125, "address": "Gulshan" },
  "destination": { "lat": 23.7461, "lng": 90.3742, "address": "Motijheel" },
  "offeredPrice": 300
}
```

**Expected Result:**

- ✅ Driver receives notification

---

#### Step 2: Driver Accepts at Original Price

```http
POST /api/v1/rides/ride-123/accept
Authorization: Bearer <driver_token>
{
  "driverId": "driver-1-id",
  "rideId": "ride-123"
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Ride status: ACCEPTED
- ✅ finalPrice: 300 (original offered price)
- ✅ **Driver status: IN_RIDE**
- ✅ No negotiation happened

**Verification:**

```bash
HGET driver:driver-1-id status
# Returns: "IN_RIDE"
```

---

#### Step 3: Complete Ride (Same as Scenario 1)

- Start ride → IN_PROGRESS
- Update locations
- Complete ride → **Driver status back to ONLINE_AVAILABLE**

---

## Scenario 3: Driver Status - Cannot Receive Rides While Busy

### Description

**Critical Test:** Verify driver in active ride does NOT receive new ride notifications.

### Pre-conditions

- Driver-1 logged in, status: ONLINE_AVAILABLE
- User-1 and User-2 logged in

### Test Steps

#### Step 1: User-1 Creates Ride

```http
POST /api/v1/rides
{
  "userId": "user-1-id",
  "pickup": { "lat": 23.8103, "lng": 90.4125, "address": "Gulshan" },
  "destination": { "lat": 23.7461, "lng": 90.3742, "address": "Motijheel" },
  "offeredPrice": 350
}
```

**Expected Result:**

- ✅ Driver-1 receives notification (status: ONLINE_AVAILABLE)

---

#### Step 2: Driver-1 Accepts Ride

```http
POST /api/v1/rides/ride-123/accept
{
  "driverId": "driver-1-id",
  "rideId": "ride-123"
}
```

**Expected Result:**

- ✅ Ride accepted
- ✅ **Driver-1 status: IN_RIDE**

**Verification:**

```bash
HGET driver:driver-1-id status
# Returns: "IN_RIDE"
```

---

#### Step 3: User-2 Creates Another Nearby Ride (While Driver-1 is Busy)

```http
POST /api/v1/rides
{
  "userId": "user-2-id",
  "pickup": { "lat": 23.8100, "lng": 90.4120, "address": "Gulshan" },
  "destination": { "lat": 23.7808, "lng": 90.4043, "address": "Banani" },
  "offeredPrice": 250
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Ride created successfully
- ✅ **notifiedDrivers: 0** (or excludes driver-1-id)
- ❌ **Driver-1 does NOT receive notification** (critical check!)
- ✅ Only drivers with status ONLINE_AVAILABLE notified

**Verification (Backend Logs):**

```
Log should show:
"Found 1 nearby driver: driver-1-id"
"After filtering by availability: 0 drivers"
"Notified 0 drivers"
```

---

#### Step 4: Driver-1 Completes First Ride

```http
PATCH /api/v1/rides/ride-123/status
{
  "status": "COMPLETED",
  "requesterId": "driver-1-id"
}
```

**Expected Result:**

- ✅ First ride completed
- ✅ **Driver-1 status: ONLINE_AVAILABLE**

**Verification:**

```bash
HGET driver:driver-1-id status
# Returns: "ONLINE_AVAILABLE"
```

---

#### Step 5: User-3 Creates New Ride (Now Driver Should Receive)

```http
POST /api/v1/rides
{
  "userId": "user-3-id",
  "pickup": { "lat": 23.8090, "lng": 90.4115, "address": "Gulshan" },
  "destination": { "lat": 23.7465, "lng": 90.3765, "address": "Dhanmondi" },
  "offeredPrice": 300
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ notifiedDrivers: 1 (includes driver-1-id)
- ✅ **Driver-1 DOES receive notification now**

---

### Post-conditions

- ✅ Driver only receives offers when status is ONLINE_AVAILABLE
- ✅ Driver blocked from offers when status is IN_RIDE

---

## Scenario 4: Multiple Drivers Competing

### Description

Multiple drivers make offers on same ride, user accepts one.

### Pre-conditions

- User logged in
- Driver-1 and Driver-2 both ONLINE_AVAILABLE at nearby locations

### Test Steps

#### Step 1: User Creates Ride

```http
POST /api/v1/rides
{
  "userId": "user-1-id",
  "pickup": { "lat": 23.8103, "lng": 90.4125, "address": "Gulshan" },
  "destination": { "lat": 23.7461, "lng": 90.3742, "address": "Motijheel" },
  "offeredPrice": 300
}
```

**Expected Result:**

- ✅ **Both Driver-1 AND Driver-2 receive notification**
- ✅ notifiedDrivers: 2

---

#### Step 2: Driver-1 Makes Counter Offer

```http
POST /api/v1/rides/ride-123/offers
{
  "driverId": "driver-1-id",
  "offeredPrice": 350,
  "message": "I have a big car"
}
```

**Expected Result:**

- ✅ Offer-1 created (status: PENDING)
- ✅ User notified

---

#### Step 3: Driver-2 Makes Counter Offer

```http
POST /api/v1/rides/ride-123/offers
{
  "driverId": "driver-2-id",
  "offeredPrice": 320,
  "message": "I'm closer to you"
}
```

**Expected Result:**

- ✅ Offer-2 created (status: PENDING)
- ✅ User notified

---

#### Step 4: User Accepts Driver-2's Offer

```http
POST /api/v1/rides/ride-123/offers/offer-2-id/accept
{
  "userId": "user-1-id"
}
```

**Expected Result:**

- ✅ Offer-2: ACCEPTED
- ✅ Offer-1: REJECTED (automatically)
- ✅ Ride assigned to driver-2-id
- ✅ **Driver-2 status: IN_RIDE**
- ✅ **Driver-1 status: ONLINE_AVAILABLE** (still available)
- ✅ Driver-2 notified of acceptance
- ✅ Driver-1 can accept other rides

**Verification:**

```bash
HGET driver:driver-1-id status  # "ONLINE_AVAILABLE"
HGET driver:driver-2-id status  # "IN_RIDE"
```

---

#### Step 5: New User Creates Ride While Driver-2 is Busy

```http
POST /api/v1/rides
{
  "userId": "user-2-id",
  "pickup": { "lat": 23.8100, "lng": 90.4120, "address": "Gulshan" },
  "destination": { "lat": 23.7808, "lng": 90.4043, "address": "Banani" },
  "offeredPrice": 250
}
```

**Expected Result:**

- ✅ Only Driver-1 receives notification
- ✅ Driver-2 does NOT receive (busy with ride)
- ✅ notifiedDrivers: 1

---

## Scenario 5: Ride with Multiple Stops

### Description

User creates ride with 3 stops, driver marks each stop as reached.

### Test Steps

#### Step 1: User Creates Ride with Stops

```http
POST /api/v1/rides
{
  "userId": "user-1-id",
  "pickup": { "lat": 23.8103, "lng": 90.4125, "address": "Gulshan" },
  "destination": { "lat": 23.7461, "lng": 90.3742, "address": "Motijheel" },
  "stops": [
    { "lat": 23.7808, "lng": 90.4043, "address": "Banani" },
    { "lat": 23.7465, "lng": 90.3765, "address": "Dhanmondi" },
    { "lat": 23.7550, "lng": 90.3850, "address": "Farmgate" }
  ],
  "offeredPrice": 500
}
```

**Expected Result:**

- ✅ Ride created with 3 stops
- ✅ Each stop has sequence: 1, 2, 3
- ✅ All stops status: PENDING

---

#### Step 2: Driver Accepts Ride

```http
POST /api/v1/rides/ride-123/accept
{
  "driverId": "driver-1-id",
  "rideId": "ride-123"
}
```

**Expected Result:**

- ✅ Ride accepted
- ✅ Driver status: IN_RIDE

---

#### Step 3: Driver Starts Ride

```http
PATCH /api/v1/rides/ride-123/status
{
  "status": "IN_PROGRESS",
  "requesterId": "driver-1-id"
}
```

---

#### Step 4: Driver Reaches Stop 1 (Banani)

**Socket Event:**

```json
Event: "stop-reached"
{
  "rideId": "ride-123",
  "stopNumber": 1,
  "stopAddress": "Banani"
}
```

**Expected Result:**

- ✅ Stop 1 status: REACHED
- ✅ Both parties notified
- ✅ Stops 2 & 3 remain PENDING

---

#### Step 5: Driver Reaches Stop 2 (Dhanmondi)

**Socket Event:**

```json
Event: "stop-reached"
{
  "rideId": "ride-123",
  "stopNumber": 2,
  "stopAddress": "Dhanmondi"
}
```

**Expected Result:**

- ✅ Stop 2 status: REACHED
- ✅ Both parties notified

---

#### Step 6: Driver Reaches Stop 3 (Farmgate)

**Socket Event:**

```json
Event: "stop-reached"
{
  "rideId": "ride-123",
  "stopNumber": 3,
  "stopAddress": "Farmgate"
}
```

**Expected Result:**

- ✅ Stop 3 status: REACHED
- ✅ All stops completed

---

#### Step 7: Driver Reaches Final Destination

```http
PATCH /api/v1/rides/ride-123/status
{
  "status": "COMPLETED",
  "requesterId": "driver-1-id"
}
```

**Expected Result:**

- ✅ Ride completed
- ✅ All stops marked as COMPLETED
- ✅ Driver status: ONLINE_AVAILABLE

---

## Scenario 6: User Cancels Before Acceptance

### Description

User cancels ride before any driver accepts it.

### Test Steps

#### Step 1: User Creates Ride

```http
POST /api/v1/rides
{
  "userId": "user-1-id",
  "pickup": { "lat": 23.8103, "lng": 90.4125, "address": "Gulshan" },
  "destination": { "lat": 23.7461, "lng": 90.3742, "address": "Motijheel" },
  "offeredPrice": 300
}
```

**Expected Result:**

- ✅ Ride created (status: PENDING)
- ✅ Drivers notified

---

#### Step 2: Driver Makes Offer

```http
POST /api/v1/rides/ride-123/offers
{
  "driverId": "driver-1-id",
  "offeredPrice": 350
}
```

**Expected Result:**

- ✅ Offer created (status: PENDING)
- ✅ Ride status: NEGOTIATING

---

#### Step 3: User Cancels Ride

```http
PATCH /api/v1/rides/ride-123/status
{
  "status": "CANCELLED",
  "requesterId": "user-1-id"
}
```

**Expected Result:**

- ✅ Ride status: CANCELLED
- ✅ All pending offers: REJECTED
- ✅ Driver not assigned (driverId: null)
- ✅ Driver status remains: ONLINE_AVAILABLE (no change)
- ✅ Driver notified of cancellation

---

## Scenario 7: User Cancels After Acceptance

### Description

User cancels ride after driver has already accepted it.

### Test Steps

#### Step 1-2: Complete Acceptance Flow

- User creates ride
- Driver accepts
- **Driver status: IN_RIDE**

---

#### Step 3: User Cancels Ride

```http
PATCH /api/v1/rides/ride-123/status
{
  "status": "CANCELLED",
  "requesterId": "user-1-id",
  "cancelReason": "Changed my plans"
}
```

**Expected Result:**

- ✅ Ride status: CANCELLED
- ✅ **Driver status: ONLINE_AVAILABLE** (freed up)
- ✅ Driver notified with cancellation reason
- ✅ cancelledBy: user-1-id

**Verification:**

```bash
HGET driver:driver-1-id status
# Returns: "ONLINE_AVAILABLE"
```

---

#### Step 4: Verify Driver Can Receive New Rides

```http
POST /api/v1/rides
{
  "userId": "user-2-id",
  "pickup": { "lat": 23.8100, "lng": 90.4120, "address": "Gulshan" },
  "destination": { "lat": 23.7461, "lng": 90.3742, "address": "Motijheel" },
  "offeredPrice": 300
}
```

**Expected Result:**

- ✅ Driver-1 receives notification (now available)

---

## Scenario 8: Driver Cancels After Acceptance

### Description

Driver cancels ride after accepting it.

### Test Steps

#### Step 1-2: Complete Acceptance Flow

- User creates ride
- Driver accepts
- **Driver status: IN_RIDE**

---

#### Step 3: Driver Cancels Ride

```http
PATCH /api/v1/rides/ride-123/status
{
  "status": "CANCELLED",
  "requesterId": "driver-1-id",
  "cancelReason": "Vehicle issue"
}
```

**Expected Result:**

- ✅ Ride status: CANCELLED
- ✅ **Driver status: ONLINE_AVAILABLE** (freed up)
- ✅ User notified
- ✅ cancelledBy: driver-1-id
- ✅ Ride unassigned (driverId: null)

**Verification:**

```bash
HGET driver:driver-1-id status
# Returns: "ONLINE_AVAILABLE"
```

---

## Scenario 9: No Nearby Drivers Available

### Description

User creates ride in area with no nearby drivers.

### Pre-conditions

- No drivers online within 7km radius
- OR all nearby drivers have status IN_RIDE

### Test Steps

#### Step 1: User Creates Ride in Remote Area

```http
POST /api/v1/rides
{
  "userId": "user-1-id",
  "pickup": { "lat": 25.0000, "lng": 91.0000, "address": "Remote Location" },
  "destination": { "lat": 25.1000, "lng": 91.1000, "address": "Far Away" },
  "offeredPrice": 500
}
```

**Expected Result:**

- ✅ Status: 200 OK
- ✅ Ride created (status: PENDING)
- ✅ notifiedDrivers: 0
- ✅ driverIds: [] (empty array)
- ✅ No notifications sent

---

#### Step 2: User Checks Ride Status

```http
GET /api/v1/rides/ride-123
```

**Expected Result:**

- ✅ Ride visible
- ✅ status: PENDING
- ✅ driverId: null
- ✅ offers: [] (no offers yet)

---

## Scenario 10: Real-Time Location Tracking

### Description

User tracks driver's location in real-time during ride.

### Test Steps

#### Step 1-3: Complete Acceptance and Start Ride

- Create ride, driver accepts, ride starts
- Driver status: IN_RIDE

---

#### Step 4: User Subscribes to Location Updates

**Socket Event:**

```json
Event: "watch-ride"
{
  "rideId": "ride-123"
}
```

**Expected Result:**

- ✅ User joins room: ride:ride-123
- ✅ Confirmation received

---

#### Step 5: Driver Sends Location Updates (Every 5 Seconds)

**Socket Events (Driver Emits):**

```json
Event: "driver-location"
{ "driverId": "driver-1-id", "rideId": "ride-123", "lat": 23.8100, "lng": 90.4120 }

Event: "driver-location"
{ "driverId": "driver-1-id", "rideId": "ride-123", "lat": 23.8050, "lng": 90.4080 }

Event: "driver-location"
{ "driverId": "driver-1-id", "rideId": "ride-123", "lat": 23.8000, "lng": 90.4040 }
```

**Expected Result (User Receives):**

- ✅ User receives each location update within 500ms
- ✅ Each update includes: driverId, lat, lng, timestamp
- ✅ Location stored in Redis

**Verification:**

```bash
HGETALL driver:driver-1-id
# Should show latest location
```

---

#### Step 6: User Unsubscribes

**Socket Event:**

```json
Event: "unwatch-ride"
{
  "rideId": "ride-123"
}
```

**Expected Result:**

- ✅ User leaves room
- ✅ No more location updates received

---

## Scenario 11: Driver Goes Offline During Active Ride

### Description

Test handling when driver's connection drops during ride.

### Test Steps

#### Step 1-3: Complete Acceptance and Start Ride

- Driver status: IN_RIDE

---

#### Step 2: Driver Disconnects (Close Socket)

**Action:** Close driver's socket connection

**Expected Result:**

- ✅ Driver disconnected from Socket.IO
- ✅ Driver status in Redis: **still IN_RIDE** (important!)
- ✅ Location updates stop

---

#### Step 3: Driver Reconnects

**Socket Event:**

```json
Event: "identify"
{
  "userId": "driver-1-id",
  "role": "driver"
}
```

**Expected Result:**

- ✅ Driver reconnected
- ✅ Driver status: **still IN_RIDE** (preserved)
- ✅ Can resume location updates

---

#### Step 4: Driver Completes Ride

```http
PATCH /api/v1/rides/ride-123/status
{
  "status": "COMPLETED",
  "requesterId": "driver-1-id"
}
```

**Expected Result:**

- ✅ Ride completed
- ✅ Driver status: ONLINE_AVAILABLE

---

## Scenario 12: Concurrent Rides - Multiple Users

### Description

Test system with multiple simultaneous rides.

### Pre-conditions

- 3 Users (User-1, User-2, User-3)
- 2 Drivers (Driver-1, Driver-2) both ONLINE_AVAILABLE

### Test Steps

#### Step 1: User-1 Creates Ride

```http
POST /api/v1/rides
```

**Expected Result:**

- ✅ Both Driver-1 and Driver-2 notified

---

#### Step 2: Driver-1 Accepts User-1's Ride

```http
POST /api/v1/rides/ride-1/accept
```

**Expected Result:**

- ✅ Driver-1 status: IN_RIDE
- ✅ Driver-2 status: ONLINE_AVAILABLE

---

#### Step 3: User-2 Creates Ride (Simultaneous)

```http
POST /api/v1/rides
```

**Expected Result:**

- ✅ **Only Driver-2 notified** (Driver-1 is busy)
- ✅ notifiedDrivers: 1

---

#### Step 4: Driver-2 Accepts User-2's Ride

```http
POST /api/v1/rides/ride-2/accept
```

**Expected Result:**

- ✅ Driver-1 status: IN_RIDE
- ✅ Driver-2 status: IN_RIDE
- ✅ **Both drivers now busy**

---

#### Step 5: User-3 Creates Ride

```http
POST /api/v1/rides
```

**Expected Result:**

- ✅ **No drivers notified** (all busy)
- ✅ notifiedDrivers: 0
- ✅ Ride remains PENDING

---

#### Step 6: Driver-1 Completes Ride

```http
PATCH /api/v1/rides/ride-1/status
{ "status": "COMPLETED" }
```

**Expected Result:**

- ✅ Driver-1 status: ONLINE_AVAILABLE
- ✅ Driver-2 status: still IN_RIDE

---

#### Step 7: User-3's Ride Now Has Available Driver

```http
GET /api/v1/rides/available?driverId=driver-1-id
```

**Expected Result:**

- ✅ Driver-1 sees User-3's pending ride
- ✅ Can make offer or accept

---

## Summary of Key Verifications

### Driver Status Checks (Most Critical)

| Scenario              | Initial Status   | After Acceptance | After Completion | After Cancellation |
| --------------------- | ---------------- | ---------------- | ---------------- | ------------------ |
| Happy Path            | ONLINE_AVAILABLE | IN_RIDE          | ONLINE_AVAILABLE | N/A                |
| Direct Accept         | ONLINE_AVAILABLE | IN_RIDE          | ONLINE_AVAILABLE | N/A                |
| User Cancels (Before) | ONLINE_AVAILABLE | N/A              | N/A              | ONLINE_AVAILABLE   |
| User Cancels (After)  | ONLINE_AVAILABLE | IN_RIDE          | N/A              | ONLINE_AVAILABLE   |
| Driver Cancels        | ONLINE_AVAILABLE | IN_RIDE          | N/A              | ONLINE_AVAILABLE   |

### Expected Notification Behavior

| Driver Status    | Receives New Ride Offers? |
| ---------------- | ------------------------- |
| ONLINE_AVAILABLE | ✅ Yes                    |
| IN_RIDE          | ❌ No                     |
| OFFLINE          | ❌ No                     |

---

## Tools for Testing

### Postman Collection

Import the collection from: `scripts/postman/ride.postman_collection.json`

### Socket.IO Client Testing

```javascript
// Browser console or Node.js
const socket = io("http://localhost:3000")

socket.on("connect", () => {
  socket.emit(
    "identify",
    JSON.stringify({
      userId: "driver-1-id",
      role: "driver",
    }),
  )
})

socket.on("notification", (data) => {
  console.log("Notification:", data)
})

socket.on("location-update", (data) => {
  console.log("Location:", data)
})
```

### Redis CLI Verification

```bash
# Check driver status
HGET driver:driver-1-id status

# Check all driver data
HGETALL driver:driver-1-id

# Check nearby drivers
GEORADIUS drivers:live 90.4125 23.8103 7000 m WITHCOORD

# Check notifications
LRANGE user:user-1-id:recent_notifications 0 -1
```

---

## Automation Recommendations

1. **Jest/Mocha Test Suites** - Automate all scenarios
2. **Socket.IO Test Client** - Programmatic event testing
3. **Redis Mock** - Isolated unit tests
4. **Database Seeding** - Consistent test data
5. **CI/CD Integration** - Run on every commit
