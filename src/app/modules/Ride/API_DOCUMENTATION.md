# Real-Time Ride-Sharing API Documentation

## Base URL
```
http://localhost:3000/api/v1
```

---

## 1. RIDE MANAGEMENT APIs

### 1.1 Create Ride Request
**Endpoint:** `POST /rides`

**Description:** User creates a ride request. System automatically notifies nearby drivers.

**Request Body:**
```json
{
  "userId": "user123",
  "pickup": {
    "lat": 23.0,
    "lng": 90.14,
    "address": "Home Address"
  },
  "destination": {
    "lat": 23.5,
    "lng": 90.5,
    "address": "Office"
  },
  "offeredPrice": 250,
  "stops": [
    {
      "lat": 23.2,
      "lng": 90.3,
      "address": "Gas Station"
    }
  ]
}
```

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Ride created successfully",
  "data": {
    "ride": {
      "id": "ride_123",
      "userId": "user123",
      "driverId": null,
      "status": "PENDING",
      "pickupLat": 23.0,
      "pickupLng": 90.14,
      "pickupAddress": "Home Address",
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
          "status": "PENDING"
        }
      ],
      "createdAt": "2026-01-12T10:00:00Z"
    },
    "notifiedDrivers": 5,
    "driverIds": ["driver456", "driver789", ...]
  }
}
```

**Notifications Sent:**
- Channel: `user:user123:notifications`
- Type: `RIDE_REQUESTED`
- Message: "New Ride Available - ₹250"

---

### 1.2 Get Available Rides for Driver
**Endpoint:** `GET /rides/available?driverId=driver456`

**Description:** Fetch all unassigned rides within driver's 10km radius.

**Query Parameters:**
- `driverId` (required): Driver ID

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Available rides fetched successfully",
  "data": {
    "availableRides": [
      {
        "id": "ride_123",
        "userId": "user123",
        "status": "PENDING",
        "pickupLat": 23.0,
        "pickupLng": 90.14,
        "pickupAddress": "Home",
        "destinationLat": 23.5,
        "destinationLng": 90.5,
        "destinationAddress": "Office",
        "offeredPrice": 250,
        "distance": "0.85",
        "user": {
          "id": "user123",
          "name": "John Doe",
          "phoneNumber": "+918234567890"
        },
        "stops": [
          {
            "sequence": 1,
            "lat": 23.2,
            "lng": 90.3,
            "address": "Gas Station"
          }
        ],
        "offers": []
      }
    ]
  }
}
```

---

### 1.3 Make Counter Offer
**Endpoint:** `POST /rides/:rideId/counter-offer`

**Description:** Driver submits a counter offer with different price.

**Request Body:**
```json
{
  "driverId": "driver456",
  "offeredPrice": 220,
  "message": "Will do it for 220, 8 minutes away"
}
```

**Response (201 Created):**
```json
{
  "statusCode": 201,
  "success": true,
  "message": "Counter offer created successfully",
  "data": {
    "id": "offer_1",
    "rideId": "ride_123",
    "driverId": "driver456",
    "offeredPrice": 220,
    "message": "Will do it for 220, 8 minutes away",
    "status": "PENDING",
    "driver": {
      "id": "driver456",
      "user": {
        "id": "user456",
        "name": "Bob Driver",
        "phoneNumber": "+919876543210"
      }
    },
    "createdAt": "2026-01-12T10:02:00Z"
  }
}
```

**Ride Status Update:** `PENDING` → `NEGOTIATING`

**Notifications Sent:**
- To User: Type `OFFER_RECEIVED`, Message: "Bob Driver offered ₹220"

**Real-Time Event:**
```
Channel: ride:ride_123:notifications
{
  "type": "OFFER_RECEIVED",
  "title": "Driver Made an Offer",
  "message": "Bob Driver offered ₹220",
  "data": { "offeredPrice": 220, "driverName": "Bob Driver" }
}
```

---

### 1.4 Accept Counter Offer
**Endpoint:** `POST /rides/:rideId/accept-offer`

**Description:** User accepts driver's counter offer.

**Request Body:**
```json
{
  "userId": "user123",
  "offerId": "offer_1"
}
```

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Offer accepted successfully",
  "data": {
    "id": "ride_123",
    "userId": "user123",
    "driverId": "driver456",
    "status": "ACCEPTED",
    "offeredPrice": 250,
    "finalPrice": 220,
    "driver": {
      "id": "driver456",
      "user": {
        "id": "user456",
        "name": "Bob Driver"
      }
    },
    "offers": [
      {
        "id": "offer_1",
        "offeredPrice": 220,
        "status": "ACCEPTED"
      }
    ]
  }
}
```

**Ride Status Update:** `NEGOTIATING` → `ACCEPTED`

**Notifications Sent:**
- To Driver: Type `OFFER_ACCEPTED`, Message: "Ride confirmed!"
- To User: Type `DRIVER_LOCATION_UPDATE`, Message: "Bob Driver is heading to your pickup"

---

### 1.5 Accept Ride Directly (No Negotiation)
**Endpoint:** `POST /rides/:rideId/accept`

**Description:** Driver accepts original offer without counter offer.

**Request Body:**
```json
{
  "driverId": "driver456"
}
```

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Ride accepted successfully",
  "data": {
    "id": "ride_123",
    "driverId": "driver456",
    "status": "ACCEPTED",
    "finalPrice": 250
  }
}
```

---

### 1.6 Get Ride Details
**Endpoint:** `GET /rides/:rideId`

**Description:** Get complete ride details including offers and stops.

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Ride fetched successfully",
  "data": {
    "id": "ride_123",
    "userId": "user123",
    "driverId": "driver456",
    "status": "ACCEPTED",
    "pickupAddress": "Home",
    "destinationAddress": "Office",
    "offeredPrice": 250,
    "finalPrice": 220,
    "user": { ... },
    "driver": { ... },
    "stops": [ ... ],
    "offers": [ ... ],
    "createdAt": "2026-01-12T10:00:00Z"
  }
}
```

---

### 1.7 Update Ride Status
**Endpoint:** `PATCH /rides/:rideId/status`

**Description:** Update ride status (start trip, complete, cancel).

**Request Body:**
```json
{
  "status": "IN_PROGRESS"
}
```

**Valid Statuses:**
- `IN_PROGRESS` - Driver has picked up user
- `COMPLETED` - Ride finished
- `CANCELLED` - Ride cancelled

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Ride status updated successfully",
  "data": {
    "id": "ride_123",
    "status": "IN_PROGRESS",
    "startedAt": "2026-01-12T10:05:00Z"
  }
}
```

**Notifications:**
- `IN_PROGRESS`: Type `RIDE_STARTED`
- `COMPLETED`: Type `RIDE_COMPLETED` with earnings/receipt
- `CANCELLED`: Type `RIDE_CANCELLED`

---

## 2. LOCATION TRACKING APIs

### 2.1 Update Driver Location
**Endpoint:** `POST /locations/update`

**Description:** Real-time driver location update.

**Request Body:**
```json
{
  "driverId": "driver456",
  "lat": 23.05,
  "lng": 90.17,
  "rideId": "ride_123"
}
```

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Location updated successfully",
  "data": {
    "driverId": "driver456",
    "lat": 23.05,
    "lng": 90.17,
    "timestamp": "2026-01-12T10:03:30Z"
  }
}
```

**Real-Time Event:**
```
Channel: ride:ride_123:location
{
  "driverId": "driver456",
  "lat": 23.05,
  "lng": 90.17,
  "timestamp": "2026-01-12T10:03:30Z"
}
```

---

### 2.2 Get Driver Location
**Endpoint:** `GET /locations/driver/:driverId`

**Description:** Get driver's current location.

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Location retrieved successfully",
  "data": {
    "driverId": "driver456",
    "lat": 23.05,
    "lng": 90.17,
    "lastUpdated": "2026-01-12T10:03:30Z",
    "isOnline": true
  }
}
```

---

### 2.3 Get Nearby Drivers
**Endpoint:** `GET /locations/nearby?lat=23.0&lng=90.14&radius=7000&limit=20`

**Description:** Find drivers near a location.

**Query Parameters:**
- `lat` (required): Latitude
- `lng` (required): Longitude
- `radius` (optional): Search radius in meters (default: 7000)
- `limit` (optional): Max results (default: 20)

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Nearby drivers retrieved successfully",
  "data": {
    "count": 3,
    "drivers": [
      {
        "driverId": "driver456",
        "distance": 850,
        "coordinates": {
          "lat": 23.05,
          "lng": 90.17
        }
      }
    ]
  }
}
```

---

### 2.4 Set Driver Online
**Endpoint:** `POST /locations/online`

**Description:** Set driver as online with location.

**Request Body:**
```json
{
  "driverId": "driver456",
  "lat": 23.05,
  "lng": 90.17
}
```

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Driver is now online",
  "data": {
    "driverId": "driver456",
    "lat": 23.05,
    "lng": 90.17,
    "timestamp": "2026-01-12T10:00:00Z"
  }
}
```

---

### 2.5 Set Driver Offline
**Endpoint:** `POST /locations/offline`

**Description:** Set driver as offline.

**Request Body:**
```json
{
  "driverId": "driver456"
}
```

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Driver is now offline"
}
```

---

### 2.6 Get Driver Online Status
**Endpoint:** `GET /locations/driver/:driverId/status`

**Description:** Check if driver is online.

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Online status retrieved",
  "data": {
    "driverId": "driver456",
    "isOnline": true
  }
}
```

---

## 3. NOTIFICATION APIs

### 3.1 Get User Notifications
**Endpoint:** `GET /notifications/user/:userId?limit=20&offset=0`

**Description:** Fetch user's notifications (paginated).

**Query Parameters:**
- `limit` (optional): Results per page (default: 20)
- `offset` (optional): Pagination offset (default: 0)

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Notifications retrieved successfully",
  "data": {
    "notifications": [
      {
        "id": "notif_1",
        "rideId": "ride_123",
        "type": "OFFER_RECEIVED",
        "title": "Driver Made an Offer",
        "message": "Bob Driver offered ₹220",
        "data": {
          "offeredPrice": 220,
          "driverName": "Bob Driver"
        },
        "isRead": false,
        "readAt": null,
        "createdAt": "2026-01-12T10:02:00Z"
      }
    ],
    "total": 25,
    "hasMore": true
  }
}
```

---

### 3.2 Get Unread Count
**Endpoint:** `GET /notifications/user/:userId/unread`

**Description:** Get count of unread notifications.

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Unread count retrieved",
  "data": {
    "unreadCount": 5
  }
}
```

---

### 3.3 Mark Notification as Read
**Endpoint:** `PATCH /notifications/:notificationId/read`

**Description:** Mark single notification as read.

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "Notification marked as read",
  "data": {
    "id": "notif_1",
    "isRead": true,
    "readAt": "2026-01-12T10:05:00Z"
  }
}
```

---

### 3.4 Mark All as Read
**Endpoint:** `PATCH /notifications/user/:userId/read-all`

**Description:** Mark all notifications as read for user.

**Response (200 OK):**
```json
{
  "statusCode": 200,
  "success": true,
  "message": "All notifications marked as read"
}
```

---

## 4. REAL-TIME WebSocket Events

### Subscribe to Notifications
```javascript
const socket = io('ws://localhost:3000')

// Subscribe to user notifications
socket.emit('subscribe', {
  channel: 'user:user123:notifications'
})

// Listen for notifications
socket.on('user:user123:notifications', (notification) => {
  console.log('Notification:', notification)
  // {
  //   "type": "OFFER_RECEIVED",
  //   "title": "Driver Made an Offer",
  //   "message": "Bob offered ₹220",
  //   "data": { "offeredPrice": 220 },
  //   "timestamp": "2026-01-12T10:02:00Z"
  // }
})
```

### Subscribe to Location Updates
```javascript
// Subscribe to ride location updates
socket.emit('subscribe', {
  channel: 'ride:ride_123:location'
})

// Receive driver location every 5 seconds
socket.on('ride:ride_123:location', (location) => {
  console.log('Driver at:', location)
  // {
  //   "driverId": "driver456",
  //   "lat": 23.05,
  //   "lng": 90.17,
  //   "timestamp": "2026-01-12T10:03:30Z"
  // }
  updateMapMarker(location)
})
```

---

## Notification Types

| Type | Sent To | Trigger | Data |
|------|---------|---------|------|
| `RIDE_REQUESTED` | Nearby Drivers | User creates ride | Ride details, pickup, destination |
| `OFFER_RECEIVED` | User | Driver makes offer | Driver name, offered price |
| `OFFER_ACCEPTED` | Driver | User accepts offer | User name, ride details |
| `OFFER_REJECTED` | Driver | User rejects offer | Rejection reason |
| `OFFER_COUNTER` | Driver | User counters price | Countered price |
| `DRIVER_ARRIVED` | User | Driver at pickup | Driver name, vehicle details |
| `RIDE_STARTED` | User | Driver starts trip | Driver name, estimated duration |
| `STOP_REACHED` | User & Driver | At intermediate stop | Stop address, sequence |
| `RIDE_COMPLETED` | User & Driver | Ride finished | Final price, duration, earnings |
| `RIDE_CANCELLED` | User & Driver | Ride cancelled | Cancellation reason |
| `DRIVER_LOCATION_UPDATE` | User | Driver location change | Driver lat/lng, distance, ETA |

---

## Error Responses

### 400 Bad Request
```json
{
  "statusCode": 400,
  "success": false,
  "message": "Missing required field: driverId"
}
```

### 404 Not Found
```json
{
  "statusCode": 404,
  "success": false,
  "message": "Ride not found"
}
```

### 403 Forbidden
```json
{
  "statusCode": 403,
  "success": false,
  "message": "Not authorized to view this ride"
}
```

---

## Testing with Postman

See `INTEGRATION_TEST.md` for complete Postman collection and step-by-step testing guide.

Quick test:
```bash
npm run ride:test
```
