# HDPRO4 Backend - Complete API Endpoints Summary

## Base URL
```
http://localhost:5000/api/v1
```

---

## 1. Authentication (8 Endpoints)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/auth/signup` | ❌ | User/Driver signup |
| POST | `/auth/login` | ❌ | Login with email/password |
| POST | `/auth/verify-otp` | ❌ | Verify email OTP |
| POST | `/auth/resend-otp` | ❌ | Resend verification OTP |
| POST | `/auth/forgot-password` | ❌ | Request password reset |
| POST | `/auth/reset-password` | ❌ | Reset password with token |
| POST | `/auth/refresh-token` | ❌ | Get new access token |
| POST | `/auth/change-password` | ✅ | Change current password |

---

## 2. User Management (5 Endpoints)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/users/profile` | ✅ | Get current user profile |
| PATCH | `/users/profile` | ✅ | Update user profile |
| PATCH | `/users/fcm-token` | ✅ | Update FCM push token |
| GET | `/users/:id` | ✅ | Get user by ID (Admin) |
| GET | `/users` | ✅ | Get all users (Admin) |

---

## 3. Driver Management (7 Endpoints)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/drivers/profile` | ✅ | Get driver profile |
| PATCH | `/drivers/profile` | ✅ | Update driver profile |
| GET | `/drivers/:id` | ✅ | Get driver details with ratings |
| GET | `/drivers/nearby` | ✅ | Find nearby drivers |
| GET | `/drivers/performance` | ✅ | Get driver performance stats |
| GET | `/drivers/earnings` | ✅ | Get driver earnings report |
| GET | `/drivers` | ✅ | Get all drivers (Admin) |

---

## 4. Driver Registration - Multi-Step KYC (11 Endpoints)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/driver-registration/start` | ✅ | Start registration process |
| GET | `/driver-registration/status` | ✅ | Get current registration status |
| POST | `/driver-registration/personal-info` | ✅ | Step 1: Personal information |
| POST | `/driver-registration/document-verification` | ✅ | Step 2: ID verification (NIN/Passport) |
| POST | `/driver-registration/driver-license` | ✅ | Step 3: Driver's license |
| POST | `/driver-registration/vehicle-information` | ✅ | Step 4: Vehicle details |
| POST | `/driver-registration/vehicle-documents` | ✅ | Step 5: Vehicle registration docs |
| POST | `/driver-registration/submit` | ✅ | Submit for admin review |
| GET | `/driver-registration/pending` | ✅ | Get pending applications (Admin) |
| PATCH | `/driver-registration/:id/approve` | ✅ | Approve application (Admin) |
| PATCH | `/driver-registration/:id/reject` | ✅ | Reject application (Admin) |

---

## 5. Ride Management (17 Endpoints) ⭐ NEW FEATURES

### User Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/rides` | ✅ | Create ride request |
| GET | `/rides/:id` | ✅ | **Get ride with ALL offers** |
| GET | `/rides/user` | ✅ | Get user's ride history |
| POST | `/rides/:id/user-counter-offer` | ✅ | **🆕 User makes counter-offer** |
| POST | `/rides/:id/select-driver` | ✅ | **🆕 User selects final driver** |
| POST | `/rides/:id/accept-offer` | ✅ | Accept driver's counter-offer |
| PATCH | `/rides/:id/auto-accept` | ✅ | Toggle auto-accept |
| POST | `/rides/:id/rate` | ✅ | Rate driver after ride |
| PATCH | `/rides/:id/cancel` | ✅ | Cancel ride |

### Driver Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/rides/available` | ✅ | Get nearby available rides |
| POST | `/rides/:id/accept` | ✅ | **🆕 Accept ride (creates offer)** |
| POST | `/rides/:id/counter-offer` | ✅ | Make counter-offer |
| GET | `/rides/driver` | ✅ | Get driver's ride history |
| PATCH | `/rides/:id/start` | ✅ | Start ride (picked up user) |
| PATCH | `/rides/:id/complete` | ✅ | Complete ride |

### Admin Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| PATCH | `/rides/:id/status` | ✅ | Update ride status (Admin) |
| GET | `/rides/:id` | ✅ | View any ride details (Admin) |

---

## 6. Chat & Messaging (3 Endpoints)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/chat/send` | ✅ | Send message (REST fallback) |
| GET | `/chat/conversations` | ✅ | Get user's inbox |
| GET | `/chat/conversation/:otherUserId` | ✅ | Get chat history |

---

## 7. Notifications (4 Endpoints)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/notifications` | ✅ | Get all notifications |
| GET | `/notifications/unread` | ✅ | Get unread notifications |
| PATCH | `/notifications/:id/read` | ✅ | Mark as read |
| PATCH | `/notifications/read-all` | ✅ | Mark all as read |

---

## 8. Location Tracking (6 Endpoints)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/location/driver/update` | ✅ | Update driver location |
| GET | `/location/driver/:driverId` | ✅ | Get driver's current location |
| POST | `/location/driver/online` | ✅ | Set driver online |
| POST | `/location/driver/offline` | ✅ | Set driver offline |
| GET | `/location/driver/status` | ✅ | Get driver online status |
| GET | `/location/nearby-drivers` | ✅ | Find nearby online drivers |

---

## 9. Courier Service - Package Delivery (12 Endpoints)

### User Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/courier/deliveries` | ✅ | Create delivery request |
| GET | `/courier/deliveries/:id` | ✅ | Get delivery details |
| GET | `/courier/deliveries/user` | ✅ | Get user's deliveries |
| POST | `/courier/deliveries/:id/user-counter-offer` | ✅ | User counter-offer |
| POST | `/courier/deliveries/:id/select-courier` | ✅ | Select courier |
| POST | `/courier/deliveries/:id/rate` | ✅ | Rate courier |
| PATCH | `/courier/deliveries/:id/cancel` | ✅ | Cancel delivery |

### Courier/Driver Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/courier/deliveries/available` | ✅ | Get available deliveries |
| POST | `/courier/deliveries/:id/accept` | ✅ | Accept delivery |
| POST | `/courier/deliveries/:id/counter-offer` | ✅ | Make counter-offer |
| PATCH | `/courier/deliveries/:id/start` | ✅ | Start delivery |
| POST | `/courier/deliveries/:id/complete` | ✅ | Complete with PIN verification |

---

## 10. Freight Service - Cargo/Truck Delivery (12 Endpoints)

### User Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/freight/deliveries` | ✅ | Create freight request |
| GET | `/freight/deliveries/:id` | ✅ | Get freight details |
| GET | `/freight/deliveries/user` | ✅ | Get user's freight history |
| POST | `/freight/deliveries/:id/user-counter-offer` | ✅ | User counter-offer |
| POST | `/freight/deliveries/:id/select-driver` | ✅ | Select driver |
| POST | `/freight/deliveries/:id/rate` | ✅ | Rate driver |
| PATCH | `/freight/deliveries/:id/cancel` | ✅ | Cancel freight |

### Driver Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/freight/deliveries/available` | ✅ | Get available freight |
| POST | `/freight/deliveries/:id/accept` | ✅ | Accept freight |
| POST | `/freight/deliveries/:id/counter-offer` | ✅ | Make counter-offer |
| PATCH | `/freight/deliveries/:id/start` | ✅ | Start freight delivery |
| POST | `/freight/deliveries/:id/complete` | ✅ | Complete delivery |

---

## 11. Driver Hiring - Multi-Day Driver Rental (13 Endpoints)

### User Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/driver-hiring` | ✅ | Create hiring request |
| GET | `/driver-hiring/:id` | ✅ | Get hiring details |
| GET | `/driver-hiring/user` | ✅ | Get user's hiring history |
| POST | `/driver-hiring/:id/user-counter-offer` | ✅ | User counter-offer |
| POST | `/driver-hiring/:id/select-driver` | ✅ | Select driver |
| POST | `/driver-hiring/:id/rate` | ✅ | Rate driver |
| PATCH | `/driver-hiring/:id/cancel` | ✅ | Cancel hiring |

### Driver Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/driver-hiring/available` | ✅ | Get available hiring requests |
| POST | `/driver-hiring/:id/accept` | ✅ | Accept hiring |
| POST | `/driver-hiring/:id/counter-offer` | ✅ | Make counter-offer |
| PATCH | `/driver-hiring/:id/start` | ✅ | Start service |
| PATCH | `/driver-hiring/:id/complete` | ✅ | Complete service |
| GET | `/driver-hiring/driver` | ✅ | Get driver's hiring history |

---

## 12. File Upload (1 Endpoint)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/upload` | ✅ | Upload image/document |

**Body:** `multipart/form-data`
**Field:** `file`
**Returns:** `{ url: "https://..." }`

---

## 13. Pricing Configuration (3 Endpoints)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/pricing/config` | ❌ | Get current pricing config |
| POST | `/pricing/calculate` | ❌ | Calculate price for route |
| PATCH | `/pricing/config` | ✅ | Update pricing (Admin) |

---

## 14. WebSocket Events

### Connection
```javascript
const socket = io('http://localhost:5000');

// Identify
socket.emit('identify', {
  userId: 'user_123',
  role: 'user' // or 'driver'
});
```

### Driver Events
```javascript
// Go online
socket.emit('driver-go-online', { userId, lat, lng });

// Update location (every ~5s)
socket.emit('driver-location', { userId, lat, lng, heading });

// Go offline
socket.emit('driver-go-offline', { userId });
```

### User Events
```javascript
// Watch ride
socket.emit('watch-ride', { rideId });

// Receive driver location
socket.on('driver-location-update', (data) => {
  console.log(data); // { rideId, driverId, lat, lng, heading }
});

// Stop watching
socket.emit('unwatch-ride', { rideId });
```

### Chat Events
```javascript
// Join chat
socket.emit('join-chat', { contextId, contextType: 'ride' });

// Send message
socket.emit('send-message', { receiverId, content, rideId });

// Receive message
socket.on('new-message', (data) => {
  console.log(data); // { senderId, content, ... }
});

// Mark as read
socket.emit('mark-read', { messageIds: ['msg_1', 'msg_2'] });
```

### Notification Events
```javascript
// Listen for all notifications
socket.on('notification', (data) => {
  console.log(data);
  // Types:
  // - New ride available
  // - Driver accepted
  // - Counter-offer received
  // - Ride started/completed
  // - Rating received
  // - Driver selected/rejected
});
```

---

## Environment Variables for Postman

```
BASE_URL = http://localhost:5000/api/v1
USER_TOKEN = (auto-captured after login)
DRIVER_TOKEN = (auto-captured after driver login)
ADMIN_TOKEN = (auto-captured after admin login)
RIDE_ID = (auto-captured after ride creation)
DRIVER_ID = (auto-captured)
DELIVERY_ID = (auto-captured)
FREIGHT_ID = (auto-captured)
HIRING_ID = (auto-captured)
COURIER_ID = (auto-captured)
UPLOAD_URL = (auto-captured after upload)
```

---

## Quick Test Flow

### 1. User Journey (Ride)
```
1. POST /auth/signup (User)
2. POST /auth/verify-otp
3. POST /auth/login
4. POST /rides (Create ride)
5. GET /rides/:id (View offers)
6. POST /rides/:id/user-counter-offer (Negotiate)
7. POST /rides/:id/select-driver (Choose driver)
8. [WebSocket: Watch ride location]
9. [Wait for ride completion]
10. POST /rides/:id/rate (Rate driver)
```

### 2. Driver Journey (Ride)
```
1. POST /auth/signup (Driver)
2. POST /driver-registration/start
3. POST /driver-registration/personal-info
4. POST /driver-registration/document-verification
5. POST /driver-registration/driver-license
6. POST /driver-registration/vehicle-information
7. POST /driver-registration/vehicle-documents
8. POST /driver-registration/submit
9. [Admin approves]
10. POST /auth/login
11. [WebSocket: driver-go-online]
12. GET /rides/available
13. POST /rides/:id/accept (Make offer)
14. [Wait for user selection]
15. PATCH /rides/:id/start
16. PATCH /rides/:id/complete
```

---

## Authentication

Most endpoints require JWT token in header:
```
Authorization: Bearer <token>
```

**Roles:**
- `USER` - Regular users and drivers (drivers are users with `Driver` profile)
- `ADMIN` - Admin access
- `SUPER_ADMIN` - Super admin access

---

## Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized (no token or invalid) |
| 403 | Forbidden (wrong role) |
| 404 | Not Found |
| 500 | Internal Server Error |

---

## Response Format

**Success:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation successful",
  "data": { ... }
}
```

**Error:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Error message",
  "errorMessages": [...]
}
```

---

**Total Endpoints: 106**
**Last Updated: 2026-04-06**
