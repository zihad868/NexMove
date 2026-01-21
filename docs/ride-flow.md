# Ride-Sharing System: Complete Flow with Socket.IO

> ⚠️ Socket.IO has been removed in the current codebase. Real-time delivery now relies on FCM push + REST/Redis. The Socket.IO flows below are deprecated and kept for history only.

This document provides **complete flow sequences** for every scenario with REST APIs, Socket.IO events (emit/listen), and data examples.

---

## Table of Contents

1. [Prerequisites & Socket Setup](#prerequisites--socket-setup)
2. [Scenario 1: User Requests Ride → Drivers Notified](#scenario-1-user-requests-ride--drivers-notified)
3. [Scenario 2: Driver Makes Counter Offer](#scenario-2-driver-makes-counter-offer)
4. [Scenario 3: User Accepts Offer](#scenario-3-user-accepts-offer)
5. [Scenario 4: Driver Accepts Original Price](#scenario-4-driver-accepts-original-price)
6. [Scenario 5: Real-Time Location Tracking](#scenario-5-real-time-location-tracking)
7. [Scenario 6: Ride Start (Pickup)](#scenario-6-ride-start-pickup)
8. [Scenario 7: Multiple Stops](#scenario-7-multiple-stops)
9. [Scenario 8: Ride Completion](#scenario-8-ride-completion)
10. [Scenario 9: Ride Cancellation](#scenario-9-ride-cancellation)
11. [Socket.IO Events Reference](#socketio-events-reference)

---

## Prerequisites & Socket Setup

### Initial Connection (Both User & Driver)

**1. Connect to Socket.IO**

```
Frontend → Backend: Connect to ws://localhost:3000
```

**2. Identify User (MUST DO FIRST)**

```
Frontend EMIT: 'identify'
Data: {
  userId: "user-123",
  role: "user" // or "driver"
}

Backend: Joins rooms
  - user:user-123
  - users (or drivers)
```

**3. Setup Global Listeners**

```
Frontend LISTEN: 'notification'
Data received: {
  id, userId, type, title, message, metadata, isRead, createdAt
}

Frontend LISTEN: 'error'
Data received: {
  message: "Validation or processing error"
}
```

---

## Scenario 1: User Requests Ride → Drivers Notified

### Flow Sequence

**1. User Creates Ride**

```
REST API: POST /api/v1/rides
Headers: Authorization: Bearer <token>
Body: {
  userId: "user-123",
  pickup: { lat: 23.8103, lng: 90.4125, address: "Gulshan" },
  destination: { lat: 23.7461, lng: 90.3742, address: "Motijheel" },
  stops: [
    { lat: 23.7808, lng: 90.4043, address: "Banani" }
  ],
  offeredPrice: 350
}

Response: {
  ride: { id: "ride-abc123", status: "PENDING", ... }
}
```

**2. Backend Actions**

- Creates `Ride` in DB with `status = PENDING`
- Creates `RideStop[]` if provided
- Queries Redis geo: Find drivers within 7km of pickup location
- Creates notifications for each nearby driver

**3. Drivers Receive Notification**

```
Drivers LISTEN: 'notification'
Data received: {
  id: "notif-xyz",
  userId: "driver-456",
  type: "RIDE_REQUESTED",
  title: "New Ride Request",
  message: "New ride from Gulshan to Motijheel (1.2 km away)",
  metadata: {
    rideId: "ride-abc123",
    pickup: "Gulshan, Dhaka",
    destination: "Motijheel, Dhaka",
    offeredPrice: 350,
    distance: 1234.5
  },
  isRead: false,
  createdAt: "2026-01-13T10:00:00Z"
}
```

**4. Driver Fetches Available Rides (Optional)**

```
REST API: GET /api/v1/rides/available?driverId=driver-456
Response: {
  rides: [
    { id: "ride-abc123", distance: 1.2, offeredPrice: 350, ... }
  ]
}
```

**Summary:**

- **Trigger:** User calls `POST /api/v1/rides`
- **Listen:** Drivers listen on `notification` event
- **Data:** Notification with ride details and distance

---

      lng: 90.3742,
      address: "Motijheel, Dhaka",
    },
    stops: [
      // Optional
      { lat: 23.7808, lng: 90.4043, address: "Banani" },
      { lat: 23.7693, lng: 90.3867, address: "Karwan Bazar" },
    ],
    offeredPrice: 350,

}),
})

const { ride } = await response.json()
console.log("Ride created:", ride.id)

````

#### 1.2 Backend Processing

**Database:**

1. Create `Ride` document:

   ```json
   {
     "id": "ride-abc123",
     "userId": "user-123",
     "status": "PENDING",
     "offeredPrice": 350,
     "pickup": { "lat": 23.8103, "lng": 90.4125 },
     "destination": { "lat": 23.7461, "lng": 90.3742 },
     "createdAt": "2026-01-13T10:00:00Z"
   }
````

2. Create `RideStop[]` documents (if provided):
   ```json
   [
     {
       "rideId": "ride-abc123",
       "sequence": 1,
       "address": "Banani",
       "status": "PENDING"
     },
     {
       "rideId": "ride-abc123",
       "sequence": 2,
       "address": "Karwan Bazar",
       "status": "PENDING"
     }
   ]
   ```

**Redis Geo Query:**

```typescript
// Find nearby drivers within 7km of pickup
const nearbyDrivers = await redis.georadius(
  "drivers:live",
  90.4125, // lng
  23.8103, // lat
  7000, // 7km radius in meters
  "m",
  "WITHCOORD",
  "WITHDIST",
)
// Returns: [['driver:driver-456', '1234.5', ['90.4100', '23.8090']], ...]
```

**Notifications Created:**
For each nearby driver:

```typescript
const notification = {
  id: "notif-xyz",
  userId: "driver-456",
  type: "RIDE_REQUESTED",
  title: "New Ride Request",
  message: "New ride from Gulshan to Motijheel (1.2 km away)",
  metadata: {
    rideId: "ride-abc123",
    pickup: "Gulshan, Dhaka",
    destination: "Motijheel, Dhaka",
    offeredPrice: 350,
    distance: 1234.5,
  },
  isRead: false,
  createdAt: "2026-01-13T10:00:00Z",
}

// Save to DB
await prisma.notification.create({ data: notification })

// Publish to Redis channel
await redis.publish(
  `user:driver-456:notifications`,
  JSON.stringify(notification),
)

// Emit via Socket.IO
io.to(`user:driver-456`).emit("notification", notification)
```

#### 1.3 Driver Receives Notification (Frontend)

**Socket Listener:**

```typescript
socket.on("notification", (notification) => {
  if (notification.type === "RIDE_REQUESTED") {
    // Show UI notification
    showToast(
      `New ride: ${notification.metadata.pickup} → ${notification.metadata.destination}`,
    )

    // Update rides list
    refreshAvailableRides()

    // Optional: Play sound
    playNotificationSound()
  }
})
```

**Fetch Available Rides:**

```typescript
const response = await fetch(
  `http://localhost:3000/api/v1/rides/available?driverId=driver-456`,
  {
    headers: { Authorization: `Bearer ${driverToken}` },
  },
)

const { rides } = await response.json()
// Returns rides with computed distance from driver's current location
```

---

## Scenario 2: Driver Makes Counter Offer

### Step-by-Step Flow

#### 2.1 Driver Signals Interest (Optional Socket Event)

**Frontend (Driver App):**

```typescript
// Optional: Show typing indicator to user
socket.emit("driver-preparing-offer", {
  rideId: "ride-abc123",
  driverId: "driver-456",
})
```

**Backend → User:**

```typescript
// Server broadcasts to ride room
io.to(`ride:ride-abc123`).emit("driver-interested", {
  driverId: "driver-456",
})
```

**Frontend (User App):**

```typescript
socket.on("driver-interested", (data) => {
  // Show "A driver is preparing an offer..." indicator
  showDriverInterest(data.driverId)
})
```

#### 2.2 Driver Submits Counter Offer

**REST API Call (Driver App):**

```typescript
const response = await fetch(
  "http://localhost:3000/api/v1/rides/ride-abc123/offers",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${driverToken}`,
    },
    body: JSON.stringify({
      driverId: "driver-456",
      offeredPrice: 400,
      message: "With stops, I need 400 BDT",
    }),
  },
)

const { offer } = await response.json()
console.log("Offer created:", offer.id)
```

#### 2.3 Backend Processing

**Database:**

1. Create `RideOffer`:

   ```json
   {
     "id": "offer-xyz789",
     "rideId": "ride-abc123",
     "driverId": "driver-456",
     "offeredPrice": 400,
     "message": "With stops, I need 400 BDT",
     "status": "PENDING",
     "createdAt": "2026-01-13T10:05:00Z"
   }
   ```

2. Update `Ride.status = NEGOTIATING`

**Notification Created:**

```typescript
const notification = {
  id: "notif-offer-123",
  userId: "user-123",
  type: "OFFER_RECEIVED",
  title: "New Offer Received",
  message: "Driver offered 400 BDT (Original: 350 BDT)",
  metadata: {
    rideId: "ride-abc123",
    offerId: "offer-xyz789",
    driverId: "driver-456",
    driverName: "John Doe",
    offeredPrice: 400,
    originalPrice: 350,
  },
  isRead: false,
}

// Save + Publish + Socket emit
await prisma.notification.create({ data: notification })
await redis.publish(`user:user-123:notifications`, JSON.stringify(notification))
io.to(`user:user-123`).emit("notification", notification)
```

**Socket Real-Time Offer (Optional):**

```typescript
// Optional direct socket emit for instant UI update
socket.emit("offer-made", {
  rideId: "ride-abc123",
  userId: "user-123",
  offeredPrice: 400,
  driverName: "John Doe",
})

// Server broadcasts
io.to(`user:user-123`).emit("new-offer", {
  rideId: "ride-abc123",
  offeredPrice: 400,
  driverName: "John Doe",
  timestamp: new Date().toISOString(),
})
```

#### 2.4 User Receives Offer

**Frontend (User App):**

```typescript
// Via notification listener
socket.on("notification", (notification) => {
  if (notification.type === "OFFER_RECEIVED") {
    showOfferModal({
      driverName: notification.metadata.driverName,
      offeredPrice: notification.metadata.offeredPrice,
      originalPrice: notification.metadata.originalPrice,
      onAccept: () => acceptOffer(notification.metadata.offerId),
      onReject: () => rejectOffer(notification.metadata.offerId),
    })
  }
})

// Or via dedicated offer event
socket.on("new-offer", (offer) => {
  showOfferPopup(offer)
})
```

---

## Scenario 3: User Accepts Offer

### Step-by-Step Flow

#### 3.1 User Accepts Counter Offer

**Frontend (User App):**

```typescript
const response = await fetch(
  "http://localhost:3000/api/v1/rides/ride-abc123/offers/offer-xyz789/accept",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${userToken}`,
    },
    body: JSON.stringify({
      userId: "user-123",
    }),
  },
)

const { ride, acceptedOffer } = await response.json()
console.log("Offer accepted:", acceptedOffer)
```

#### 3.2 Backend Processing (Transaction)

**Database Updates:**

```typescript
await prisma.$transaction([
  // 1. Mark accepted offer
  prisma.rideOffer.update({
    where: { id: "offer-xyz789" },
    data: { status: "ACCEPTED", acceptedAt: new Date() },
  }),

  // 2. Reject other pending offers
  prisma.rideOffer.updateMany({
    where: {
      rideId: "ride-abc123",
      id: { not: "offer-xyz789" },
      status: "PENDING",
    },
    data: { status: "REJECTED" },
  }),

  // 3. Update ride
  prisma.ride.update({
    where: { id: "ride-abc123" },
    data: {
      driverId: "driver-456",
      finalPrice: 400,
      status: "ACCEPTED",
    },
  }),
])
```

**Notifications Created:**

**For Driver (Accepted):**

```typescript
const driverNotification = {
  userId: "driver-456",
  type: "OFFER_ACCEPTED",
  title: "Offer Accepted!",
  message: "User accepted your offer of 400 BDT",
  metadata: {
    rideId: "ride-abc123",
    finalPrice: 400,
    pickup: "Gulshan, Dhaka",
    destination: "Motijheel, Dhaka",
  },
}

// Save + Publish + Emit
io.to(`user:driver-456`).emit("notification", driverNotification)
```

**For User:**

```typescript
const userNotification = {
  userId: "user-123",
  type: "DRIVER_ASSIGNED",
  title: "Driver Assigned",
  message: "John Doe will pick you up",
  metadata: {
    rideId: "ride-abc123",
    driverId: "driver-456",
    driverName: "John Doe",
    driverPhone: "+880123456789",
    vehicleInfo: "Toyota Corolla - ABC 1234",
  },
}

io.to(`user:user-123`).emit("notification", userNotification)
```

**Socket Status Update:**

```typescript
// Emit to both user and driver
io.to(`user:user-123`).emit("ride-status-update", {
  rideId: "ride-abc123",
  status: "ACCEPTED",
})

io.to(`user:driver-456`).emit("ride-status-update", {
  rideId: "ride-abc123",
  status: "ACCEPTED",
})
```

#### 3.3 Frontend Updates

**User App:**

```typescript
socket.on("ride-status-update", (data) => {
  if (data.status === "ACCEPTED") {
    // Navigate to ride tracking screen
    navigateToRideTracking(data.rideId)

    // Start watching driver location
    socket.emit("watch-ride", { rideId: data.rideId })
  }
})

socket.on("watching-ride", (data) => {
  console.log("Now watching ride:", data.rideId)
  showMap() // Initialize map for location tracking
})
```

**Driver App:**

```typescript
socket.on("ride-status-update", (data) => {
  if (data.status === "ACCEPTED") {
    // Navigate to ride details
    navigateToRideDetails(data.rideId)

    // Start sending location updates
    startLocationTracking(data.rideId)
  }
})
```

---

## Scenario 4: Driver Accepts Original Price

### Step-by-Step Flow

#### 4.1 Driver Accepts Without Counter Offer

**Frontend (Driver App):**

```typescript
const response = await fetch(
  "http://localhost:3000/api/v1/rides/ride-abc123/accept",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${driverToken}`,
    },
    body: JSON.stringify({
      driverId: "driver-456",
    }),
  },
)

const { ride } = await response.json()
console.log("Ride accepted at original price:", ride.finalPrice)
```

#### 4.2 Backend Processing

**Database Updates:**

```typescript
await prisma.$transaction([
  // 1. Update ride
  prisma.ride.update({
    where: { id: "ride-abc123" },
    data: {
      driverId: "driver-456",
      finalPrice: 350, // Original offered price
      status: "ACCEPTED",
    },
  }),

  // 2. Reject any pending offers
  prisma.rideOffer.updateMany({
    where: { rideId: "ride-abc123", status: "PENDING" },
    data: { status: "REJECTED" },
  }),
])
```

**Notifications & Socket Events:** (Same as Scenario 3.2)

---

## 5) Driver On The Way & Location Streaming

- **Driver location updates (Socket.IO)**: Emit `driver-location` `{ driverId, rideId, lat, lng }`
  - Server updates Redis `driver:{driverId}` hash + `drivers:live` geo set
  - Server broadcasts `location-update` to room `ride:{rideId}`
- **User subscribes**:
  - Emit `watch-ride` `{ rideId }` → server confirms `watching-ride`
  - Listen on `location-update`
- **Notifications**:
  - Optional flows: `DRIVER_ON_THE_WAY`, `DRIVER_ARRIVED` (from service triggers)

---

## 6) Pickup and Ride Start

- **REST**: `PATCH /api/v1/rides/:rideId/status` with `{ status: IN_PROGRESS, requesterId }`
- **DB**: Sets `Ride.startedAt = now`, `status = IN_PROGRESS`.
- **Notifications**: User gets `RIDE_STARTED` (includes `driverName`, `estimatedDuration`).
- **Realtime**: Continue streaming `location-update` during the trip.

---

## 7) Stops (Optional)

- **Socket**: Driver emits `stop-reached` `{ rideId, stopNumber, stopAddress }`
- **Server**: Emits `stop-updated` to `ride:{rideId}` with `{ stopNumber, status: "ARRIVED" }`.
- **Notifications**: Both parties receive `STOP_REACHED` (service-level notifications).

---

## 8) Drop-off and Completion

- **REST**: `PATCH /api/v1/rides/:rideId/status` with `{ status: COMPLETED, requesterId }`
- **DB**: Sets `Ride.completedAt = now`.
- **Notifications**:
  - Driver: `RIDE_COMPLETED` (earnings summary)
  - User: `RIDE_COMPLETED` (final price breakdown)
- **Socket**: Server may emit `ride-status-update` with `COMPLETED` to both rooms.

---

## 9) Cancellation (Either Side)

- **REST**: `PATCH /api/v1/rides/:rideId/status` with `{ status: CANCELLED, requesterId }`
- **DB**: Sets `Ride.cancelledAt = now`, `cancelReason`.
- **Notifications**:
  - Both parties: `RIDE_CANCELLED` with `cancelledBy` and `reason`.
- **Socket**: Server may emit `ride-status-update` with `CANCELLED`.

---

## Notifications Overview

- **Persistence**: All notifications saved in DB (`Notification`).
- **Real-time delivery**:
  - Redis pub/sub channels: `user:{id}:notifications` and `ride:{id}:location`
  - Socket.IO: emits `notification` to `user:{id}` room; `location-update` to `ride:{id}` room.
- **SSE (fallback)**: `GET /api/v1/notifications/stream` keeps HTTP connection open and streams notifications.
- **REST utilities**:
  - `GET /api/v1/notifications/user/:userId?limit=&skip=&read=`
  - `GET /api/v1/notifications/unread`
  - `PATCH /api/v1/notifications/:notificationId/read`
  - `PATCH /api/v1/notifications/read-all`

### Notification Types (examples)

- `RIDE_REQUESTED`, `OFFER_RECEIVED`, `OFFER_ACCEPTED`, `COUNTER_OFFER_ACCEPTED`, `OFFER_REJECTED`
- `DRIVER_ON_THE_WAY`, `DRIVER_ARRIVED`, `RIDE_STARTED`, `STOP_REACHED`, `RIDE_COMPLETED`, `RIDE_CANCELLED`

---

## Socket.IO Events Summary

- Client → Server:
  - `identify` `{ userId, role }`
  - `watch-ride` `{ rideId }`
  - `unwatch-ride` `{ rideId }`
  - `driver-location` `{ driverId, rideId, lat, lng }`
  - `mark-notification-read` `{ notificationId }`, `mark-all-read`
  - Optional: `driver-preparing-offer`, `offer-made`, `stop-reached`
- Server → Client:
  - `notification` (various types)
  - `location-update` `{ driverId, lat, lng, timestamp }`
  - `ride-status-update` `{ rideId, status }`
  - `watching-ride`, `location-acked`, `driver-interested`, `new-offer`, `stop-updated`

---

## Data Stores Touched

- **Prisma/MongoDB**: `Ride`, `RideOffer`, `RideStop`, `Notification`, `User`, `Driver`
- **Redis**: `driver:{driverId}` (hash), `drivers:live` (geo set), pub/sub channels.

---

## Quick Try-It Instructions

1. Start dev server:

```bash
npm run dev
```

2. Connect a Socket.IO client and identify:

```js
const socket = io("http://localhost:5000", { transports: ["websocket"] })
socket.emit("identify", { userId: "<uid>", role: "user" })
socket.on("notification", (n) => console.log("NOTIF", n))
```

3. Stream a ride’s location:

```js
socket.emit("watch-ride", { rideId: "<rid>" })
socket.on("location-update", (loc) => console.log("LOC", loc))
```

4. SSE notifications:

```js
const es = new EventSource(
  "http://localhost:5000/api/v1/notifications/stream",
  { withCredentials: true },
)
es.onmessage = (e) => console.log("SSE", JSON.parse(e.data))
```

---

## Status Transitions (Typical)

- `PENDING` → `NEGOTIATING` (upon first offer)
- `NEGOTIATING` → `ACCEPTED` (offer accepted or driver accepts original price)
- `ACCEPTED` → `IN_PROGRESS` (pickup, ride starts)
- `IN_PROGRESS` → `COMPLETED` (drop-off)
- Any → `CANCELLED` (either party)

---

## Error Handling Highlights

- Driver must update live location before searching for rides.
- Offer acceptance rejects all other `PENDING` offers.
- Authorization checks for viewing/updating ride details.
- Notifications are best-effort; failures don’t block core operations.
