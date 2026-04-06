# Socket.IO — Postman Testing Guide
# Postman দিয়ে Socket Test করার Complete Guide

---

## Postman Setup (একবার করলেই হবে)

```
1. Postman খুলুন
2. New → Socket.IO
3. URL দিন: http://localhost:5000
4. Connect বাটন চাপুন
5. নিচে "Events" ট্যাবে গিয়ে listen করার events add করুন
```

**Listen করার জন্য এই events যোগ করুন (Events ট্যাবে):**
```
driver-online-success
driver-offline-success
watching-ride
location-update
location-acked
ride-status-update
notification
error
```

---

## USER FLOW — Serial Order

---

### EVENT 1: identify (সবার আগে এটা করতে হবে)

**Event Name:**
```
identify
```

**Body:**
```json
{
  "userId": "66f8a1234567890abcdef",
  "role": "user"
}
```

**কোনো response আসবে না** — server চুপ থাকবে, কিন্তু room এ join হয়ে যাবে।

---

### EVENT 2: watch-ride (Ride accept হওয়ার পর)

**Event Name:**
```
watch-ride
```

**Body:**
```json
{
  "rideId": "66f8b9876543210fedcba"
}
```

**Listen করুন → `watching-ride`:**
```json
{
  "rideId": "66f8b9876543210fedcba"
}
```

---

### EVENT 3: ride-status-changed (status পরিবর্তন জানাতে)

**Event Name:**
```
ride-status-changed
```

**Body:**
```json
{
  "rideId": "66f8b9876543210fedcba",
  "status": "IN_PROGRESS",
  "userId": "66f8a1234567890abcdef",
  "driverId": "driver001"
}
```

**Listen করুন → `ride-status-update`:**
```json
{
  "rideId": "66f8b9876543210fedcba",
  "status": "IN_PROGRESS"
}
```

---

### EVENT 4: unwatch-ride (Ride শেষ হলে)

**Event Name:**
```
unwatch-ride
```

**Body:**
```json
{
  "rideId": "66f8b9876543210fedcba"
}
```

**কোনো response আসবে না** — room থেকে leave হয়ে যাবে।

---

---

## DRIVER FLOW — Serial Order

---

### EVENT 1: identify (সবার আগে এটা করতে হবে)

**Event Name:**
```
identify
```

**Body:**
```json
{
  "userId": "driverUserId123",
  "role": "driver"
}
```

**কোনো response আসবে না**

---

### EVENT 2: driver-go-online

**Event Name:**
```
driver-go-online
```

**Body:**
```json
{
  "driverId": "driver001",
  "lat": 23.8103,
  "lng": 90.4125
}
```

**Listen করুন → `driver-online-success`:**
```json
{
  "driverId": "driver001",
  "status": "ONLINE_AVAILABLE",
  "location": {
    "lat": 23.8103,
    "lng": 90.4125
  },
  "timestamp": "2024-03-15T10:30:00.000Z"
}
```

---

### EVENT 3: driver-location (Ride চলার সময় বারবার পাঠাতে হবে)

**Event Name:**
```
driver-location
```

**Body:**
```json
{
  "driverId": "driver001",
  "rideId": "66f8b9876543210fedcba",
  "lat": 23.8120,
  "lng": 90.4180
}
```

**Listen করুন → `location-acked`:**
```json
{
  "success": true
}
```

> User এর socket এ যাবে → `location-update` event

---

### EVENT 4: driver-go-offline

**Event Name:**
```
driver-go-offline
```

**Body:**
```json
{
  "driverId": "driver001"
}
```

**Listen করুন → `driver-offline-success`:**
```json
{
  "driverId": "driver001",
  "status": "OFFLINE",
  "timestamp": "2024-03-15T11:00:00.000Z"
}
```

> ⚠️ IN_RIDE অবস্থায় offline হলে `error` event আসবে।

---

### EVENT 5: driver-closing-app (App বন্ধ করার আগে)

**Event Name:**
```
driver-closing-app
```

**Body:**
```json
{
  "driverId": "driver001"
}
```

**কোনো response আসবে না**

---

---

## দুটো Postman Window দিয়ে Full Test

```
Window 1 → User হিসেবে connect
Window 2 → Driver হিসেবে connect
```

### Step-by-step:

```
[Window 1 - User]
1. Connect করুন
2. Events add করুন: watching-ride, location-update, notification, ride-status-update
3. Emit → identify  { userId: "userId123", role: "user" }

[Window 2 - Driver]
4. Connect করুন
5. Events add করুন: driver-online-success, driver-offline-success, location-acked
6. Emit → identify  { userId: "driverUserId456", role: "driver" }
7. Emit → driver-go-online  { driverId: "driver001", lat: 23.81, lng: 90.41 }
   ✅ Window 2 তে driver-online-success আসবে

[API - Postman REST]
8. POST /api/v1/rides → ride create করুন
   ✅ Drivers এর phone এ FCM notification যাবে

[Window 2 - Driver]
9. GET /api/v1/rides/available → available rides দেখুন
10. POST /api/v1/rides/:rideId/accept → ride accept করুন

[Window 1 - User]
   ✅ notification event আসবে (RIDE_ACCEPTED)
11. Emit → watch-ride  { rideId: "rideId123" }
    ✅ watching-ride confirmation আসবে

[Window 2 - Driver]
12. Emit → driver-location  { driverId, rideId, lat: 23.82, lng: 90.42 }
    ✅ Window 2 তে location-acked আসবে
    ✅ Window 1 তে location-update আসবে ← Real-time tracking কাজ করছে

[API - REST]
13. PATCH /api/v1/rides/:rideId/start  { status: "IN_PROGRESS" }
    ✅ Window 1 তে ride-status-update আসবে

14. PATCH /api/v1/rides/:rideId/complete  { status: "COMPLETED" }
    ✅ Window 1 ও Window 2 তে notification আসবে

[Window 1 - User]
15. Emit → unwatch-ride  { rideId: "rideId123" }

[Window 2 - Driver]
16. Emit → driver-go-offline  { driverId: "driver001" }
    ✅ driver-offline-success আসবে
```

---

## Quick Reference Table

| Order | Event Name | Direction | Body Keys |
|-------|-----------|-----------|-----------|
| 1st | `identify` | Client→Server | `userId`, `role` |
| 2nd | `driver-go-online` | Driver→Server | `driverId`, `lat`, `lng` |
| 3rd | `watch-ride` | User→Server | `rideId` |
| 4th | `driver-location` | Driver→Server | `driverId`, `rideId`, `lat`, `lng` |
| 5th | `ride-status-changed` | Client→Server | `rideId`, `status`, `userId`, `driverId` |
| 6th | `unwatch-ride` | User→Server | `rideId` |
| 7th | `driver-go-offline` | Driver→Server | `driverId` |
| Last | `driver-closing-app` | Driver→Server | `driverId` |

| Event (Listen) | Who Receives | When |
|----------------|-------------|------|
| `driver-online-success` | Driver | After go-online |
| `driver-offline-success` | Driver | After go-offline |
| `watching-ride` | User | After watch-ride |
| `location-update` | User (in ride room) | Every driver-location emit |
| `location-acked` | Driver | After each location sent |
| `ride-status-update` | Both | When status changes |
| `notification` | Both | Key ride events |
| `error` | Both | Validation fails |

---

## Common Error Responses

**`error` event আসবে যখন:**

```json
// Offline during ride চেষ্টা করলে
{ "message": "Cannot go offline while in a ride" }

// Invalid coordinates দিলে
{ "message": "Invalid location coordinates" }

// Driver not found
{ "message": "Driver not found" }
```
