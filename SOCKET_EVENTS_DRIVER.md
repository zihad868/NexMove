# Driver Notifications (FCM)

Socket.IO has been removed. Drivers now receive ride events through Firebase Cloud Messaging (FCM) and we persist every notification in MongoDB (`Notifications` collection). This guide shows how to register the FCM token and what payloads to expect.

## Token Registration

1. Obtain the driver device token from Firebase on the client.
2. Send the token to the backend (e.g., update the Driver's User record `fcmToken`).
3. Token is stored on `User.fcmToken`; notifications are sent only when a token exists.

> Tip: refresh tokens on app launch and when Firebase rotates them.

## Notification Types

| Event                | Sent to        | Trigger                                                 |
| -------------------- | -------------- | ------------------------------------------------------- |
| `New Ride Available` | Nearby drivers | User creates a ride; backend fan-outs to nearby drivers |
| `Offer Accepted`     | Driver         | User accepts the driver's offer or direct acceptance    |
| `Ride Started`       | User           | Driver starts trip (status → `IN_PROGRESS`)             |
| `Ride Completed`     | User & Driver  | Ride finishes (status → `COMPLETED`)                    |
| `Ride Cancelled`     | User & Driver  | Ride is cancelled (by user/driver/system)               |

## Sample Payloads

### New Ride (driver devices)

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

### Offer Accepted (driver device)

```json
{
  "notification": {
    "title": "Offer Accepted!",
    "body": "User accepted your offer. Start driving to pickup"
  },
  "data": {
    "rideId": "ride_123"
  }
}
```

### Ride Started (user device)

```json
{
  "notification": {
    "title": "Ride Started",
    "body": "John Doe has started your ride"
  },
  "data": {
    "rideId": "ride_123"
  }
}
```

## Client Handling (Example)

```javascript
import messaging from "@react-native-firebase/messaging"

// 1) Get token and send to backend
const token = await messaging().getToken()
await api.updateFcmToken({ userId: driverId, fcmToken: token })

// 2) Listen for messages
messaging().onMessage(async (remoteMessage) => {
  const { notification, data } = remoteMessage
  showInAppBanner(notification.title, notification.body, data)
})

// 3) Background/quit handled by FCM SDK notifications
```

## Backend Notes

- Uses Firebase Admin SDK (`firebase-admin`) via `fcmHelper`.
- `Notifications` are persisted before sending so history is available even if push fails.
- Sender ID we store is the initiating user (`userId`), receivers are driver `userId`s.
- No Socket.IO rooms are used; real-time comes from FCM + Redis geo for driver availability.

# Driver Socket.IO Events Guide

Complete reference for driver real-time events using Socket.IO.

---

## Why Socket.IO for Driver Online/Offline?

✅ **Instant state changes** - No HTTP round-trip delays  
✅ **Connection = presence** - Socket connected means driver is available  
✅ **Auto-offline detection** - Disconnect = automatically offline  
✅ **Real-time feedback** - Immediate confirmation to driver  
✅ **Consistent experience** - All real-time events in one connection

---

## Complete Driver Flow

### 1. Driver Starts Shift (Go Online)

**Frontend Code:**

```javascript
import { io } from "socket.io-client"

const socket = io("http://localhost:3000", {
  transports: ["websocket", "polling"],
  auth: {
    token: localStorage.getItem("driverToken"), // Optional JWT
  },
})

// Step 1: Connect
socket.on("connect", () => {
  console.log("Connected to server")

  // Step 2: Identify as driver
  socket.emit("identify", {
    userId: "driver-123",
    role: "driver",
  })

  // Step 3: Go online with current location
  navigator.geolocation.getCurrentPosition((position) => {
    socket.emit("driver-go-online", {
      driverId: "driver-123",
      lat: position.coords.latitude,
      lng: position.coords.longitude,
    })
  })
})

// Listen for success confirmation
socket.on("driver-online-success", (data) => {
  console.log("✅ You are now ONLINE")
  console.log("Status:", data.status) // "ONLINE_AVAILABLE"
  console.log("Location:", data.location)

  // Update UI - show "Online" badge
  updateDriverStatus("online")

  // Start location tracking
  startLocationUpdates()
})

// Listen for errors
socket.on("error", (error) => {
  console.error("❌ Error:", error.message)
  alert(error.message)
})
```

**Expected Response:**

```json
{
  "driverId": "driver-123",
  "status": "ONLINE_AVAILABLE",
  "location": {
    "lat": 23.8103,
    "lng": 90.4125
  },
  "timestamp": "2026-01-15T10:00:00Z"
}
```

**Backend Actions:**

- ✅ Sets driver location in Redis
- ✅ Sets driver status to `ONLINE_AVAILABLE`
- ✅ Driver can now receive ride notifications

---

### 2. Periodic Location Updates (While Online)

**Frontend Code:**

```javascript
let locationInterval

function startLocationUpdates() {
  // Update location every 5 seconds
  locationInterval = setInterval(() => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        socket.emit("driver-location", {
          driverId: "driver-123",
          rideId: currentRideId || null, // null if not in ride
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
      },
      (error) => {
        console.error("Location error:", error)
      },
      {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0,
      },
    )
  }, 5000) // Every 5 seconds
}

// Listen for location acknowledgment
socket.on("location-acked", (data) => {
  console.log("📍 Location updated")
  // Optional: Update UI indicator
})
```

**Important:**

- Send `rideId` if currently on a ride
- Send `null` or omit `rideId` if just online and available

---

### 3. Receiving Ride Notifications

**Frontend Code:**

```javascript
// Listen for new ride requests
socket.on("notification", (notification) => {
  if (notification.type === "RIDE_REQUESTED") {
    console.log("🚗 New ride available!")
    console.log("Pickup:", notification.metadata.pickup)
    console.log("Destination:", notification.metadata.destination)
    console.log("Price:", notification.metadata.offeredPrice)

    // Show notification in app
    showRideNotification({
      rideId: notification.metadata.rideId,
      pickup: notification.metadata.pickup.address,
      destination: notification.metadata.destination.address,
      price: notification.metadata.offeredPrice,
    })

    // Play notification sound
    playNotificationSound()
  }
})
```

**Sample Notification:**

```json
{
  "type": "RIDE_REQUESTED",
  "title": "New Ride Available",
  "message": "A ride request is available near you. Offered price: ₹350",
  "metadata": {
    "rideId": "ride-abc123",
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

### 4. Driver Ends Shift (Go Offline)

**Frontend Code:**

```javascript
function goOffline() {
  // Stop location updates first
  if (locationInterval) {
    clearInterval(locationInterval)
  }

  // Emit offline event
  socket.emit("driver-go-offline", {
    driverId: "driver-123",
  })
}

// Listen for success confirmation
socket.on("driver-offline-success", (data) => {
  console.log("✅ You are now OFFLINE")
  console.log("Status:", data.status) // "OFFLINE"

  // Update UI
  updateDriverStatus("offline")

  // Optionally disconnect socket
  socket.disconnect()
})

// Listen for errors (e.g., can't go offline during ride)
socket.on("error", (error) => {
  if (error.message.includes("Cannot go offline")) {
    alert("Please complete your current ride before going offline")
  }
})
```

**Important:**

- ❌ **Cannot go offline while `IN_RIDE`** status
- Must complete or cancel active ride first
- Backend will return error if attempted

---

### 5. Automatic Offline on Disconnect

**What Happens:**

```javascript
// If driver closes app or loses connection
socket.disconnect()

// Backend automatically:
// - If status was ONLINE_AVAILABLE → sets to OFFLINE
// - If status was IN_RIDE → preserves status (driver may reconnect)
```

**Reconnection Handling:**

```javascript
socket.on("reconnect", () => {
  console.log("🔄 Reconnected to server")

  // Re-identify
  socket.emit("identify", {
    userId: "driver-123",
    role: "driver",
  })

  // Check if was in active ride
  checkActiveRide().then((ride) => {
    if (ride) {
      // Resume ride - status is preserved
      resumeRide(ride)
    } else {
      // Go online again
      socket.emit("driver-go-online", {
        driverId: "driver-123",
        lat: currentLat,
        lng: currentLng,
      })
    }
  })
})
```

---

## Complete Example: Driver App Integration

```javascript
class DriverService {
  constructor(driverId) {
    this.driverId = driverId
    this.socket = null
    this.locationInterval = null
    this.isOnline = false
  }

  // Connect and go online
  async startShift() {
    return new Promise((resolve, reject) => {
      // Initialize socket
      this.socket = io("http://localhost:3000")

      this.socket.on("connect", () => {
        // Identify
        this.socket.emit("identify", {
          userId: this.driverId,
          role: "driver",
        })

        // Get current location
        navigator.geolocation.getCurrentPosition(
          (position) => {
            // Go online
            this.socket.emit("driver-go-online", {
              driverId: this.driverId,
              lat: position.coords.latitude,
              lng: position.coords.longitude,
            })
          },
          (error) => reject(error),
        )
      })

      // Listen for success
      this.socket.on("driver-online-success", (data) => {
        this.isOnline = true
        this.startLocationTracking()
        this.listenForRides()
        resolve(data)
      })

      // Listen for errors
      this.socket.on("error", (error) => {
        reject(error)
      })
    })
  }

  // Start periodic location updates
  startLocationTracking() {
    this.locationInterval = setInterval(() => {
      navigator.geolocation.getCurrentPosition((position) => {
        this.socket.emit("driver-location", {
          driverId: this.driverId,
          rideId: this.currentRideId || null,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
      })
    }, 5000)
  }

  // Listen for ride notifications
  listenForRides() {
    this.socket.on("notification", (notification) => {
      if (notification.type === "RIDE_REQUESTED") {
        this.handleNewRide(notification)
      } else if (notification.type === "OFFER_ACCEPTED") {
        this.handleOfferAccepted(notification)
      } else if (notification.type === "RIDE_CANCELLED") {
        this.handleRideCancelled(notification)
      }
    })
  }

  // Handle new ride notification
  handleNewRide(notification) {
    // Show notification to driver
    console.log("🚗 New ride:", notification.metadata)
    // Update UI, play sound, etc.
  }

  // Handle offer accepted
  handleOfferAccepted(notification) {
    console.log("✅ Your offer was accepted!")
    this.currentRideId = notification.metadata.rideId
    // Navigate to pickup location
  }

  // End shift - go offline
  async endShift() {
    return new Promise((resolve, reject) => {
      // Stop location tracking
      if (this.locationInterval) {
        clearInterval(this.locationInterval)
      }

      // Go offline
      this.socket.emit("driver-go-offline", {
        driverId: this.driverId,
      })

      // Listen for success
      this.socket.once("driver-offline-success", (data) => {
        this.isOnline = false
        this.socket.disconnect()
        resolve(data)
      })

      // Listen for errors
      this.socket.once("error", (error) => {
        reject(error)
      })
    })
  }

  // Handle connection loss
  setupReconnection() {
    this.socket.on("disconnect", () => {
      console.log("⚠️ Disconnected from server")
      this.isOnline = false
    })

    this.socket.on("reconnect", async () => {
      console.log("🔄 Reconnected to server")

      // Re-identify
      this.socket.emit("identify", {
        userId: this.driverId,
        role: "driver",
      })

      // Check if in active ride
      const activeRide = await this.checkActiveRide()

      if (activeRide) {
        // Resume ride
        this.currentRideId = activeRide.id
        this.startLocationTracking()
      } else {
        // Go online again
        await this.startShift()
      }
    })
  }

  async checkActiveRide() {
    // API call to check if driver has active ride
    const response = await fetch(
      `/api/v1/drivers/${this.driverId}/active-ride`,
      {
        headers: { Authorization: `Bearer ${this.token}` },
      },
    )
    return response.json()
  }
}

// Usage
const driverService = new DriverService("driver-123")

// Start shift
try {
  await driverService.startShift()
  console.log("✅ Online and ready for rides")
} catch (error) {
  console.error("❌ Failed to go online:", error)
}

// End shift
try {
  await driverService.endShift()
  console.log("✅ Offline")
} catch (error) {
  console.error("❌ Failed to go offline:", error)
}
```

---

## Status Flow

```
[Driver opens app]
    ↓
[Connect Socket] → emit: 'identify'
    ↓
[emit: 'driver-go-online' with location]
    ↓
[Backend sets status: ONLINE_AVAILABLE]
    ↓
[Driver receives 'driver-online-success']
    ↓
[Start location updates every 5s]
    ↓
[Receive ride notifications when nearby]
    ↓
[Driver accepts ride via REST API]
    ↓
[Backend sets status: IN_RIDE]
    ↓
[Continue location updates with rideId]
    ↓
[Complete ride via REST API]
    ↓
[Backend sets status: ONLINE_AVAILABLE]
    ↓
[Can receive new rides again]
    ↓
[emit: 'driver-go-offline']
    ↓
[Backend sets status: OFFLINE]
    ↓
[Disconnect socket]
```

---

## Error Handling

### Error: Cannot Go Offline During Ride

```json
{
  "message": "Cannot go offline while in active ride. Complete or cancel the ride first."
}
```

**Solution:** Complete or cancel the active ride first.

### Error: Invalid Coordinates

```json
{
  "message": "driver-go-online requires driverId and valid lat/lng coordinates"
}
```

**Solution:** Ensure lat is between -90 and 90, lng between -180 and 180.

### Error: Missing Driver ID

```json
{
  "message": "driver-go-offline requires driverId"
}
```

**Solution:** Always include driverId in the event payload.

---

## Best Practices

### 1. Location Permissions

```javascript
// Check permission before going online
async function checkLocationPermission() {
  if ("permissions" in navigator) {
    const result = await navigator.permissions.query({ name: "geolocation" })
    return result.state === "granted"
  }
  return false
}
```

### 2. Battery Optimization

```javascript
// Adjust update frequency based on battery
if (navigator.getBattery) {
  navigator.getBattery().then((battery) => {
    const interval = battery.level < 0.2 ? 10000 : 5000 // 10s if low battery
    setInterval(updateLocation, interval)
  })
}
```

### 3. Background Sync

```javascript
// Continue location updates when app in background (mobile)
if ("BackgroundSync" in window) {
  navigator.serviceWorker.ready.then((registration) => {
    return registration.backgroundSync.register("sync-location")
  })
}
```

### 4. Reconnection Strategy

```javascript
const socket = io({
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  reconnectionAttempts: 5,
})
```

---

## Testing

### Test Go Online

```javascript
// Browser Console or Node.js
const socket = io("http://localhost:3000")

socket.on("connect", () => {
  socket.emit("identify", { userId: "driver-test", role: "driver" })
  socket.emit("driver-go-online", {
    driverId: "driver-test",
    lat: 23.8103,
    lng: 90.4125,
  })
})

socket.on("driver-online-success", console.log)
socket.on("error", console.error)
```

### Test Go Offline

```javascript
socket.emit("driver-go-offline", { driverId: "driver-test" })
socket.on("driver-offline-success", console.log)
```

### Verify in Redis

```bash
# Check driver status
redis-cli HGET driver:driver-test status
# Should return: "ONLINE_AVAILABLE" or "OFFLINE"

# Check location
redis-cli HGETALL driver:driver-test
```

---

## Summary

| Event                    | Purpose                         | Emitted By | Listened By |
| ------------------------ | ------------------------------- | ---------- | ----------- |
| `driver-go-online`       | Set driver online with location | Driver     | Backend     |
| `driver-online-success`  | Confirm online status           | Backend    | Driver      |
| `driver-location`        | Update location (periodic)      | Driver     | Backend     |
| `driver-go-offline`      | Set driver offline              | Driver     | Backend     |
| `driver-offline-success` | Confirm offline status          | Backend    | Driver      |
| `notification`           | Ride requests, updates          | Backend    | Driver      |
| `error`                  | Validation errors               | Backend    | Driver      |

**Key Advantages:**

- ⚡ Real-time status changes
- 🔄 Automatic offline on disconnect
- ✅ Instant feedback to driver
- 🚫 Protection against going offline during ride
- 📍 Seamless location tracking
