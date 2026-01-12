# Complete Real-Time Ride-Sharing Flow

## Overview

This document details the complete journey of a ride request from creation to completion, including data consistency, real-time notifications, and location tracking.

---

## 1. USER REQUEST RIDE (State: PENDING)

### API Call

```
POST /api/v1/rides
Body: {
  userId: "user123",
  pickup: { lat: 23, lng: 90.14, address: "Home" },
  destination: { lat: 23.5, lng: 90.5, address: "Office" },
  offeredPrice: 250,
  stops: [
    { lat: 23.2, lng: 90.3, address: "Gas Station" }
  ]
}
```

### Data Created

**In MongoDB:**

```json
{
  "id": "ride_123",
  "userId": "user123",
  "driverId": null,
  "status": "PENDING",
  "pickupLat": 23,
  "pickupLng": 90.14,
  "pickupAddress": "Home",
  "destinationLat": 23.5,
  "destinationLng": 90.5,
  "destinationAddress": "Office",
  "offeredPrice": 250,
  "finalPrice": null,
  "stops": [
    {
      "id": "stop_1",
      "sequence": 1,
      "lat": 23.2,
      "lng": 90.3,
      "address": "Gas Station",
      "status": "PENDING",
      "arrivedAt": null
    }
  ],
  "createdAt": "2026-01-12T10:00:00Z",
  "startedAt": null,
  "completedAt": null,
  "cancelledAt": null
}
```

**In Redis (for geo-queries):**

- Drivers' locations already stored in `drivers:live` sorted set
- Example: `driver:driver456 {lat: 22.99, lng: 90.12, isOnline: true}`

### Notifications Sent

**Type:** `RIDE_REQUESTED`
**To:** All nearby drivers (within 7km)
**Message:** "New Ride Available - ₹250"
**Payload:**

```json
{
  "rideId": "ride_123",
  "pickup": { "lat": 23, "lng": 90.14, "address": "Home" },
  "destination": { "lat": 23.5, "lng": 90.5, "address": "Office" },
  "offeredPrice": 250,
  "timestamp": "2026-01-12T10:00:05Z"
}
```

### Real-Time Event

```
Channel: ride:ride_123:notifications
Event: Ride created, waiting for drivers
```

---

## 2. DRIVER MAKES COUNTER OFFER (State: NEGOTIATING)

### Prerequisite

- Driver location updated in Redis: `driver:driver456 {lat: 23, lng: 90.14}`
- Driver sees ride in available list: GET `/api/v1/rides/available?driverId=driver456`

### API Call

```
POST /api/v1/rides/ride_123/counter-offer
Body: {
  driverId: "driver456",
  offeredPrice: 220,
  message: "Will do it for 220, 10 minutes away"
}
```

### Data Updates

**RideOffer Created:**

```json
{
  "id": "offer_1",
  "rideId": "ride_123",
  "driverId": "driver456",
  "offeredPrice": 220,
  "message": "Will do it for 220, 10 minutes away",
  "status": "PENDING",
  "createdAt": "2026-01-12T10:02:00Z"
}
```

**Ride Status:** `PENDING` → `NEGOTIATING`

### Notifications Sent

**To User (user123):**

- Type: `OFFER_RECEIVED`
- Message: "Driver Bob offered ₹220 for your ride"
- Payload: `{ offeredPrice: 220, driverName: "Bob" }`

**Real-Time Event:**

```
Channel: user:user123:notifications
Event: Bob made an offer of ₹220
```

---

## 3. USER COUNTER OFFERS (Optional Flow)

### API Call

```
POST /api/v1/rides/ride_123/counter-offer
Body: {
  userId: "user123",
  offeredPrice: 230,
  message: "Can you do 230?"
}
```

### Data Updates

```json
{
  "id": "offer_2",
  "rideId": "ride_123",
  "driverId": "user123", // Actually user, system handles this
  "offeredPrice": 230,
  "message": "Can you do 230?",
  "status": "PENDING"
}
```

### Notifications Sent

**To Driver (driver456):**

- Type: `OFFER_COUNTER`
- Message: "User countered with ₹230"

---

## 4. DRIVER ACCEPTS OFFER (State: ACCEPTED)

### API Call

```
POST /api/v1/rides/ride_123/accept-offer
Body: {
  driverId: "driver456",
  offerId: "offer_1"
}
```

### Data Updates

**Ride Status:** `NEGOTIATING` → `ACCEPTED`

```json
{
  "driverId": "driver456",
  "finalPrice": 220,
  "status": "ACCEPTED",
  "updatedAt": "2026-01-12T10:03:00Z"
}
```

**RideOffer Status:**

```json
{
  "id": "offer_1",
  "status": "ACCEPTED",
  "updatedAt": "2026-01-12T10:03:00Z"
}
```

**Other Offers Rejected:**

- `offer_2.status = "REJECTED"`

### Notifications Sent

**To User (user123):**

- Type: `OFFER_ACCEPTED`
- Title: "Ride Confirmed!"
- Message: "Driver Bob accepted your ride. Final price: ₹220"
- Driver Location: `{ lat: 23, lng: 90.14 }`

**To Driver (driver456):**

- Type: `OFFER_ACCEPTED`
- Message: "Ride confirmed! Head to pickup: Home (23, 90.14)"

### Real-Time Events

```
Channel: ride:ride_123:location
Event: Driver location updates every 5 seconds
{
  "driverId": "driver456",
  "lat": 23.02,
  "lng": 90.15,
  "timestamp": "2026-01-12T10:03:30Z"
}
```

---

## 5. DRIVER HEADING TO PICKUP

### Real-Time Location Tracking

**Every 5 seconds, driver's location broadcasts:**

```
PUT /api/v1/rides/ride_123/location
Body: {
  driverId: "driver456",
  lat: 23.05,
  lng: 90.17,
  heading: "towards pickup"
}
```

**Redis Update:**

```
driver:driver456 {
  lat: 23.05,
  lng: 90.17,
  lastUpdated: "2026-01-12T10:04:00Z"
}
```

**User receives location updates via WebSocket:**

```
Channel: ride:ride_123:location
{
  "driverId": "driver456",
  "lat": 23.05,
  "lng": 90.17,
  "distance": "0.8km",
  "eta": 3,
  "timestamp": "2026-01-12T10:04:00Z"
}
```

### Notifications

**Auto-notification when driver arrives (distance < 100m):**

- Type: `DRIVER_ARRIVED`
- Message: "Bob has arrived at your pickup location"

---

## 6. DRIVER ARRIVES AT PICKUP (State: IN_PROGRESS)

### API Call

```
PATCH /api/v1/rides/ride_123/status
Body: {
  status: "IN_PROGRESS"
}
```

### Data Updates

**Ride Record:**

```json
{
  "id": "ride_123",
  "status": "IN_PROGRESS",
  "startedAt": "2026-01-12T10:05:00Z",
  "driverId": "driver456",
  "finalPrice": 220
}
```

### Notifications Sent

**To User:**

- Type: `RIDE_STARTED`
- Message: "Your ride with Bob has started"

**System records:**

- Ride start time: 2026-01-12T10:05:00Z
- Driver: Bob (driver456)
- Final agreed price: ₹220

---

## 7. STOPS REACHED (During Ride)

### API Call (When driver reaches a stop)

```
PATCH /api/v1/rides/ride_123/stops/stop_1
Body: {
  status: "ARRIVED"
}
```

### Data Updates

**RideStop Record:**

```json
{
  "id": "stop_1",
  "sequence": 1,
  "address": "Gas Station",
  "status": "ARRIVED",
  "arrivedAt": "2026-01-12T10:12:00Z"
}
```

### Notifications

**To Both User and Driver:**

- Type: `STOP_REACHED`
- Message: "Reached Stop 1: Gas Station"

---

## 8. RIDE COMPLETION (State: COMPLETED)

### API Call

```
PATCH /api/v1/rides/ride_123/status
Body: {
  status: "COMPLETED"
}
```

### Final Data Record

```json
{
  "id": "ride_123",
  "userId": "user123",
  "driverId": "driver456",
  "status": "COMPLETED",
  "offeredPrice": 250,
  "finalPrice": 220,
  "startedAt": "2026-01-12T10:05:00Z",
  "completedAt": "2026-01-12T10:22:00Z",
  "stops": [
    {
      "sequence": 1,
      "address": "Gas Station",
      "status": "ARRIVED",
      "arrivedAt": "2026-01-12T10:12:00Z"
    }
  ]
}
```

### Ride Duration

- Started: 10:05:00
- Completed: 10:22:00
- Duration: **17 minutes**

### Notifications Sent

**To Driver (driver456):**

- Type: `RIDE_COMPLETED`
- Title: "Earnings"
- Message: "Ride completed. You earned ₹220"
- Data: `{ finalPrice: 220, duration: 17 }`

**To User (user123):**

- Type: `RIDE_COMPLETED`
- Title: "Ride Finished"
- Message: "Your ride is complete. Total: ₹220"
- Data: `{ finalPrice: 220, duration: 17 }`

### Real-Time Events

```
Channel: ride:ride_123:notifications
{
  "type": "RIDE_COMPLETED",
  "title": "Ride Completed",
  "finalPrice": 220,
  "duration": 17,
  "timestamp": "2026-01-12T10:22:00Z"
}
```

---

## 9. RIDE CANCELLATION (Alternative Flow)

### Cancel Before Pickup

```
PATCH /api/v1/rides/ride_123/status
Body: {
  status: "CANCELLED",
  reason: "Emergency"
}
```

### Data Updates

**Ride Record:**

```json
{
  "status": "CANCELLED",
  "cancelledAt": "2026-01-12T10:04:00Z",
  "cancelReason": "Emergency"
}
```

### Notifications Sent

**To Driver:**

- Type: `RIDE_CANCELLED`
- Message: "Ride cancelled by user. Reason: Emergency"

**To User:**

- Type: `RIDE_CANCELLED`
- Message: "Your ride has been cancelled"

---

## Data Consistency Guarantees

### 1. Transactional Updates

```typescript
// When offer accepted, all these happen atomically:
prisma.$transaction([
  // Accept chosen offer
  prisma.rideOffer.update({ id: offerId, status: "ACCEPTED" }),

  // Reject all other offers
  prisma.rideOffer.updateMany({ where: {...}, status: "REJECTED" }),

  // Update ride with driver and final price
  prisma.ride.update({
    driverId: offer.driverId,
    finalPrice: offer.offeredPrice,
    status: "ACCEPTED"
  })
])
```

### 2. Location Consistency

- Driver's **current location** in Redis: `driver:{id}`
- **Geo-spatial index** for nearby drivers: `drivers:live` sorted set
- **Location history** in MongoDB for audit trail (optional)

### 3. Notification Consistency

- Notifications stored in MongoDB for history
- Real-time delivery via Redis Pub/Sub
- WebSocket channels for client listening:
  - `user:{id}:notifications` - user's notifications
  - `ride:{id}:location` - ride location updates
  - `ride:{id}:notifications` - ride-specific events

### 4. State Machine Validation

```
PENDING → NEGOTIATING → ACCEPTED → IN_PROGRESS → COMPLETED
   ↓                        ↓                        ↓
   └─────────── CANCELLED ──┴────────────────────────┘
```

Only valid transitions are allowed.

---

## Real-Time WebSocket Subscriptions

### Client (Web/Mobile)

```javascript
// User listening to ride updates
const socket = io("ws://api.server/rides")

socket.on("connect", () => {
  socket.emit("subscribe", {
    rideId: "ride_123",
    userId: "user123",
  })
})

// Listen to location updates
socket.on("ride:ride_123:location", (data) => {
  console.log(`Driver ${data.driverId} at (${data.lat}, ${data.lng})`)
  updateMapMarker(data)
})

// Listen to notifications
socket.on("user:user123:notifications", (notification) => {
  showNotification(notification.title, notification.message)
})
```

### Server (Node.js)

```typescript
// Broadcast location update
redis.publish(
  "ride:ride_123:location",
  JSON.stringify({
    driverId: "driver456",
    lat: 23.05,
    lng: 90.17,
    timestamp: new Date().toISOString(),
  })
)

// Broadcast notification
redis.publish(
  "user:user123:notifications",
  JSON.stringify({
    type: "OFFER_RECEIVED",
    title: "Driver Made an Offer",
    message: "Bob offered ₹220",
    data: { offeredPrice: 220, driverName: "Bob" },
  })
)
```

---

## Key Data Points Throughout Journey

| Stage    | User Knows                    | Driver Knows               | System Records                      |
| -------- | ----------------------------- | -------------------------- | ----------------------------------- |
| Request  | Ride created                  | Notified of available ride | Ride: PENDING, offeredPrice: 250    |
| Offer    | Offer received from driver    | Offer sent                 | RideOffer: status PENDING           |
| Accept   | Driver confirmed, price fixed | Ride accepted              | Ride: ACCEPTED, finalPrice: 220     |
| En Route | Real-time location, ETA       | En route to pickup         | Location updates, timestamps        |
| Started  | Trip started                  | Trip started               | startedAt timestamp                 |
| Stop     | At intermediate point         | At intermediate point      | RideStop: arrivedAt, status ARRIVED |
| Complete | Earnings/receipt              | Amount earned              | completedAt, duration               |

---

## Error Handling

### Network Issues

- All updates retried with exponential backoff
- Notifications queued if delivery fails
- Location updates resume when connection restored

### Race Conditions

- Offer acceptance uses transaction isolation
- Status transitions validated before updates
- Concurrent requests handled via optimistic locking

### Stale Data

- Client polls for fresh ride state if disconnected
- Server sends full state on WebSocket reconnect
- Timestamp validation to prevent old updates

---

## Performance Optimization

1. **Location Updates:** Batched every 5 seconds (not per meter)
2. **Notifications:** Aggregated if multiple within same second
3. **Database:** Indexed on userId, driverId, status for fast queries
4. **Redis:** Sorted set for geo-queries (GEORADIUS < 100ms)
5. **Caching:** Driver details cached for 5 minutes

---

## Testing the Complete Flow

See [INTEGRATION_TEST.md](./INTEGRATION_TEST.md) for step-by-step API testing with curl commands.

Run the test script:

```bash
npm run ride:test
```

Verify data consistency:

```bash
# Check ride in database
mongosh
> db.Rides.findOne({ _id: ObjectId("ride_123") })

# Check driver location in Redis
redis-cli
> HGETALL driver:driver456

# Check notifications sent
> HGETALL user:user123:recent_notifications
```
