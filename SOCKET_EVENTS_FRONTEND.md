# Frontend Notifications (FCM)

Socket.IO has been removed. Clients (user + driver apps) now receive push notifications through Firebase Cloud Messaging (FCM). All notifications are also stored in MongoDB so the inbox can be rendered from the API even if push delivery fails.

## What to Implement on the Client

1. **Get FCM token** from Firebase SDK at startup (and whenever it refreshes).
2. **Send token to backend** (associate with the authenticated user record `fcmToken`).
3. **Handle foreground messages** with an in-app banner/toast and deep link using the `data` payload.
4. **Let the OS handle background/quit** notifications (standard FCM behavior).

## Payload Shapes You Will Receive

### New Ride (to nearby drivers)

```json
{
  "notification": {
    "title": "New Ride Available",
    "body": "Offered price: ₹350"
  },
  "data": {
    "rideId": "ride_123",
    "pickupLat": "23.81",
    "pickupLng": "90.41",
    "destinationLat": "23.74",
    "destinationLng": "90.37",
    "offeredPrice": "350",
    "paymentMethod": "CASH"
  }
}
```

### Offer Accepted (to driver)

```json
{
  "notification": {
    "title": "Offer Accepted!",
    "body": "User accepted your offer"
  },
  "data": { "rideId": "ride_123" }
}
```

### Ride Started (to user)

```json
{
  "notification": {
    "title": "Ride Started",
    "body": "Driver started your ride"
  },
  "data": { "rideId": "ride_123" }
}
```

### Ride Completed (to user & driver)

```json
{
  "notification": { "title": "Ride Completed", "body": "Total: ₹420" },
  "data": { "rideId": "ride_123", "finalPrice": "420" }
}
```

### Ride Cancelled (to user & driver)

```json
{
  "notification": {
    "title": "Ride Cancelled",
    "body": "Ride cancelled by user"
  },
  "data": { "rideId": "ride_123", "cancelledBy": "user" }
}
```

## Client Snippet (React Native example)

```javascript
import messaging from "@react-native-firebase/messaging"

// Register token
const token = await messaging().getToken()
await api.updateFcmToken({ userId, fcmToken: token })

// Listen in foreground
messaging().onMessage(async (remoteMessage) => {
  const { notification, data } = remoteMessage
  showToast(notification.title, notification.body)
  navigateToRide(data.rideId)
})

// Background & quit are handled by the OS notification tray
```

## Backend Behavior (for reference)

- Uses Firebase Admin SDK (`firebase-admin`) to send FCM.
- Stores each notification in `Notifications` collection with `senderId`, `receiverId`, `title`, and `body`.
- Sender recorded is the initiating user; receivers are the intended user/driver IDs.
- No WebSocket rooms or Socket.IO events are present in this setup.

# Frontend Socket Events Reference

## Socket Events to Emit from Frontend

### 1. **identify** (Must emit first on connect)

**When:** Immediately after socket connection  
**Who:** Both User and Driver  
**Payload:**

```json
{
  "userId": "user-id-string",
  "role": "user" | "driver"
}
```

**Server Response:** None direct; joins rooms `user:{userId}` and `{role}s`

---

### 2. **driver-location** (Continuous)

**When:** Driver updates position (every 5-10 seconds or on significant movement)  
**Who:** Driver only  
**Payload:**

```json
{
  "driverId": "driver-456",
  "rideId": "ride-123",
  "lat": 23.8103,
  "lng": 90.4125
}
```

**Server Response:**

- **Direct to sender:** `location-acked` → `{ success: true }`
- **Broadcast to room `ride:ride-123`:** `location-update` → `{ driverId, lat, lng, timestamp }`
- **Redis:** Location stored in geo-index `drivers:live`
- **Error:** `error` → `{ message: "..." }`

---

### 3. **watch-ride**

**When:** User wants to track driver location in real-time  
**Who:** User/Passenger  
**Payload:**

```json
{ "rideId": "ride-123" }
```

**Server Response:**

- **Direct to sender:** `watching-ride` → `{ rideId }`
- **Setup:** Joins room `ride:ride-123` to receive location updates

---

### 4. **unwatch-ride**

**When:** User stops tracking a ride  
**Who:** User/Passenger  
**Payload:**

```json
{ "rideId": "ride-123" }
```

**Server Response:** None; leaves room `ride:ride-123`

---

### 5. **mark-notification-read**

**When:** User marks a single notification as read  
**Who:** User or Driver  
**Payload:**

```json
{ "notificationId": "notification-uuid" }
```

**Server Response:**

- **Direct to sender:** `notification-marked-read` → `{ notificationId, success: true }`
- **Error:** `error` → `{ message: "..." }`

---

### 6. **mark-all-read**

**When:** User marks all notifications as read  
**Who:** User or Driver (requires prior `identify`)  
**Payload:** None (empty)

```json
{}
```

**Server Response:**

- **Direct to sender:** `all-marked-read` → `{ success: true }`
- **Error:** `error` → `{ message: "User not identified" | "..." }`

---

### 7. **ride-status-changed**

**When:** Ride status updates (e.g., CREATED → IN_PROGRESS → COMPLETED)  
**Who:** Driver or Backend system  
**Payload:**

```json
{
  "rideId": "ride-123",
  "status": "CREATED|IN_PROGRESS|COMPLETED|CANCELLED",
  "userId": "user-456",
  "driverId": "driver-789"
}
```

**Server Response:**

- **Broadcast to `user:user-456`:** `ride-status-update` → `{ rideId, status }`
- **Broadcast to `user:driver-789`:** `ride-status-update` → `{ rideId, status }`

---

### 8. **driver-preparing-offer**

**When:** Driver is composing a counter-offer  
**Who:** Driver  
**Payload:**

```json
{
  "rideId": "ride-123",
  "driverId": "driver-456"
}
```

**Server Response:**

- **Broadcast to `ride:ride-123`:** `driver-interested` → `{ driverId }`

---

### 9. **offer-made**

**When:** Driver submits a counter-offer  
**Who:** Driver  
**Payload:**

```json
{
  "rideId": "ride-123",
  "userId": "user-456",
  "offeredPrice": 400,
  "driverName": "John Doe"
}
```

**Server Response:**

- **Broadcast to `user:user-456`:** `new-offer` → `{ rideId, offeredPrice, driverName, timestamp }`

---

### 10. **stop-reached**

**When:** Driver reaches an intermediate stop  
**Who:** Driver  
**Payload:**

```json
{
  "rideId": "ride-123",
  "stopNumber": 1,
  "stopAddress": "Banani"
}
```

**Server Response:**

- **Broadcast to `ride:ride-123`:** `stop-updated` → `{ stopNumber, stopAddress, status: "ARRIVED", timestamp }`

---

## Server Events to Listen On (Frontend)

| Event                      | From                 | Use Case                       |
| -------------------------- | -------------------- | ------------------------------ |
| `location-update`          | Room `ride:{rideId}` | Display driver location on map |
| `location-acked`           | Direct               | Confirm driver location sent   |
| `watching-ride`            | Direct               | Confirm watching started       |
| `ride-status-update`       | Room `user:{userId}` | Update ride status UI          |
| `notification`             | Room `user:{userId}` | Receive new notifications      |
| `notification-marked-read` | Direct               | Confirm notification marked    |
| `all-marked-read`          | Direct               | Confirm all marked             |
| `driver-interested`        | Room `ride:{rideId}` | Show interest indicator        |
| `new-offer`                | Room `user:{userId}` | Show offer popup               |
| `stop-updated`             | Room `ride:{rideId}` | Show stop arrival              |
| `error`                    | Direct               | Handle errors                  |

---

## Frontend Implementation Example

```typescript
import { io } from "socket.io-client"

const socket = io("http://localhost:3000", {
  transports: ["websocket", "polling"],
})

// Step 1: Identify on connect
socket.on("connect", () => {
  socket.emit("identify", {
    userId: "user-123",
    role: "user",
  })
})

// Step 2: Watch a ride
socket.emit("watch-ride", { rideId: "ride-456" })

// Step 3: Listen for location updates
socket.on("location-update", (data) => {
  console.log("Driver location:", data)
  // Update map marker with lat/lng
})

// Step 4: Driver sends continuous location
setInterval(() => {
  socket.emit("driver-location", {
    driverId: "driver-789",
    rideId: "ride-456",
    lat: 23.8103,
    lng: 90.4125,
  })
}, 5000)

// Listen for all events
socket.on("error", (error) => console.error("Socket error:", error))
socket.on("disconnect", () => console.log("Disconnected"))
```

---

## Notes

- **JSON.parse:** All payloads support both object and string format; server parses automatically.
- **Validation:** Missing or invalid fields emit an `error` event.
- **Rooms:** Events broadcast to specific rooms (e.g., `ride:123`, `user:456`, `drivers`, `users`).
- **Frequency:** Driver location should emit every 5-10 seconds or on significant movement (> 10m).
