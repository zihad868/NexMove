# Socket.IO Events Documentation
# Complete Real-time Communication Guide

> **সব Socket events বাংলায় বুঝিয়ে দেওয়া হয়েছে**

---

## 📡 Connection Setup

### Server URL
```
http://localhost:5000
```

### Client Connection (JavaScript/TypeScript)
```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  transports: ['websocket'],  // Force WebSocket (faster)
  reconnection: true,          // Auto-reconnect on disconnect
  reconnectionAttempts: 5,     // Max reconnection attempts
  reconnectionDelay: 1000,     // Wait 1s before reconnecting
  auth: {
    // Optional: Send token on connection
    token: localStorage.getItem('token')
  }
});

// Connection successful
socket.on('connect', () => {
  console.log('✅ Connected to server:', socket.id);
});

// Connection failed
socket.on('connect_error', (error) => {
  console.error('❌ Connection error:', error);
});

// Disconnected
socket.on('disconnect', (reason) => {
  console.log('⚠️ Disconnected:', reason);
});
```

---

## 🔑 REQUIRED: User Identification

### Event: `identify`
**Direction:** Client → Server
**When to use:** Immediately after connecting
**Purpose:** Tell server who you are (user or driver)

```javascript
// FOR USER
socket.emit('identify', {
  userId: '66f8a1234567890abcdef',  // User ID from login
  role: 'user'                       // Role: 'user' or 'driver'
});

// FOR DRIVER
socket.emit('identify', {
  userId: 'driverUserId123',
  role: 'driver'
});
```

**Backend Actions:**
```javascript
// Server receives and processes:
socket.data.userId = data.userId;      // Store user ID
socket.data.role = data.role;          // Store role
socket.join(`user:${data.userId}`);    // Join personal room
socket.join(`${data.role}s`);          // Join 'users' or 'drivers' room
```

**What happens:**
- ✅ Socket gets tagged with userId and role
- ✅ Joins personal room: `user:66f8a1234567890abcdef`
- ✅ Joins broadcast room: `users` (or `drivers` for drivers)
- ✅ Can now receive targeted notifications

**No response event** - Silent success

---

## 🚗 DRIVER: Online/Offline Management

### Event: `driver-go-online`
**Direction:** Client → Server
**When to use:** Driver wants to start receiving ride requests
**Purpose:** Mark driver as available and set initial location

```javascript
socket.emit('driver-go-online', {
  driverId: 'driver001',     // Driver ID from database
  lat: 23.8103,              // Current latitude
  lng: 90.4125               // Current longitude
});

// Listen for success response
socket.on('driver-online-success', (data) => {
  console.log('✅ You are now online!', data);
  // data = {
  //   driverId: 'driver001',
  //   status: 'ONLINE_AVAILABLE',
  //   location: { lat: 23.8103, lng: 90.4125 },
  //   timestamp: '2024-03-15T10:30:00Z'
  // }
});
```

**Backend Actions:**
```javascript
// 1. Update database
await prisma.driver.update({
  where: { id: driverId },
  data: { isAvailable: true }
});

// 2. Update Redis location
await redis.hset(`driver:${driverId}`, {
  lat: lat,
  lng: lng,
  isOnline: 'true',
  status: 'ONLINE_AVAILABLE',
  lastUpdated: new Date().toISOString()
});

// 3. Add to geospatial index
await redis.geoadd('drivers:live', lng, lat, `driver:${driverId}`);

// 4. Set expiration (1 hour)
await redis.expire(`driver:${driverId}`, 3600);

// 5. Send success response
socket.emit('driver-online-success', {
  driverId,
  status: 'ONLINE_AVAILABLE',
  location: { lat, lng },
  timestamp: new Date().toISOString()
});
```

**What happens:**
- ✅ Driver marked as available in database
- ✅ Location stored in Redis with geospatial index
- ✅ Driver can now receive ride notifications
- ✅ Driver appears in "nearby drivers" searches

**Error cases:**
- If validation fails, receives `error` event

---

### Event: `driver-go-offline`
**Direction:** Client → Server
**When to use:** Driver wants to stop receiving ride requests
**Purpose:** Mark driver as unavailable

```javascript
socket.emit('driver-go-offline', {
  driverId: 'driver001'
});

// Listen for success response
socket.on('driver-offline-success', (data) => {
  console.log('✅ You are now offline', data);
  // data = {
  //   driverId: 'driver001',
  //   status: 'OFFLINE',
  //   timestamp: '2024-03-15T10:30:00Z'
  // }
});
```

**Backend Actions:**
```javascript
// 1. Check if driver is currently in a ride
const driver = await locationTrackingService.getDriverStatus(driverId);

if (driver?.status === 'IN_RIDE') {
  // Cannot go offline during ride
  socket.emit('error', {
    message: 'Cannot go offline while in a ride'
  });
  return;
}

// 2. Update Redis
await redis.hset(`driver:${driverId}`, {
  isOnline: 'false',
  status: 'OFFLINE'
});

// 3. Update database
await prisma.driver.update({
  where: { id: driverId },
  data: { isAvailable: false }
});

// 4. Send success response
socket.emit('driver-offline-success', {
  driverId,
  status: 'OFFLINE',
  timestamp: new Date().toISOString()
});
```

**What happens:**
- ✅ Driver marked as unavailable
- ✅ Won't receive new ride notifications
- ✅ Not shown in "nearby drivers" searches
- ❌ **Cannot go offline if currently IN_RIDE**

---

## 📍 DRIVER: Location Updates (Real-time Tracking)

### Event: `driver-location`
**Direction:** Client → Server
**When to use:** During ride (every 5-10 seconds)
**Purpose:** Send real-time location for tracking

```javascript
// Setup: Start sending location when ride is accepted/started
let locationInterval;

function startLocationTracking(rideId) {
  locationInterval = setInterval(() => {
    // Get current GPS location
    navigator.geolocation.getCurrentPosition((position) => {

      socket.emit('driver-location', {
        driverId: 'driver001',
        rideId: rideId,                    // Current ride ID
        lat: position.coords.latitude,     // Real-time latitude
        lng: position.coords.longitude     // Real-time longitude
      });

    }, (error) => {
      console.error('GPS error:', error);
    }, {
      enableHighAccuracy: true,      // Better accuracy
      timeout: 5000,                 // 5 second timeout
      maximumAge: 0                  // Don't use cached location
    });
  }, 5000); // Send every 5 seconds
}

// Listen for acknowledgment (optional)
socket.on('location-acked', (data) => {
  // data = { success: true }
  console.log('📍 Location received by server');
});

// Stop tracking when ride ends
function stopLocationTracking() {
  if (locationInterval) {
    clearInterval(locationInterval);
    locationInterval = null;
  }
}
```

**Backend Actions:**
```javascript
// 1. Update Redis location
await redis.hset(`driver:${driverId}`, {
  lat: lat.toString(),
  lng: lng.toString(),
  lastUpdated: new Date().toISOString()
});

// 2. Update geospatial index
await redis.geoadd('drivers:live', lng, lat, `driver:${driverId}`);

// 3. Broadcast to all users watching this ride
io.to(`ride:${rideId}`).emit('location-update', {
  driverId: driverId,
  lat: lat,
  lng: lng,
  timestamp: new Date().toISOString()
});

// 4. Send acknowledgment to driver
socket.emit('location-acked', { success: true });
```

**What happens:**
- ✅ Location updated in Redis (fast)
- ✅ Geospatial index updated for searches
- ✅ **All users watching the ride receive update**
- ✅ User's map updates with driver position

**Best Practices:**
- Send every 5-10 seconds during ride
- Use high accuracy GPS
- Handle GPS errors gracefully
- Stop updates when ride ends

---

## 👁️ USER: Watch Ride (Receive Location Updates)

### Event: `watch-ride`
**Direction:** Client → Server
**When to use:** User wants to track ride in real-time
**Purpose:** Start receiving driver location updates

```javascript
// Start watching when ride is accepted
socket.emit('watch-ride', {
  rideId: '66f8b9876543210fedcba'
});

// Listen for confirmation
socket.on('watching-ride', (data) => {
  console.log('👁️ Now watching ride:', data.rideId);
  // data = { rideId: '66f8b9876543210fedcba' }
});

// Now listen for location updates
socket.on('location-update', (data) => {
  console.log('📍 Driver location:', data);
  // data = {
  //   driverId: 'driver001',
  //   lat: 23.8120,
  //   lng: 90.4180,
  //   timestamp: '2024-03-15T10:35:00Z'
  // }

  // Update driver marker on map
  updateDriverMarkerOnMap({
    position: { lat: data.lat, lng: data.lng },
    timestamp: data.timestamp
  });

  // Calculate ETA
  const eta = calculateETA(userLocation, { lat: data.lat, lng: data.lng });
  showETA(eta);
});
```

**Backend Actions:**
```javascript
// Join ride-specific room
socket.join(`ride:${rideId}`);

// Send confirmation
socket.emit('watching-ride', { rideId });
```

**What happens:**
- ✅ Socket joins room: `ride:66f8b9876543210fedcba`
- ✅ Receives all `location-update` events for this ride
- ✅ Updates every time driver sends location (5-10s)

**Stop watching:**
```javascript
socket.emit('unwatch-ride', {
  rideId: '66f8b9876543210fedcba'
});

// Stop listening for updates
socket.off('location-update');
```

---

### Event: `unwatch-ride`
**Direction:** Client → Server
**When to use:** User stops tracking ride (ride ended or changed screen)
**Purpose:** Stop receiving location updates

```javascript
socket.emit('unwatch-ride', {
  rideId: '66f8b9876543210fedcba'
});
```

**Backend Actions:**
```javascript
// Leave ride room
socket.leave(`ride:${rideId}`);
```

**What happens:**
- ✅ Socket leaves room
- ✅ No more location updates received
- ✅ Reduces unnecessary data transfer

**No response event** - Silent success

---

## 🔔 Ride Status Updates

### Event: `ride-status-changed`
**Direction:** Client → Server
**When to use:** When ride status changes (start, complete, cancel)
**Purpose:** Broadcast status change to relevant parties

```javascript
// Typically called from API success callbacks
socket.emit('ride-status-changed', {
  rideId: '66f8b9876543210fedcba',
  status: 'IN_PROGRESS',           // New status
  userId: 'userId123',             // User ID
  driverId: 'driver001'            // Driver ID
});
```

**Backend Actions:**
```javascript
// Emit to user's room
io.to(`user:${userId}`).emit('ride-status-update', {
  rideId: rideId,
  status: status
});

// Emit to driver's room
io.to(`user:${driverId}`).emit('ride-status-update', {
  rideId: rideId,
  status: status
});
```

**Listen for status updates:**
```javascript
socket.on('ride-status-update', (data) => {
  console.log('🚗 Ride status changed:', data);
  // data = {
  //   rideId: '66f8b9876543210fedcba',
  //   status: 'IN_PROGRESS'
  // }

  // Update UI based on status
  switch (data.status) {
    case 'ACCEPTED':
      showDriverDetails();
      break;
    case 'IN_PROGRESS':
      startLiveTracking();
      break;
    case 'COMPLETED':
      showCompletionScreen();
      stopLocationTracking();
      break;
    case 'CANCELLED':
      showCancellationMessage();
      break;
  }
});
```

**Status values:**
- `PENDING`: Waiting for driver
- `NEGOTIATING`: Driver made counter-offer
- `ACCEPTED`: Driver accepted
- `IN_PROGRESS`: Ride started
- `COMPLETED`: Ride finished
- `CANCELLED`: Ride cancelled

---

## 📬 General Notifications

### Event: `notification` (Receive Only)
**Direction:** Server → Client
**When to use:** Server sends important updates
**Purpose:** Display notifications to user

```javascript
socket.on('notification', (data) => {
  console.log('🔔 Notification:', data);

  // data structure varies by type:
  // {
  //   type: 'RIDE_ACCEPTED' | 'RIDE_STARTED' | 'RIDE_COMPLETED' | 'NEW_OFFER_RECEIVED' | etc.
  //   title: 'Notification title',
  //   body: 'Notification message',
  //   rideId: 'ride123',
  //   ... other relevant data
  // }

  // Show notification
  showNotification({
    title: data.title,
    body: data.body,
    icon: getIconForType(data.type)
  });

  // Handle based on type
  switch (data.type) {
    case 'RIDE_ACCEPTED':
      // Navigate to ride tracking screen
      navigateToRideTracking(data.rideId);
      break;

    case 'NEW_OFFER_RECEIVED':
      // Show offer dialog
      showOfferDialog(data.offerId, data.offeredPrice);
      break;

    case 'RIDE_STARTED':
      // Update UI
      updateRideStatus('IN_PROGRESS');
      break;

    case 'RIDE_COMPLETED':
      // Show completion screen
      showRideCompletion(data.finalPrice, data.duration);
      break;
  }
});
```

**Notification Types:**

1. **RIDE_ACCEPTED** (User receives)
```javascript
{
  type: 'RIDE_ACCEPTED',
  rideId: 'ride123',
  driver: {
    id: 'driver001',
    name: 'Driver Khan',
    phone: '+8801987654321',
    vehicle: 'Toyota Corolla 2020'
  },
  finalPrice: 550
}
```

2. **NEW_OFFER_RECEIVED** (User receives)
```javascript
{
  type: 'NEW_OFFER_RECEIVED',
  rideId: 'ride123',
  offer: {
    id: 'offer001',
    driverId: 'driver001',
    driverName: 'Driver Khan',
    offeredPrice: 600,
    message: 'I am nearby'
  }
}
```

3. **RIDE_STARTED** (User receives)
```javascript
{
  type: 'RIDE_STARTED',
  rideId: 'ride123',
  startedAt: '2024-03-15T10:22:00Z'
}
```

4. **RIDE_COMPLETED** (Both receive)
```javascript
{
  type: 'RIDE_COMPLETED',
  rideId: 'ride123',
  finalPrice: 550,
  duration: 30,
  completedAt: '2024-03-15T10:52:00Z'
}
```

---

## ⚠️ Error Handling

### Event: `error` (Receive Only)
**Direction:** Server → Client
**When to use:** Server encounters validation or business logic errors
**Purpose:** Inform client about errors

```javascript
socket.on('error', (data) => {
  console.error('❌ Socket error:', data);
  // data = {
  //   message: 'Error message explaining what went wrong'
  // }

  // Show error to user
  showErrorMessage(data.message);
});
```

**Common error scenarios:**
- Invalid coordinates
- Driver not found
- Ride not found
- Cannot go offline during ride
- Permission denied

---

## 🔌 Connection Management

### Event: `disconnect` (Automatic)
**Direction:** Client → Server (automatic)
**When it happens:** Connection is lost
**Purpose:** Cleanup on server

```javascript
// Client side - detect disconnection
socket.on('disconnect', (reason) => {
  console.log('⚠️ Disconnected:', reason);

  // Reasons:
  // - 'io server disconnect': Server forced disconnect
  // - 'io client disconnect': Client called socket.disconnect()
  // - 'ping timeout': Server didn't receive ping in time
  // - 'transport close': Connection closed
  // - 'transport error': Connection error

  // Handle based on reason
  if (reason === 'io server disconnect') {
    // Server kicked us out, need to reconnect manually
    socket.connect();
  }
  // Auto-reconnect will handle other cases

  // Update UI
  showDisconnectedMessage();
});

// Reconnecting
socket.on('reconnect', (attemptNumber) => {
  console.log('✅ Reconnected after', attemptNumber, 'attempts');

  // Re-identify after reconnection
  socket.emit('identify', {
    userId: localStorage.getItem('userId'),
    role: localStorage.getItem('userRole')
  });

  // Re-join rooms if needed
  const currentRideId = localStorage.getItem('currentRideId');
  if (currentRideId) {
    socket.emit('watch-ride', { rideId: currentRideId });
  }

  // Update UI
  hideDisconnectedMessage();
});

// Reconnection failed
socket.on('reconnect_failed', () => {
  console.error('❌ Reconnection failed');
  showReconnectFailedMessage();
});
```

**Backend Actions on Disconnect:**
```javascript
// For drivers
if (socket.data.role === 'driver') {
  const driverId = socket.data.driverId;
  const status = await locationTrackingService.getDriverStatus(driverId);

  if (status === 'ONLINE_AVAILABLE') {
    // Immediately mark offline
    await locationTrackingService.setDriverOffline(driverId);
  } else if (status === 'IN_RIDE') {
    // Give 5 minute grace period
    setTimeout(async () => {
      // Check if driver reconnected
      const stillDisconnected = !isDriverConnected(driverId);
      if (stillDisconnected) {
        await locationTrackingService.setDriverOffline(driverId);
      }
    }, 5 * 60 * 1000); // 5 minutes
  }
}
```

**What happens:**
- ✅ For available drivers: Immediately mark offline
- ✅ For in-ride drivers: 5 minute grace period
- ✅ Client auto-reconnects (if configured)
- ✅ Need to re-identify after reconnection

---

### Event: `driver-closing-app`
**Direction:** Client → Server
**When to use:** Driver explicitly closes app
**Purpose:** Graceful shutdown

```javascript
// Call before app closes
window.addEventListener('beforeunload', () => {
  socket.emit('driver-closing-app', {
    driverId: 'driver001'
  });
});

// Or in app close handler
function onAppClose() {
  socket.emit('driver-closing-app', {
    driverId: 'driver001'
  });
  socket.disconnect();
}
```

**Backend Actions:**
```javascript
// Best-effort offline handling
await locationTrackingService.handleDriverClosingApp(driverId);
```

**What happens:**
- ✅ Attempts to gracefully set driver offline
- ✅ More reliable than relying on disconnect event
- ✅ Recommended for mobile apps

---

## 📊 Complete Event Summary

### Client → Server Events

| Event | Role | Purpose | Frequency |
|-------|------|---------|-----------|
| `identify` | Both | Identify user/driver | Once per connection |
| `driver-go-online` | Driver | Start accepting rides | Once when going online |
| `driver-go-offline` | Driver | Stop accepting rides | Once when going offline |
| `driver-location` | Driver | Send location | Every 5-10s during ride |
| `watch-ride` | User | Start tracking ride | Once when ride accepted |
| `unwatch-ride` | User | Stop tracking ride | Once when leaving screen |
| `ride-status-changed` | Both | Notify status change | When status changes |
| `driver-closing-app` | Driver | Graceful shutdown | Once on app close |

### Server → Client Events

| Event | Recipient | Purpose | When Sent |
|-------|-----------|---------|-----------|
| `driver-online-success` | Driver | Confirm online status | After going online |
| `driver-offline-success` | Driver | Confirm offline status | After going offline |
| `watching-ride` | User | Confirm watching | After joining ride room |
| `location-update` | User (in ride room) | Driver location | Every 5-10s during ride |
| `location-acked` | Driver | Location received | After each location update |
| `ride-status-update` | Both | Status changed | When ride status changes |
| `notification` | Both | Important updates | Various triggers |
| `error` | Both | Error occurred | On validation/logic errors |

---

## 🎯 Complete User Flow with Socket Events

### 1. **USER: Create Ride**
```javascript
// 1. Connect and identify
socket.connect();
socket.emit('identify', { userId, role: 'user' });

// 2. Create ride via API
POST /api/v1/rides
// ... ride created, drivers notified via FCM

// 3. Wait for notifications
socket.on('notification', (data) => {
  if (data.type === 'RIDE_ACCEPTED') {
    // Driver accepted!
    // 4. Start watching ride
    socket.emit('watch-ride', { rideId: data.rideId });
  }
});

// 5. Track driver in real-time
socket.on('location-update', (data) => {
  // Update map
});

// 6. Ride starts
socket.on('ride-status-update', (data) => {
  if (data.status === 'IN_PROGRESS') {
    // Ride started
  }
});

// 7. Ride completes
socket.on('ride-status-update', (data) => {
  if (data.status === 'COMPLETED') {
    // Stop watching
    socket.emit('unwatch-ride', { rideId: data.rideId });
  }
});
```

### 2. **DRIVER: Accept and Complete Ride**
```javascript
// 1. Connect and identify
socket.connect();
socket.emit('identify', { userId, role: 'driver' });

// 2. Go online
socket.emit('driver-go-online', {
  driverId,
  lat: 23.8103,
  lng: 90.4125
});

// 3. Accept ride via API
POST /api/v1/rides/:rideId/accept

// 4. Start sending location
startLocationTracking(rideId);

// 5. Start ride via API
PATCH /api/v1/rides/:rideId/start

// 6. Complete ride via API
PATCH /api/v1/rides/:rideId/complete

// 7. Stop location updates
stopLocationTracking();

// 8. Go offline (or stay online for next ride)
socket.emit('driver-go-offline', { driverId });
```

---

## 💡 Best Practices

### 1. **Always Identify After Connecting**
```javascript
socket.on('connect', () => {
  socket.emit('identify', {
    userId: localStorage.getItem('userId'),
    role: localStorage.getItem('userRole')
  });
});
```

### 2. **Handle Reconnections**
```javascript
socket.on('reconnect', () => {
  // Re-identify
  socket.emit('identify', { userId, role });

  // Rejoin rooms if needed
  if (isTrackingRide) {
    socket.emit('watch-ride', { rideId: currentRideId });
  }
});
```

### 3. **Clean Up on Unmount (React)**
```javascript
useEffect(() => {
  // Setup listeners
  socket.on('notification', handleNotification);
  socket.on('location-update', handleLocationUpdate);

  // Cleanup
  return () => {
    socket.off('notification', handleNotification);
    socket.off('location-update', handleLocationUpdate);
  };
}, []);
```

### 4. **Efficient Location Tracking**
```javascript
// Only send during ride
let trackingInterval = null;

function startTracking(rideId) {
  trackingInterval = setInterval(() => {
    getCurrentPosition().then(coords => {
      socket.emit('driver-location', {
        driverId,
        rideId,
        lat: coords.latitude,
        lng: coords.longitude
      });
    });
  }, 5000); // 5 seconds
}

function stopTracking() {
  if (trackingInterval) {
    clearInterval(trackingInterval);
    trackingInterval = null;
  }
}
```

### 5. **Error Handling**
```javascript
socket.on('error', (data) => {
  console.error('Socket error:', data);
  // Show user-friendly message
  toast.error(data.message);
});

socket.on('connect_error', (error) => {
  console.error('Connection error:', error);
  // Retry or show offline message
});
```

---

## 🧪 Testing Socket Events (Postman/Insomnia)

**Note:** Postman v10+ supports Socket.IO

1. **Create new Socket.IO request**
2. **Connect to:** `http://localhost:5000`
3. **Emit events:**
   ```json
   // Event: identify
   {
     "userId": "66f8a1234567890abcdef",
     "role": "user"
   }

   // Event: watch-ride
   {
     "rideId": "66f8b9876543210fedcba"
   }
   ```

4. **Listen for events:**
   - `watching-ride`
   - `location-update`
   - `notification`
   - `error`

---

**Documentation Version**: 1.0
**Last Updated**: March 15, 2024
**Socket.IO Version**: 4.8.3
