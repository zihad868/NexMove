# Data State & Consistency Flow

## Complete Data Model

### Ride Entity State Transitions

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│     ┌──────────────┐                                        │
│     │   PENDING    │  <- User creates ride                 │
│     │              │  <- Drivers notified                   │
│     └──────────────┘                                        │
│            │                                                 │
│            │ Driver makes offer or accepts directly          │
│            ▼                                                 │
│     ┌──────────────┐                                        │
│     │ NEGOTIATING  │  <- Driver offers different price      │
│     │              │  <- User can counter-offer              │
│     └──────────────┘                                        │
│            │                                                 │
│            │ User accepts an offer                           │
│            ▼                                                 │
│     ┌──────────────┐                                        │
│     │  ACCEPTED    │  <- Driver & price confirmed           │
│     │              │  <- Location tracking starts            │
│     └──────────────┘                                        │
│            │                                                 │
│            │ Driver arrives & starts trip                    │
│            ▼                                                 │
│     ┌──────────────┐                                        │
│     │ IN_PROGRESS  │  <- Driver has picked up user          │
│     │              │  <- Real-time location streaming        │
│     └──────────────┘                                        │
│            │                                                 │
│            │ User reaches destination                        │
│            ▼                                                 │
│     ┌──────────────┐                                        │
│     │ COMPLETED    │  <- Ride finished                      │
│     │              │  <- Earnings recorded                   │
│     └──────────────┘                                        │
│            ▲                                                 │
│            │                                                 │
│     ┌──────────────┐                                        │
│     │ CANCELLED    │  <- Can cancel from any state           │
│     │              │  <- Before IN_PROGRESS preferred        │
│     └──────────────┘                                        │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Database Schema - Key Fields for Data Consistency

### Ride Collection

```
{
  _id: ObjectId,

  // Identifiers
  userId: ObjectId,      // Request creator
  driverId: ObjectId,    // Assigned driver (null until ACCEPTED)

  // Location Data
  pickupLat: Float,
  pickupLng: Float,
  pickupAddress: String,
  destinationLat: Float,
  destinationLng: Float,
  destinationAddress: String,

  // Financial Data
  offeredPrice: Float,   // User's initial offer
  finalPrice: Float,     // Agreed price (null until ACCEPTED)

  // Status Tracking
  status: Enum(PENDING, NEGOTIATING, ACCEPTED, IN_PROGRESS, COMPLETED, CANCELLED),

  // Timestamps for data consistency
  createdAt: DateTime,   // When ride was requested
  startedAt: DateTime,   // When IN_PROGRESS status set
  completedAt: DateTime, // When COMPLETED status set
  cancelledAt: DateTime, // When CANCELLED status set
  cancelReason: String,  // Why it was cancelled

  // Relations
  offers: Ref<RideOffer>[],
  stops: Ref<RideStop>[],
  notifications: Ref<Notification>[],

  updatedAt: DateTime    // Last modification time
}
```

### RideOffer Collection

```
{
  _id: ObjectId,

  // References
  rideId: ObjectId,
  driverId: ObjectId,

  // Offer Data
  offeredPrice: Float,
  message: String,

  // State
  status: Enum(PENDING, ACCEPTED, REJECTED, WITHDRAWN),

  // Timestamps
  createdAt: DateTime,
  updatedAt: DateTime
}
```

### RideStop Collection

```
{
  _id: ObjectId,

  // Reference
  rideId: ObjectId,

  // Location Data
  sequence: Int,       // Order: 1, 2, 3...
  lat: Float,
  lng: Float,
  address: String,

  // Tracking
  status: Enum(PENDING, ARRIVED, SKIPPED),
  arrivedAt: DateTime, // When driver reached this stop

  // Timestamps
  createdAt: DateTime,
  updatedAt: DateTime
}
```

### Notification Collection

```
{
  _id: ObjectId,

  // References
  rideId: ObjectId,
  userId: ObjectId,

  // Content
  type: Enum(RIDE_REQUESTED, OFFER_RECEIVED, OFFER_ACCEPTED, ...),
  title: String,
  message: String,

  // Data Payload
  data: JSON,          // Type-specific data

  // Read Status
  isRead: Boolean,
  readAt: DateTime,

  // Timestamps
  createdAt: DateTime,
  updatedAt: DateTime
}
```

---

## Redis Data Structures

### Driver Location (Hash)

```
Key: driver:{driverId}
Structure:
  {
    lat: "23.05",           // Current latitude
    lng: "90.17",           // Current longitude
    lastUpdated: ISO8601,   // Timestamp
    isOnline: "true",       // Online status
    rideId: "ride_123"      // Current ride (if any)
  }
TTL: 3600 seconds (1 hour)
```

### Drivers Geo Index (Sorted Set)

```
Key: drivers:live
Structure: Geo-spatial sorted set
  {
    member: "driver:{driverId}",
    score: location hash (lng, lat)
  }
COMMANDS:
  - GEOADD drivers:live 90.17 23.05 driver:driver456
  - GEORADIUS drivers:live 90.14 23.0 7000 m WITHCOORD
TTL: None (managed via individual key TTLs)
```

### User Recent Notifications (List)

```
Key: user:{userId}:recent_notifications
Structure: JSON string list
  [
    { id: "notif_1", type: "OFFER_RECEIVED", ... },
    { id: "notif_2", type: "OFFER_COUNTER", ... },
    ...
  ]
LIMIT: Last 100 notifications
TTL: 86400 seconds (24 hours)
```

---

## Data Consistency Guarantees

### 1. Atomic Offer Acceptance

```typescript
// Single transaction - all succeed or all fail
await prisma.$transaction([
  // Accept chosen offer
  prisma.rideOffer.update({
    where: { id: offerId },
    data: { status: "ACCEPTED" },
  }),

  // Reject all others
  prisma.rideOffer.updateMany({
    where: { rideId, id: { not: offerId }, status: "PENDING" },
    data: { status: "REJECTED" },
  }),

  // Assign driver & fix price
  prisma.ride.update({
    where: { id: rideId },
    data: {
      driverId: offer.driverId,
      finalPrice: offer.offeredPrice,
      status: "ACCEPTED",
    },
  }),
])
```

**Result:**

- Exactly one driver assigned per ride
- Exactly one final price
- No conflicting offers accepted
- Status = ACCEPTED indicates driver confirmed

---

### 2. Real-Time Location Consistency

```
Driver Location Update Sequence:
├─ Mobile App sends: { lat, lng, timestamp }
├─ API validates: lat/lng format
├─ Redis HSET: driver:{id} {lat, lng, lastUpdated}
├─ Redis GEOADD: drivers:live location
├─ Publish: ride:{rideId}:location channel
└─ WebSocket: Broadcast to listening clients
```

**Consistency:**

- Single source of truth: Redis hash
- Geo-index always in sync with location hash
- Clients receive updates via pub/sub
- Timestamp prevents out-of-order updates

---

### 3. Notification Delivery Consistency

```
Notification Flow:
├─ MongoDB: Persist for history
├─ Redis: Publish for real-time
├─ WebSocket: Deliver to client
└─ Client: Acknowledge receipt (optional)
```

**Consistency:**

- Notifications never lost (persisted in MongoDB)
- Real-time delivery via Redis pub/sub
- Unread count accurate (tracked in MongoDB)
- Read status atomic (single update)

---

### 4. Stop Tracking Consistency

```
When driver reaches stop:
├─ Calculate distance (< 100m)
├─ Mark: RideStop.status = "ARRIVED"
├─ Set: arrivedAt = currentTime
├─ Notify: Both user & driver
└─ Update: Next stop in sequence
```

**State Verification:**

```typescript
const stop = await prisma.rideStop.findUnique({
  where: { id: stopId },
  select: { status: true, arrivedAt: true, sequence: true },
})

// Data always consistent:
// - status: "ARRIVED" means driver was there
// - arrivedAt: exact timestamp of arrival
// - sequence: order is immutable
```

---

## Temporal Data Relationships

### Ride Timeline

```
Timeline View of Single Ride:

Time    Event                   Ride Status      Driver     User         Notification
────────────────────────────────────────────────────────────────────────────────────
10:00   User creates ride       PENDING          -          Waiting      ✓ Ride created
10:02   Driver offers price     NEGOTIATING      Offered    Deciding     ✓ Offer received
10:03   User accepts offer      ACCEPTED         Confirmed  Confirmed    ✓ Driver heading
10:04   Driver at pickup        ACCEPTED         Arrived    Waiting      ✓ Driver arrived
10:05   Trip starts             IN_PROGRESS      Moving     Moving       ✓ Trip started
10:12   Stop 1 reached          IN_PROGRESS      At Stop    Waiting      ✓ Stop reached
10:22   Ride completed          COMPLETED        Done       Done         ✓ Trip completed
        Earnings recorded       COMPLETED        ₹220       ₹220 billed

Key Invariants:
✓ createdAt < startedAt < completedAt
✓ driverId assigned only after ACCEPTED
✓ finalPrice set only after ACCEPTED
✓ stops.arrivedAt within ride duration
✓ Duration = completedAt - startedAt
```

---

## Validation Rules

### Before Offer Acceptance

```typescript
if (!ride) throw Error("Ride not found")
if (ride.status !== "PENDING" && ride.status !== "NEGOTIATING")
  throw Error("Ride no longer available")
if (ride.driverId && ride.driverId !== driverId)
  throw Error("Ride assigned to another driver")
if (offer.status !== "PENDING") throw Error("Offer no longer available")
```

### Before Status Transition

```typescript
const validTransitions = {
  PENDING: ["NEGOTIATING", "CANCELLED"],
  NEGOTIATING: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
}

if (!validTransitions[currentStatus].includes(newStatus))
  throw Error("Invalid status transition")
```

### Location Data Validation

```typescript
if (lat < -90 || lat > 90) throw Error("Invalid latitude")
if (lng < -180 || lng > 180) throw Error("Invalid longitude")
if (!isRecentTimestamp(timestamp, maxAgeSecs: 300))
  throw Error("Location update too old")
```

---

## Conflict Resolution

### What if driver goes offline during ride?

```
Action: Automatic cancellation after 2 minutes of no location update
Result: Ride status → CANCELLED
Notify:  User gets notification
Retry:   Can create new ride request
```

### What if two drivers accept simultaneously?

```
Protected by:
├─ Atomic transaction
└─ MongoDB's unique constraint on driverId
Result: Only one acceptance succeeds
Effect: Second driver sees "Ride no longer available"
```

### What if user counters while driver counters?

```
Handled:
├─ Offers form a queue (created_at ordering)
├─ Only PENDING offers can be accepted
├─ Newest offer is what user sees
Result: Sequential negotiation, no race conditions
```

---

## Audit Trail

All state changes logged with:

```json
{
  "timestamp": "2026-01-12T10:03:00Z",
  "entity": "Ride",
  "entityId": "ride_123",
  "action": "status_change",
  "oldState": { "status": "PENDING", "driverId": null },
  "newState": { "status": "NEGOTIATING", "driverId": null },
  "changedBy": "driver456",
  "reason": "counter_offer"
}
```

---

## Performance Metrics

| Operation              | Expected Time | Data Consistency            |
| ---------------------- | ------------- | --------------------------- |
| Create ride            | < 100ms       | Strong (transactional)      |
| Find available rides   | < 500ms       | Strong (indexed queries)    |
| Accept offer           | < 200ms       | Strong (atomic transaction) |
| Location update        | < 50ms        | Strong (Redis atomic ops)   |
| Broadcast notification | < 10ms        | Eventual (pub/sub)          |
| Get unread count       | < 50ms        | Strong (single query)       |

---

## Data Backup & Recovery

**MongoDB Backup:**

- Hourly incremental backups
- 30-day retention
- Test recovery monthly

**Redis Cache:**

- Not critical (can be reconstructed from MongoDB)
- Only holds temporary location data
- TTL-based auto-cleanup

**Notification Archive:**

- 90-day retention in MongoDB
- Older notifications archived to cold storage
- Full-text search index on messages
