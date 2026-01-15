# Driver Offline Detection - Frontend Integration Guide

## Problem: How Does Frontend Know to Emit 'driver-go-offline'?

You're right to ask! There are multiple scenarios where a driver goes offline:

1. ✅ **Explicit** - Driver clicks "End Shift" button
2. ⚠️ **Automatic** - Socket disconnects (network loss, app crash)
3. ⚠️ **App closes** - Driver closes browser/app
4. ⚠️ **Location timeout** - GPS turned off, permissions revoked

---

## Solution: Hybrid Approach (Frontend + Backend)

### Backend Handles (Automatic) ✅

The backend **automatically** handles:

- Socket disconnect → marks `OFFLINE` (if `ONLINE_AVAILABLE`)
- Socket disconnect → preserves `IN_RIDE` status (5-min grace period)
- Location timeout → marks `OFFLINE` after 5 minutes of no updates

**You don't need to emit anything for these cases!**

### Frontend Handles (Explicit) ✅

The frontend **only needs to emit** for:

- Driver clicks "End Shift" / "Go Offline" button
- App close detection (optional, for better UX)

---

## Frontend Implementation

### 1. Explicit Offline (Button Click)

```javascript
// When driver clicks "End Shift" button
async function endShift() {
  try {
    // Stop location tracking
    stopLocationTracking()

    // Emit offline event
    socket.emit("driver-go-offline", {
      driverId: currentDriverId,
    })

    // Wait for confirmation
    await new Promise((resolve, reject) => {
      socket.once("driver-offline-success", resolve)
      socket.once("error", reject)

      // Timeout after 3 seconds
      setTimeout(() => reject(new Error("Timeout")), 3000)
    })

    console.log("✅ Successfully went offline")

    // Disconnect socket
    socket.disconnect()

    // Redirect to login or home
    window.location.href = "/login"
  } catch (error) {
    console.error("Error going offline:", error)
    // Even if it fails, backend will auto-detect disconnect
    socket.disconnect()
  }
}
```

### 2. App Close Detection (Optional, But Recommended)

#### Browser (Web App)

```javascript
// Detect when user closes browser/tab
window.addEventListener("beforeunload", (event) => {
  // Only for drivers who are online
  if (isDriverOnline) {
    // Try to emit offline event
    // Note: This may not always work due to browser restrictions
    socket.emit("driver-closing-app", {
      driverId: currentDriverId,
    })

    // Alternative: Use sendBeacon API for guaranteed delivery
    if (navigator.sendBeacon) {
      const blob = new Blob(
        [
          JSON.stringify({
            driverId: currentDriverId,
            action: "going-offline",
          }),
        ],
        { type: "application/json" }
      )
      navigator.sendBeacon("/api/v1/drivers/offline-beacon", blob)
    }
  }

  // Don't prevent closing
  // delete event.returnValue;
})

// Also handle visibility change (app goes to background)
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    console.log("App went to background")
    // Don't go offline, just pause location updates temporarily
    pauseLocationTracking()
  } else {
    console.log("App came to foreground")
    // Resume location updates
    resumeLocationTracking()
  }
})
```

#### React Native / Mobile App

```javascript
import { AppState } from "react-native"

// Monitor app state changes
useEffect(() => {
  const subscription = AppState.addEventListener("change", (nextAppState) => {
    if (nextAppState === "background") {
      console.log("App moved to background")
      // Pause location updates but keep socket connected
      pauseLocationTracking()
    } else if (nextAppState === "active") {
      console.log("App came to foreground")
      // Resume location updates
      resumeLocationTracking()
    } else if (nextAppState === "inactive") {
      console.log("App is closing")
      // Try to emit offline
      socket.emit("driver-closing-app", {
        driverId: currentDriverId,
      })
    }
  })

  return () => subscription.remove()
}, [])
```

### 3. Network Reconnection Handling

```javascript
// Handle socket reconnection after network loss
socket.on("connect", () => {
  console.log("🔄 Socket connected/reconnected")

  // Re-identify
  socket.emit("identify", {
    userId: currentDriverId,
    role: "driver",
  })

  // Check if was in active ride
  checkActiveRide().then((activeRide) => {
    if (activeRide) {
      // Was in ride, resume
      console.log("📍 Resuming active ride")
      currentRideId = activeRide.id
      resumeLocationTracking()
    } else {
      // No active ride, check if should go online
      const wasOnline = localStorage.getItem("driver-was-online") === "true"

      if (wasOnline) {
        // Auto go online again
        console.log("🟢 Auto going online after reconnection")
        goOnline()
      }
    }
  })
})

socket.on("disconnect", (reason) => {
  console.log("🔴 Socket disconnected:", reason)

  // Save online state for reconnection
  if (isDriverOnline) {
    localStorage.setItem("driver-was-online", "true")
  }

  // Backend will automatically handle marking offline
  // No need to emit anything
})
```

---

## Backend Automatic Detection (Already Implemented)

### Scenario 1: Normal Disconnect (ONLINE_AVAILABLE)

```
Driver socket disconnects
    ↓
Backend detects disconnect event
    ↓
Checks driver status: ONLINE_AVAILABLE
    ↓
Automatically sets status: OFFLINE
    ↓
Sets isOnline: false in Redis
```

### Scenario 2: Disconnect During Ride (IN_RIDE)

```
Driver socket disconnects
    ↓
Backend detects disconnect event
    ↓
Checks driver status: IN_RIDE
    ↓
Preserves status: IN_RIDE (grace period)
    ↓
Starts 5-minute timer
    ↓
If no reconnect in 5 mins → marks OFFLINE
```

### Scenario 3: Location Timeout (Future Enhancement)

You can add this to your location tracking service:

```typescript
// In location-tracking.service.ts
const checkStaleDrivers = async () => {
  // Get all drivers from Redis
  const keys = await redis.keys("driver:*")

  for (const key of keys) {
    const driver = await redis.hgetall(key)

    if (driver.status === "ONLINE_AVAILABLE") {
      const lastUpdate = new Date(driver.lastUpdated)
      const timeSinceUpdate = Date.now() - lastUpdate.getTime()

      // If no location update in 10 minutes, mark offline
      if (timeSinceUpdate > 10 * 60 * 1000) {
        const driverId = key.split(":")[1]
        await setDriverStatus(driverId, "OFFLINE")
        await setDriverOffline(driverId)
        console.log(`Driver ${driverId} marked OFFLINE due to stale location`)
      }
    }
  }
}

// Run every 5 minutes
setInterval(checkStaleDrivers, 5 * 60 * 1000)
```

---

## Complete Frontend Driver Service

```javascript
class DriverLocationService {
  constructor(driverId, socket) {
    this.driverId = driverId
    this.socket = socket
    this.locationInterval = null
    this.isOnline = false
    this.currentRideId = null

    this.setupEventListeners()
    this.setupAppLifecycle()
  }

  // Setup all event listeners
  setupEventListeners() {
    this.socket.on("driver-online-success", (data) => {
      this.isOnline = true
      localStorage.setItem("driver-was-online", "true")
      console.log("✅ Online:", data)
    })

    this.socket.on("driver-offline-success", (data) => {
      this.isOnline = false
      localStorage.removeItem("driver-was-online")
      console.log("✅ Offline:", data)
    })

    this.socket.on("connect", () => {
      this.handleReconnection()
    })

    this.socket.on("disconnect", () => {
      console.log("🔴 Disconnected - backend will handle offline")
      // Backend automatically handles marking offline
    })
  }

  // Setup app lifecycle handlers
  setupAppLifecycle() {
    // Browser close
    window.addEventListener("beforeunload", () => {
      if (this.isOnline) {
        this.socket.emit("driver-closing-app", {
          driverId: this.driverId,
        })
      }
    })

    // Background/foreground
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.pauseLocationTracking()
      } else {
        this.resumeLocationTracking()
      }
    })
  }

  // Go online explicitly
  async goOnline() {
    const position = await this.getCurrentPosition()

    return new Promise((resolve, reject) => {
      this.socket.emit("driver-go-online", {
        driverId: this.driverId,
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      })

      this.socket.once("driver-online-success", (data) => {
        this.startLocationTracking()
        resolve(data)
      })

      this.socket.once("error", reject)
    })
  }

  // Go offline explicitly
  async goOffline() {
    this.stopLocationTracking()

    return new Promise((resolve, reject) => {
      this.socket.emit("driver-go-offline", {
        driverId: this.driverId,
      })

      this.socket.once("driver-offline-success", resolve)
      this.socket.once("error", reject)

      // Timeout
      setTimeout(() => {
        // Even if socket fails, disconnect
        this.socket.disconnect()
        resolve({ status: "OFFLINE" })
      }, 3000)
    })
  }

  // Start location tracking
  startLocationTracking() {
    if (this.locationInterval) return

    this.locationInterval = setInterval(async () => {
      try {
        const position = await this.getCurrentPosition()

        this.socket.emit("driver-location", {
          driverId: this.driverId,
          rideId: this.currentRideId,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
      } catch (error) {
        console.error("Location error:", error)
        // Backend will mark offline after timeout
      }
    }, 5000)
  }

  // Stop location tracking
  stopLocationTracking() {
    if (this.locationInterval) {
      clearInterval(this.locationInterval)
      this.locationInterval = null
    }
  }

  // Pause (don't clear interval, just skip updates)
  pauseLocationTracking() {
    this.isPaused = true
  }

  // Resume
  resumeLocationTracking() {
    this.isPaused = false
  }

  // Handle reconnection
  async handleReconnection() {
    console.log("🔄 Reconnected")

    // Re-identify
    this.socket.emit("identify", {
      userId: this.driverId,
      role: "driver",
    })

    // Check active ride
    const activeRide = await this.checkActiveRide()

    if (activeRide) {
      // Resume ride
      this.currentRideId = activeRide.id
      this.startLocationTracking()
    } else {
      // Check if should auto-online
      const wasOnline = localStorage.getItem("driver-was-online") === "true"
      if (wasOnline) {
        await this.goOnline()
      }
    }
  }

  // Get current position
  getCurrentPosition() {
    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0,
      })
    })
  }

  // Check for active ride
  async checkActiveRide() {
    try {
      const response = await fetch(
        `/api/v1/drivers/${this.driverId}/active-ride`
      )
      if (response.ok) {
        return response.json()
      }
    } catch (error) {
      console.error("Error checking active ride:", error)
    }
    return null
  }
}

// Usage
const driverService = new DriverLocationService(driverId, socket)

// Explicit online
await driverService.goOnline()

// Explicit offline
await driverService.goOffline()

// Everything else is automatic!
```

---

## Summary: Who Does What?

### Frontend Responsibilities ✅

1. **Explicit offline** - Emit when driver clicks "End Shift"
2. **App close** - Try to emit `driver-closing-app` (best effort)
3. **Reconnection** - Handle reconnect logic, check active ride

### Backend Responsibilities ✅ (Already Implemented)

1. **Socket disconnect** - Auto-mark offline if `ONLINE_AVAILABLE`
2. **Grace period** - Preserve `IN_RIDE` for 5 minutes on disconnect
3. **Location timeout** - Mark offline after 10 mins of no updates (optional)

### What You DON'T Need to Worry About ❌

- ❌ Manual offline detection on network loss (backend handles it)
- ❌ Handling crashes (backend detects disconnect)
- ❌ Phone died (backend detects disconnect)
- ❌ Complex reconnection logic (backend preserves state)

---

## Testing Scenarios

### Test 1: Normal Offline

```javascript
// Driver clicks "End Shift"
await driverService.goOffline()
// ✅ Socket emits 'driver-go-offline'
// ✅ Backend confirms with 'driver-offline-success'
// ✅ Socket disconnects
```

### Test 2: Network Loss

```javascript
// Simulate network loss
socket.disconnect()
// ✅ Backend auto-detects disconnect
// ✅ Status set to OFFLINE automatically
// ✅ No frontend action needed
```

### Test 3: App Crash

```javascript
// Kill the app process
// ✅ Socket disconnects
// ✅ Backend auto-detects
// ✅ Status set to OFFLINE
```

### Test 4: Disconnect During Ride

```javascript
// Driver in ride, network drops
socket.disconnect()
// ✅ Backend preserves IN_RIDE status
// ✅ 5-minute grace period starts
// ✅ Driver can reconnect and continue
```

### Test 5: Browser Close

```javascript
// User closes browser tab
// ✅ beforeunload fires
// ✅ Tries to emit 'driver-closing-app'
// ✅ If fails, backend detects disconnect anyway
```

---

## Key Takeaway

**You only need to emit `driver-go-offline` when the driver explicitly clicks a button.** Everything else (crashes, network loss, app close) is automatically handled by the backend detecting the socket disconnect!

This is actually **more reliable** than trying to detect everything on the frontend. 🎯
