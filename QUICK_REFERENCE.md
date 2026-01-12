# Quick Reference Card

## API Endpoints at a Glance

### Ride Lifecycle

```
1. Create Ride
   POST /api/v1/rides
   Body: { userId, pickup, destination, offeredPrice, stops? }
   ↓ Returns: ride_id, notifiedDrivers count

2. View Available Rides
   GET /api/v1/rides/available?driverId=driver456
   ↓ Returns: List of unassigned rides within 10km

3. Make Counter Offer
   POST /api/v1/rides/{rideId}/counter-offer
   Body: { driverId, offeredPrice, message? }
   ↓ Returns: offer_id, ride status → NEGOTIATING

4. Accept Offer
   POST /api/v1/rides/{rideId}/accept-offer
   Body: { userId, offerId }
   ↓ Returns: Ride with driverId & finalPrice, status → ACCEPTED

5. Start Trip
   PATCH /api/v1/rides/{rideId}/status
   Body: { status: "IN_PROGRESS" }
   ↓ Returns: Ride with startedAt timestamp

6. Complete Trip
   PATCH /api/v1/rides/{rideId}/status
   Body: { status: "COMPLETED" }
   ↓ Returns: Ride with completedAt, duration, earnings

7. Cancel Ride
   PATCH /api/v1/rides/{rideId}/status
   Body: { status: "CANCELLED" }
   ↓ Returns: Ride with cancelledAt, cancelReason
```

### Location Management

```
Set Driver Online
├─ POST /api/v1/locations/online
└─ Body: { driverId, lat, lng }

Update Location (Every 5 seconds)
├─ POST /api/v1/locations/update
└─ Body: { driverId, lat, lng, rideId? }

Get Driver Location
├─ GET /api/v1/locations/driver/{driverId}
└─ Returns: { lat, lng, lastUpdated, isOnline }

Find Nearby Drivers
├─ GET /api/v1/locations/nearby?lat=X&lng=Y&radius=7000
└─ Returns: List of drivers with distance

Set Offline
├─ POST /api/v1/locations/offline
└─ Body: { driverId }
```

### Notifications

```
Get Notifications
├─ GET /api/v1/notifications/user/{userId}?limit=20&offset=0
└─ Returns: List of notifications with isRead status

Get Unread Count
├─ GET /api/v1/notifications/user/{userId}/unread
└─ Returns: { unreadCount: 5 }

Mark as Read
├─ PATCH /api/v1/notifications/{notificationId}/read
└─ Returns: Notification with readAt timestamp

Mark All as Read
├─ PATCH /api/v1/notifications/user/{userId}/read-all
└─ Returns: { success: true }
```

---

## Ride Status Flow

```
PENDING
  ├─ Driver sees in available rides list
  ├─ Driver makes counter offer
  └─ Status changes to NEGOTIATING

NEGOTIATING
  ├─ User can accept or counter
  ├─ Driver can counter again
  ├─ User accepts final offer
  └─ Status changes to ACCEPTED

ACCEPTED
  ├─ Driver heading to pickup
  ├─ Real-time location streamed
  ├─ Driver arrives at pickup
  └─ Status changes to IN_PROGRESS (when driver starts)

IN_PROGRESS
  ├─ Trip started
  ├─ Driver passes intermediate stops
  ├─ Each stop marked as ARRIVED
  ├─ Driver reaches destination
  └─ Status changes to COMPLETED

COMPLETED
  ├─ Earnings recorded
  ├─ Duration tracked
  ├─ Notifications sent
  └─ Ride finished

CANCELLED (Can happen from PENDING, NEGOTIATING, ACCEPTED, IN_PROGRESS)
  ├─ User or driver initiates
  ├─ Reason recorded
  └─ Both parties notified
```

---

## Notification Types

| Type                     | Sent To | When                    |
| ------------------------ | ------- | ----------------------- |
| `RIDE_REQUESTED`         | Drivers | User creates ride       |
| `OFFER_RECEIVED`         | User    | Driver makes offer      |
| `OFFER_ACCEPTED`         | Driver  | User accepts offer      |
| `OFFER_REJECTED`         | Driver  | User rejects offer      |
| `OFFER_COUNTER`          | Driver  | User counters price     |
| `DRIVER_ARRIVED`         | User    | Driver at pickup < 100m |
| `RIDE_STARTED`           | User    | Driver starts trip      |
| `STOP_REACHED`           | Both    | At intermediate stop    |
| `RIDE_COMPLETED`         | Both    | Trip finished           |
| `RIDE_CANCELLED`         | Both    | Ride cancelled          |
| `DRIVER_LOCATION_UPDATE` | User    | Driver location changes |

---

## WebSocket Channels

### Subscribe

```javascript
socket.emit("subscribe", {
  channel: "user:user123:notifications",
})
socket.emit("subscribe", {
  channel: "ride:ride_123:location",
})
```

### Listen

```javascript
// Notifications arrive instantly
socket.on("user:user123:notifications", (notification) => {
  // { type, title, message, data, timestamp }
})

// Location updates every 5 seconds
socket.on("ride:ride_123:location", (location) => {
  // { driverId, lat, lng, timestamp }
})
```

---

## Data Models

### Ride

```json
{
  "id": "ride_123",
  "userId": "user123",
  "driverId": "driver456",
  "status": "IN_PROGRESS",
  "pickupLat": 23.0,
  "pickupLng": 90.14,
  "destinationLat": 23.5,
  "destinationLng": 90.5,
  "offeredPrice": 250,
  "finalPrice": 220,
  "createdAt": "2026-01-12T10:00:00Z",
  "startedAt": "2026-01-12T10:05:00Z",
  "completedAt": null,
  "cancelledAt": null,
  "stops": [...],
  "offers": [...]
}
```

### RideOffer

```json
{
  "id": "offer_1",
  "rideId": "ride_123",
  "driverId": "driver456",
  "offeredPrice": 220,
  "status": "ACCEPTED",
  "message": "Will do for 220",
  "createdAt": "2026-01-12T10:02:00Z"
}
```

### Notification

```json
{
  "id": "notif_1",
  "rideId": "ride_123",
  "userId": "user123",
  "type": "OFFER_RECEIVED",
  "title": "Driver Made an Offer",
  "message": "Bob offered ₹220",
  "data": {
    "offeredPrice": 220,
    "driverName": "Bob"
  },
  "isRead": false,
  "readAt": null,
  "createdAt": "2026-01-12T10:02:00Z"
}
```

---

## Error Codes

| Code | Meaning     | Solution                    |
| ---- | ----------- | --------------------------- |
| 400  | Bad Request | Check required fields       |
| 404  | Not Found   | Verify IDs are correct      |
| 403  | Forbidden   | Check user authorization    |
| 409  | Conflict    | Ride/offer already assigned |

---

## Redis Keys

```
driver:{driverId}                    → Location hash
drivers:live                         → Geo-spatial index
user:{userId}:recent_notifications  → Notification list (TTL: 24h)
user:{userId}:notifications         → Real-time channel
ride:{rideId}:location             → Location channel
ride:{rideId}:notifications        → Ride event channel
```

---

## Testing Commands

```bash
# Run integration test
npm run ride:test

# Check debug output
npm run ride:debug

# Inspect Redis geo data
npm run geo:inspect

# View MongoDB data
mongosh
> db.Rides.findOne()
> db.Notifications.find()

# Check Redis data
redis-cli
> HGETALL driver:driver456
> LRANGE user:user123:recent_notifications 0 -1
```

---

## Performance Metrics

| Operation              | Expected Time |
| ---------------------- | ------------- |
| Create ride            | < 100ms       |
| Accept offer           | < 200ms       |
| Location update        | < 50ms        |
| Broadcast notification | < 10ms        |
| Get available rides    | < 500ms       |

---

## Important Notes

✅ **Data is atomic** - Accept offer updates driver, price, and status together
✅ **Locations are live** - Updates every 5 seconds, broadcasted via pub/sub
✅ **Notifications persist** - Stored in MongoDB, delivered via Redis pub/sub
✅ **No race conditions** - MongoDB transactions prevent concurrent conflicts
✅ **Geo-queries fast** - GEORADIUS returns results in < 100ms

---

## Common Requests

### User Wants to See Available Rides

1. Update driver location: `POST /locations/online`
2. Fetch available: `GET /rides/available?driverId=driver456`
3. Listen for new rides: Subscribe to `ride:{id}:notifications`

### Driver Wants to Make an Offer

1. Get available rides: `GET /rides/available?driverId=driver456`
2. Make offer: `POST /rides/{id}/counter-offer`
3. User gets notification instantly

### User Accepts Offer

1. Listen for notifications: `user:{id}:notifications`
2. Accept offer: `POST /rides/{id}/accept-offer`
3. Driver gets notification + location update
4. Listen to location: `ride:{id}:location`

### Start/Complete Trip

```
Driver arrives → PATCH /rides/{id}/status { status: "IN_PROGRESS" }
Driver finishes → PATCH /rides/{id}/status { status: "COMPLETED" }
```

---

## File Locations

```
Ride Module:          src/app/modules/Ride/
Schemas:              prisma/schema.prisma
Routes:               src/app/routes/index.ts
Documentation:        src/app/modules/Ride/*.md
Tests:                npm run ride:test
```

---

**Last Updated**: January 12, 2026
**Version**: 1.0.0
**Status**: Production Ready ✅
