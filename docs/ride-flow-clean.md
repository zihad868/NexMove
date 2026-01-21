# Ride Flow (Clean Version)

> ⚠️ Socket.IO has been removed. Use FCM push + REST/Redis for real-time needs. This document may contain outdated socket references.

Flow documentation showing REST APIs, Socket events (emit/listen), and data examples for every scenario.

---

# Ride-Sharing System: Complete Flow with Socket.IO

Flow documentation showing REST APIs, Socket events (emit/listen), and data examples for every scenario.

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
11. [Driver Availability Status System](#driver-availability-status-system)
12. [Socket.IO Events Reference](#socketio-events-reference)

---

## Prerequisites & Socket Setup

### Initial Connection (Both User & Driver - Must Do First)

**Step 1: Connect to Socket**

```
Frontend connects to: ws://localhost:3000
```

**Step 2: Identify (Required)**

```
Frontend EMIT: 'identify'
Data: {
  userId: "user-123",   // or "driver-456"
  role: "user"          // or "driver"
}

Backend Action:
  - Joins room: user:{userId}
  - Joins room: users or drivers
  - Stores userId and role in socket
```

**Step 3 (Drivers Only): Go Online**

```
Driver EMIT: 'driver-go-online'
Data: {
  driverId: "driver-456",
  lat: 23.8103,
  lng: 90.4125
}

Driver LISTEN: 'driver-online-success'
Receives: {
  driverId: "driver-456",
  status: "ONLINE_AVAILABLE",
  location: { lat: 23.8103, lng: 90.4125 },
  timestamp: "2026-01-15T10:00:00Z"
}

Backend Action:
  - Sets driver location in Redis
  - Sets driver status to ONLINE_AVAILABLE
  - Driver can now receive ride offers
```

**Step 4: Setup Listeners**

```
Frontend LISTEN: 'notification'
Receives: {
  id, userId, type, title, message, metadata, isRead, createdAt
}
Purpose: All real-time notifications (ride requests, offers, status changes)

Frontend LISTEN: 'error'
Receives: { message: "Error description" }
Purpose: Validation errors from socket events
```

**Driver Going Offline:**

```
EXPLICIT OFFLINE (Driver clicks "End Shift" button):
Driver EMIT: 'driver-go-offline'
Data: {
  driverId: "driver-456"
}

Driver LISTEN: 'driver-offline-success'
Receives: {
  driverId: "driver-456",
  status: "OFFLINE",
  timestamp: "2026-01-15T18:00:00Z"
}

Note: Cannot go offline while in active ride (IN_RIDE status)
Backend will return error if attempted.

AUTOMATIC OFFLINE (Backend handles these automatically):

1. Socket Disconnects (Network Loss, App Crash, Phone Died):
   - If status is ONLINE_AVAILABLE → immediately marked OFFLINE
   - If status is IN_RIDE → status preserved for 5 minutes (grace period for reconnection)
   - No frontend action needed - backend detects disconnect automatically

2. App Closing Detection (Optional):
   Driver EMIT: 'driver-closing-app'
   Data: {
     driverId: "driver-456"
   }
   - Browser beforeunload event can emit this
   - Best effort only (may not always work)
   - Backend still detects disconnect as backup

3. Location Timeout:
   - If no location updates for 10 minutes → marked OFFLINE
   - Handles cases where GPS is turned off
   - Backend monitors location staleness automatically

4. Disconnect During Ride (IN_RIDE):
   - Status preserved as IN_RIDE (driver may reconnect)
   - 5-minute grace period starts
   - If no reconnection in 5 mins → auto-marked OFFLINE
   - Logs: "Driver hasn't reconnected in 5 mins - marking OFFLINE"

RECONNECTION HANDLING:
- Driver reconnects → must emit 'identify' again
- Check for active ride via API
- If active ride exists → resume location tracking
- If no active ride and was online → can go online again
```

---

## Scenario 1: User Requests Ride → Drivers Notified

### Flow

**1. User Creates Ride**

```
API: POST /api/v1/rides
Body: {
  userId: "user-123",
  pickup: { lat: 23.8103, lng: 90.4125, address: "Gulshan" },
  destination: { lat: 23.7461, lng: 90.3742, address: "Motijheel" },
  stops: [{ lat: 23.7808, lng: 90.4043, address: "Banani" }],  // Optional
  offeredPrice: 350
}
Response: { ride: { id: "ride-abc123", status: "PENDING", ... } }
```

**2. Backend Actions**

- Creates `Ride` in DB (status: PENDING)
- Creates `RideStop[]` if stops provided
- Queries Redis: Find drivers within 7km
- **Filters drivers**: Only drivers with status `ONLINE_AVAILABLE` receive offers
  - Drivers with status `IN_RIDE` are skipped
  - Drivers with status `OFFLINE` are skipped
- Creates notifications for available nearby drivers
- Publishes to Redis + Emits via Socket.IO

**3. Nearby Drivers Notified**

```
Drivers LISTEN: 'notification'
Receive: {
  type: "RIDE_REQUESTED",
  title: "New Ride Request",
  message: "New ride from Gulshan to Motijheel (1.2 km away)",
  metadata: {
    rideId: "ride-abc123",
    pickup: "Gulshan",
    destination: "Motijheel",
    offeredPrice: 350,
    distance: 1234.5
  }
}
```

**4. Driver Fetches Details (Optional)**

```
API: GET /api/v1/rides/available?driverId=driver-456
Response: { rides: [{ id, distance, offeredPrice, pickup, destination, ... }] }
```

---

## Scenario 2: Driver Makes Counter Offer

### Flow

**1. Driver Shows Interest (Optional)**

```
Driver EMIT: 'driver-preparing-offer'
Data: {
  rideId: "ride-abc123",
  driverId: "driver-456"
}

Backend broadcasts to ride room:
User LISTEN: 'driver-interested'
Receive: { driverId: "driver-456" }
Purpose: Show "driver is typing..." indicator
```

**2. Driver Creates Offer**

```
API: POST /api/v1/rides/ride-abc123/offers
Body: {
  driverId: "driver-456",
  offeredPrice: 400,
  message: "With stops, need 400 BDT"
}
Response: { offer: { id: "offer-xyz", status: "PENDING", ... } }
```

**3. Backend Actions**

- Creates `RideOffer` (status: PENDING)
- Updates `Ride.status = NEGOTIATING`
- Creates notification for user
- Emits via Socket.IO

**4. User Notified of Offer**

```
User LISTEN: 'notification'
Receive: {
  type: "OFFER_RECEIVED",
  title: "New Offer Received",
  message: "Driver offered 400 BDT (Original: 350 BDT)",
  metadata: {
    rideId: "ride-abc123",
    offerId: "offer-xyz",
    driverId: "driver-456",
    driverName: "John Doe",
    offeredPrice: 400,
    originalPrice: 350
  }
}

OPTIONAL - User LISTEN: 'new-offer'
Receive: {
  rideId: "ride-abc123",
  offeredPrice: 400,
  driverName: "John Doe",
  timestamp: "2026-01-13T10:05:00Z"
}
```

---

## Scenario 3: User Accepts Offer

### Flow

**1. User Accepts Counter Offer**

```
API: POST /api/v1/rides/ride-abc123/offers/offer-xyz/accept
Body: { userId: "user-123" }
Response: { ride, acceptedOffer }
```

**2. Backend Actions (Transaction)**

- Marks selected offer: ACCEPTED
- Rejects other offers: REJECTED
- Updates `Ride`: assigns driverId, sets finalPrice, status = ACCEPTED
- **Sets driver status to `IN_RIDE`** (prevents receiving new ride offers)
- Creates notifications for both parties
- Emits socket events

**3. Driver Notified**

```
Driver LISTEN: 'notification'
Receive: {
  type: "OFFER_ACCEPTED",
  title: "Offer Accepted!",
  message: "User accepted your offer of 400 BDT",
  metadata: {
    rideId: "ride-abc123",
    finalPrice: 400,
    pickup: "Gulshan",
    destination: "Motijheel"
  }
}

Driver LISTEN: 'ride-status-update'
Receive: {
  rideId: "ride-abc123",
  status: "ACCEPTED"
}
```

**4. User Notified**

```
User LISTEN: 'notification'
Receive: {
  type: "DRIVER_ASSIGNED",
  title: "Driver Assigned",
  message: "John Doe will pick you up",
  metadata: {
    rideId: "ride-abc123",
    driverId: "driver-456",
    driverName: "John Doe",
    driverPhone: "+880123456789",
    vehicleInfo: "Toyota Corolla - ABC 1234"
  }
}

User LISTEN: 'ride-status-update'
Receive: {
  rideId: "ride-abc123",
  status: "ACCEPTED"
}
```

**5. User Starts Watching Location**

```
User EMIT: 'watch-ride'
Data: { rideId: "ride-abc123" }

Backend: Joins room ride:ride-abc123

User LISTEN: 'watching-ride'
Receive: { rideId: "ride-abc123" }
Purpose: Confirmation of subscription
```

---

## Scenario 4: Driver Accepts Original Price

### Flow

**1. Driver Accepts Without Negotiation**

```
API: POST /api/v1/rides/ride-abc123/accept
Body: { driverId: "driver-456" }
Response: { ride }
```

**2. Backend Actions**

- Assigns driver, sets finalPrice = offeredPrice
- Sets status = ACCEPTED
- **Sets driver status to `IN_RIDE`** (prevents receiving new ride offers)
- Rejects any pending offers
- Creates notifications

**3. Notifications & Socket Events**
Same as Scenario 3 (steps 3-5)

---

## Scenario 5: Real-Time Location Tracking

### Flow (Continuous during ride)

**1. Driver Starts Location Updates**

```
Driver EMIT: 'driver-location' (Every 5-10 seconds)
Data: {
  driverId: "driver-456",
  rideId: "ride-abc123",
  lat: 23.8103,
  lng: 90.4125
}
```

**2. Backend Actions**

- Validates lat/lng are numbers
- Updates Redis:
  - Hash: driver:driver-456 → { lat, lng, lastUpdated, isOnline }
  - Geo set: drivers:live → adds driver with coordinates
- Broadcasts to ride room

**3. Driver Receives Confirmation**

```
Driver LISTEN: 'location-acked'
Receive: { success: true }
Purpose: Confirm location was saved
```

**4. User Receives Location Updates**

```
User LISTEN: 'location-update' (Already subscribed via watch-ride)
Receive: {
  driverId: "driver-456",
  lat: 23.8103,
  lng: 90.4125,
  timestamp: "2026-01-13T10:15:00Z"
}
Purpose: Update driver marker on map in real-time
```

**5. User Stops Watching (When leaving screen)**

```
User EMIT: 'unwatch-ride'
Data: { rideId: "ride-abc123" }
Backend: Leaves room ride:ride-abc123
```

**Check Location in Redis:**

```
Redis CLI:
  GEOPOS drivers:live driver:driver-456
  HGETALL driver:driver-456
  GEORADIUS drivers:live 90.4125 23.8103 7000 m WITHCOORD
```

---

## Scenario 6: Ride Start (Pickup)

### Flow

**1. Driver Confirms Pickup**

```
API: PATCH /api/v1/rides/ride-abc123/status
Body: {
  status: "IN_PROGRESS",
  requesterId: "driver-456"
}
Response: { ride }
```

**2. Backend Actions**

- Updates `Ride`: status = IN_PROGRESS, startedAt = now
- Creates notifications for both parties
- Emits socket events

**3. Both Parties Notified**

```
User & Driver LISTEN: 'notification'
User receives: {
  type: "RIDE_STARTED",
  title: "Ride Started",
  message: "Your ride to Motijheel has started",
  metadata: {
    rideId: "ride-abc123",
    driverName: "John Doe",
    estimatedDuration: "15 mins"
  }
}

User & Driver LISTEN: 'ride-status-update'
Receive: {
  rideId: "ride-abc123",
  status: "IN_PROGRESS"
}
```

**4. Location Tracking Continues**
Driver continues emitting 'driver-location' every few seconds

---

## Scenario 7: Multiple Stops

### Flow (For each stop)

**1. Driver Reaches Stop**

```
Driver EMIT: 'stop-reached'
Data: {
  rideId: "ride-abc123",
  stopNumber: 1,
  stopAddress: "Banani"
}
```

**2. Backend Actions**

- Updates `RideStop`: status = COMPLETED, arrivedAt = now
- Broadcasts to ride room
- Creates notifications

**3. User Receives Update**

```
User LISTEN: 'stop-updated'
Receive: {
  stopNumber: 1,
  stopAddress: "Banani",
  status: "ARRIVED",
  timestamp: "2026-01-13T10:20:00Z"
}
Purpose: Show "Arrived at stop 1" in UI

User LISTEN: 'notification'
Receive: {
  type: "STOP_REACHED",
  title: "Stop Reached",
  message: "Driver arrived at Banani (Stop 1)",
  metadata: {
    rideId: "ride-abc123",
    stopNumber: 1,
    stopAddress: "Banani"
  }
}
```

**Repeat for each subsequent stop**

---

## Scenario 8: Ride Completion

### Flow

**1. Driver Completes Ride**

```
API: PATCH /api/v1/rides/ride-abc123/status
Body: {
  status: "COMPLETED",
  requesterId: "driver-456"
}
Response: { ride }
```

**2. Backend Actions**

- Updates `Ride`: status = COMPLETED, completedAt = now
- **Sets driver status back to `ONLINE_AVAILABLE`** (driver can now receive new ride offers)
- Creates notifications with summary
- Emits socket events
- Driver removed from active tracking (Redis)

**3. Both Parties Notified**

```
Driver LISTEN: 'notification'
Receive: {
  type: "RIDE_COMPLETED",
  title: "Ride Completed",
  message: "You earned 400 BDT",
  metadata: {
    rideId: "ride-abc123",
    earnings: 400,
    distance: 5.2,
    duration: "18 mins"
  }
}

User LISTEN: 'notification'
Receive: {
  type: "RIDE_COMPLETED",
  title: "Ride Completed",
  message: "Thank you for riding with us!",
  metadata: {
    rideId: "ride-abc123",
    finalPrice: 400,
    distance: 5.2,
    duration: "18 mins"
  }
}

Both LISTEN: 'ride-status-update'
Receive: {
  rideId: "ride-abc123",
  status: "COMPLETED"
}
```

**4. Stop Location Tracking**

- Driver stops emitting 'driver-location'
- User can emit 'unwatch-ride' if still watching

---

## Scenario 9: Ride Cancellation

### Flow (Either Party)

**1. User or Driver Cancels**

```
API: PATCH /api/v1/rides/ride-abc123/status
Body: {
  status: "CANCELLED",
  requesterId: "user-123",  // or "driver-456"
  cancelReason: "Changed plans"  // Optional
}
Response: { ride }
```

**2. Backend Actions**

- Updates `Ride`: status = CANCELLED, cancelledAt = now, cancelledBy
- **Sets driver status back to `ONLINE_AVAILABLE`** (if a driver was assigned)
- Creates notifications for other party
- Emits socket events
- Rejects all pending offers

**3. Other Party Notified**

```
Other Party LISTEN: 'notification'
Receive: {
  type: "RIDE_CANCELLED",
  title: "Ride Cancelled",
  message: "User cancelled the ride",
  metadata: {
    rideId: "ride-abc123",
    cancelledBy: "user-123",
    cancelReason: "Changed plans"
  }
}

Both LISTEN: 'ride-status-update'
Receive: {
  rideId: "ride-abc123",
  status: "CANCELLED"
}
```

**4. Cleanup**

- Driver stops location updates if active
- User stops watching if active

---

## Driver Availability Status System

### Overview

The system tracks driver availability to ensure only available drivers receive ride offers. This prevents drivers who are already in a ride or offline from being notified of new ride requests.

### Driver Status States

| Status             | Description                                                   | Can Receive Offers? |
| ------------------ | ------------------------------------------------------------- | ------------------- |
| `ONLINE_AVAILABLE` | Driver is online and available to receive new ride offers     | ✅ Yes              |
| `IN_RIDE`          | Driver is currently on a ride (from acceptance to completion) | ❌ No               |
| `OFFLINE`          | Driver is offline or has closed the app                       | ❌ No               |

### Status Transitions

```
[Driver goes online] → ONLINE_AVAILABLE
[Driver accepts ride] → IN_RIDE
[Ride completed/cancelled] → ONLINE_AVAILABLE
[Driver goes offline] → OFFLINE
```

### Implementation Details

**When Ride Created (Scenario 1):**

- System finds all drivers within 7km radius
- Filters to only drivers with status `ONLINE_AVAILABLE`
- Sends ride notifications only to available drivers

**When Driver Accepts Ride (Scenarios 3 & 4):**

- Driver status automatically changes to `IN_RIDE`
- Driver will not receive new ride offers until current ride completes

**When Ride Completes (Scenario 8):**

- Driver status automatically changes back to `ONLINE_AVAILABLE`
- Driver can now receive new ride offers

**When Ride Cancelled (Scenario 9):**

- Driver status automatically changes back to `ONLINE_AVAILABLE`
- Driver can receive new ride offers immediately

### API Integration

Status changes are handled automatically by the backend. Drivers don't need to manually manage their status during rides.

**Driver Responsibilities:**

1. Emit `driver-go-online` when starting work shift
2. System automatically manages `IN_RIDE` status during active rides
3. Emit `driver-go-offline` when ending work shift (optional - see automatic offline)

**Backend Responsibilities:**

1. Automatically detect socket disconnects and mark drivers offline
2. Preserve `IN_RIDE` status for 5 minutes on disconnect (reconnection grace period)
3. Monitor location staleness and mark offline after 10 minutes of no updates

---

### Connection Management & Offline Detection

The backend automatically handles driver offline detection through multiple mechanisms:

#### 1. Explicit Offline (Manual)

- Driver clicks "End Shift" button
- Frontend emits `driver-go-offline` event
- Backend confirms with `driver-offline-success`
- Status immediately set to `OFFLINE`

#### 2. Automatic Offline on Disconnect (Network Loss, App Crash)

- Socket disconnects for any reason
- Backend detects disconnect event automatically
- **If status is `ONLINE_AVAILABLE`:**
  - Immediately marked `OFFLINE`
  - Location data cleared
- **If status is `IN_RIDE`:**
  - Status preserved for 5-minute grace period
  - Allows driver to reconnect and continue ride
  - If no reconnection in 5 minutes → marked `OFFLINE`

#### 3. App Closing Detection (Optional)

- Frontend can emit `driver-closing-app` on browser/app close
- Best effort only (beforeunload event may not always fire)
- Backend still detects disconnect as backup

#### 4. Location Timeout Detection

- Backend monitors location update timestamps
- If no updates for 10 minutes → marked `OFFLINE`
- Handles cases where GPS is disabled or permissions revoked

#### Reconnection Flow

```
Driver reconnects after disconnect
    ↓
Frontend emits 'identify' event
    ↓
Backend restores user session
    ↓
Frontend checks for active ride (API call)
    ↓
If active ride exists → resume location tracking (status still IN_RIDE)
If no active ride → can emit 'driver-go-online' to become available again
```

**Key Benefit:** Drivers only need to handle explicit online/offline buttons. All error cases (crashes, network loss, app kills) are automatically handled by the backend.

---

## Socket.IO Events Reference

### Client → Server (Emit)

| Event                    | When                   | Data Example                                                                  | Required Fields              |
| ------------------------ | ---------------------- | ----------------------------------------------------------------------------- | ---------------------------- |
| `identify`               | On connect             | `{ userId: "user-123", role: "user" }`                                        | userId, role                 |
| `driver-go-online`       | Driver starts shift    | `{ driverId: "d-456", lat: 23.81, lng: 90.41 }`                               | driverId, lat, lng           |
| `driver-go-offline`      | Driver ends shift      | `{ driverId: "d-456" }`                                                       | driverId                     |
| `driver-closing-app`     | App closing (optional) | `{ driverId: "d-456" }`                                                       | driverId                     |
| `driver-location`        | Every 5-10s            | `{ driverId: "d-456", rideId: "r-123", lat: 23.81, lng: 90.41 }`              | All, lat/lng must be numbers |
| `watch-ride`             | Start tracking         | `{ rideId: "ride-123" }`                                                      | rideId                       |
| `unwatch-ride`           | Stop tracking          | `{ rideId: "ride-123" }`                                                      | rideId                       |
| `mark-notification-read` | Mark one read          | `{ notificationId: "notif-123" }`                                             | notificationId               |
| `mark-all-read`          | Mark all read          | `{}`                                                                          | Requires prior identify      |
| `driver-preparing-offer` | Before offer           | `{ rideId: "r-123", driverId: "d-456" }`                                      | Both                         |
| `offer-made`             | After offer API        | `{ rideId: "r-123", userId: "u-123", offeredPrice: 400, driverName: "John" }` | rideId, userId, offeredPrice |
| `stop-reached`           | At each stop           | `{ rideId: "r-123", stopNumber: 1, stopAddress: "Banani" }`                   | rideId, stopNumber           |
| `ride-status-changed`    | Status change          | `{ rideId: "r-123", status: "ACCEPTED", userId: "u-123", driverId: "d-456" }` | rideId, status, userId       |

### Server → Client (Listen)

| Event                      | Target           | Data Example                                      | Purpose                  |
| -------------------------- | ---------------- | ------------------------------------------------- | ------------------------ |
| `notification`             | Room `user:{id}` | `{ type, title, message, metadata, ... }`         | All notifications        |
| `driver-online-success`    | Sender (driver)  | `{ driverId, status, location, timestamp }`       | Confirm driver online    |
| `driver-offline-success`   | Sender (driver)  | `{ driverId, status, timestamp }`                 | Confirm driver offline   |
| `location-update`          | Room `ride:{id}` | `{ driverId, lat, lng, timestamp }`               | Driver location          |
| `location-acked`           | Sender           | `{ success: true }`                               | Confirm location saved   |
| `watching-ride`            | Sender           | `{ rideId }`                                      | Confirm watching         |
| `ride-status-update`       | Room `user:{id}` | `{ rideId, status }`                              | Status changed           |
| `driver-interested`        | Room `ride:{id}` | `{ driverId }`                                    | Driver typing indicator  |
| `new-offer`                | Room `user:{id}` | `{ rideId, offeredPrice, driverName, timestamp }` | New offer alert          |
| `stop-updated`             | Room `ride:{id}` | `{ stopNumber, stopAddress, status, timestamp }`  | Stop arrival             |
| `notification-marked-read` | Sender           | `{ notificationId, success }`                     | Confirm marked           |
| `all-marked-read`          | Sender           | `{ success: true }`                               | Confirm all marked       |
| `error`                    | Sender           | `{ message: "Error description" }`                | Validation/system errors |
| `error`                    | Sender           | `{ message }`                                     | Validation errors        |

### Notification Types

| Type              | Sent To        | Triggered By             | Metadata                                            |
| ----------------- | -------------- | ------------------------ | --------------------------------------------------- |
| `RIDE_REQUESTED`  | Nearby drivers | POST /rides              | rideId, pickup, destination, offeredPrice, distance |
| `OFFER_RECEIVED`  | User           | POST /rides/:id/offers   | rideId, offerId, driverId, offeredPrice, driverName |
| `OFFER_ACCEPTED`  | Driver         | POST /offers/:id/accept  | rideId, finalPrice                                  |
| `DRIVER_ASSIGNED` | User           | Offer accepted           | rideId, driverId, driverName, phone, vehicle        |
| `RIDE_STARTED`    | Both           | PATCH status IN_PROGRESS | rideId, driverName, estimatedDuration               |
| `STOP_REACHED`    | Both           | Socket stop-reached      | rideId, stopNumber, stopAddress                     |
| `RIDE_COMPLETED`  | Both           | PATCH status COMPLETED   | rideId, finalPrice, distance, duration              |
| `RIDE_CANCELLED`  | Other party    | PATCH status CANCELLED   | rideId, cancelledBy, cancelReason                   |

### Room Structure

| Room            | Members                     | Purpose                        |
| --------------- | --------------------------- | ------------------------------ |
| `user:{userId}` | That specific user/driver   | Personal notifications         |
| `users`         | All passengers              | Broadcast to all users         |
| `drivers`       | All drivers                 | Broadcast to all drivers       |
| `ride:{rideId}` | User + Driver watching ride | Location updates, stop updates |

### Error Messages (via 'error' event)

- `"identify requires userId and role"`
- `"driver-location requires driverId, rideId, lat, lng (numbers)"`
- `"watch-ride requires rideId"`
- `"notificationId is required"`
- `"User not identified"` (mark-all-read without identify)
- `"ride-status-changed requires rideId, status, userId"`

---

## Quick Testing Guide

### 1. Connect & Identify

```
Connect socket → Emit 'identify' → Listen for 'error' or success
```

### 2. Test Driver Location

```
Driver: Emit 'driver-location' → Listen 'location-acked'
User: Emit 'watch-ride' → Listen 'watching-ride' → Listen 'location-update'
```

### 3. Test Full Ride Flow

```
1. POST /rides → Drivers listen 'notification'
2. POST /rides/:id/offers → User listens 'notification'
3. POST /offers/:id/accept → Both listen 'ride-status-update'
4. Driver emits 'driver-location' → User sees 'location-update'
5. PATCH /status IN_PROGRESS → Both listen 'notification'
6. Driver emits 'stop-reached' → User listens 'stop-updated'
7. PATCH /status COMPLETED → Both listen 'notification'
```

### 4. Check Redis

```
redis-cli
GEOPOS drivers:live driver:driver-456
HGETALL driver:driver-456
ZRANGE drivers:live 0 -1 WITHSCORES
```

---

## Status Transitions

```
PENDING → NEGOTIATING → ACCEPTED → IN_PROGRESS → COMPLETED
   ↓           ↓            ↓            ↓
CANCELLED ← CANCELLED ← CANCELLED ← CANCELLED
```

- **PENDING**: Ride created, waiting for driver
- **NEGOTIATING**: Driver made counter offer
- **ACCEPTED**: Driver assigned, preparing for pickup
- **IN_PROGRESS**: Ride started, driver en route
- **COMPLETED**: Ride finished successfully
- **CANCELLED**: Cancelled by either party
