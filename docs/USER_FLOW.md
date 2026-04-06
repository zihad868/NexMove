# 🚗 USER COMPLETE FLOW - একটি সম্পূর্ণ রাইড

> Registration থেকে Driver Rate করা পর্যন্ত সম্পূর্ণ Flow
> প্রতিটি API এবং Socket Event - Full Request & Response সহ

---

## 📋 Table of Contents

1. [Account Creation & Verification](#phase-1-account-creation--verification)
2. [Login & Socket Connection](#phase-2-login--socket-connection)
3. [Create Ride Request](#phase-3-create-ride-request)
4. [Receive Driver Offers](#phase-4-receive-driver-offers)
5. [Real-time Ride Tracking](#phase-5-real-time-ride-tracking)
6. [Ride Completion](#phase-6-ride-completion)
7. [Rate Driver](#phase-7-rate-driver)
8. [Chat with Driver](#phase-8-chat-with-driver-optional)

---

## PHASE 1: Account Creation & Verification

### STEP 1: User Registration

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/users/register
Content-Type: application/json
```

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "SecurePass123",
  "phoneNumber": "+8801712345678"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User Registered successfully!",
  "data": {
    "email": "john@example.com",
    "otpSent": true
  }
}
```

**Backend Actions:**
```
✅ User created in DB (isVerified: false)
✅ Password hashed with bcrypt
✅ 6-digit OTP generated and saved to DB
✅ OTP sent via email (Brevo SMTP)
✅ OTP expires in 5 minutes
```

---

### STEP 2: Verify OTP

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/users/verify-otp
Content-Type: application/json
```

**Request Body:**
```json
{
  "email": "john@example.com",
  "otp": "123456"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User verified and registered successfully!",
  "data": {
    "user": {
      "id": "66f8a1234567890abcdef",
      "name": "John Doe",
      "email": "john@example.com",
      "phoneNumber": "+8801712345678",
      "role": "USER",
      "status": "ACTIVE",
      "isVerified": true,
      "needsPasswordChange": false,
      "createdAt": "2024-03-15T10:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY2ZjhhMTIzNDU2Nzg5MGFiY2RlZiIsImVtYWlsIjoiam9obkBleGFtcGxlLmNvbSIsInJvbGUiOiJVU0VSIn0.abc123xyz"
  }
}
```

**Backend Actions:**
```
✅ OTP verified
✅ User.isVerified = true
✅ OTP deleted from DB
✅ JWT token generated (expires in 7 days)
```

**Client Action:**
```javascript
// Save token for future API calls
localStorage.setItem('token', response.data.token);
localStorage.setItem('user', JSON.stringify(response.data.user));
```

---

## PHASE 2: Login & Socket Connection

### STEP 3: Login (পরবর্তীতে login করতে হলে)

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/auth/login
Content-Type: application/json
```

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Backend Actions:**
```
✅ Email verified
✅ Password compared with bcrypt
✅ JWT token generated
✅ Cookie set (httpOnly)
```

---

### STEP 4: Update FCM Token (Push Notification এর জন্য)

**API Endpoint:**
```http
PUT http://localhost:5000/api/v1/users/profile
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "fcmToken": "dXYZ123abc456def789ghi012jkl345mno"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Profile updated successfully",
  "data": {
    "id": "66f8a1234567890abcdef",
    "name": "John Doe",
    "email": "john@example.com",
    "fcmToken": "dXYZ123abc456def789ghi012jkl345mno"
  }
}
```

**Why Important:**
FCM token ছাড়া driver notifications পাবেন না!

---

### STEP 5: Connect to Socket.IO

**Socket Connection:**
```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  transports: ['websocket', 'polling'],
  auth: {
    token: localStorage.getItem('token')
  }
});

socket.on('connect', () => {
  console.log('✅ Socket connected:', socket.id);
});

socket.on('error', (error) => {
  console.error('❌ Socket error:', error);
});

socket.on('disconnect', () => {
  console.log('🔌 Socket disconnected');
});
```

**Backend Actions:**
```
✅ WebSocket connection established
✅ User socket stored in server
```

---

### STEP 6: Identify User (Socket Event)

**Emit Event:**
```javascript
socket.emit('identify', {
  userId: '66f8a1234567890abcdef',  // from localStorage
  role: 'user'
});
```

**Backend Actions:**
```
✅ socket.data.userId = '66f8a1234567890abcdef'
✅ socket.data.role = 'user'
✅ User joins room: user:66f8a1234567890abcdef
✅ User joins room: users (broadcast room)
```

**Why Important:**
এই step এর পর user notifications receive করতে পারবে!

---

## PHASE 3: Create Ride Request

### STEP 7: Create Ride (বুকিং করা)

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/rides
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body (Simple Ride):**
```json
{
  "pickup": {
    "lat": 23.8103,
    "lng": 90.4125,
    "address": "Gulshan-1, Dhaka"
  },
  "destination": {
    "lat": 23.7461,
    "lng": 90.3742,
    "address": "Dhanmondi 27, Dhaka"
  },
  "offeredPrice": 500,
  "paymentMethod": "CASH"
}
```

**Request Body (With Stops - Multiple Pickup Points):**
```json
{
  "pickup": {
    "lat": 23.8103,
    "lng": 90.4125,
    "address": "Gulshan-1, Dhaka"
  },
  "destination": {
    "lat": 23.7461,
    "lng": 90.3742,
    "address": "Dhanmondi 27, Dhaka"
  },
  "stops": [
    {
      "lat": 23.7808,
      "lng": 90.4217,
      "address": "Banani, Dhaka"
    },
    {
      "lat": 23.7516,
      "lng": 90.3883,
      "address": "Mohakhali, Dhaka"
    }
  ],
  "offeredPrice": 650,
  "paymentMethod": "CASH"
}
```

**Request Body (Scheduled Ride - পরে রাইড নিতে চাইলে):**
```json
{
  "pickup": {
    "lat": 23.8103,
    "lng": 90.4125,
    "address": "Gulshan-1, Dhaka"
  },
  "destination": {
    "lat": 23.7461,
    "lng": 90.3742,
    "address": "Dhanmondi 27, Dhaka"
  },
  "offeredPrice": 500,
  "paymentMethod": "CASH",
  "scheduledFor": "2024-03-15T14:30:00.000Z"
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Ride request created successfully",
  "data": {
    "ride": {
      "id": "66f8b9876543210fedcba",
      "userId": "66f8a1234567890abcdef",
      "pickupLat": 23.8103,
      "pickupLng": 90.4125,
      "pickupAddress": "Gulshan-1, Dhaka",
      "destinationLat": 23.7461,
      "destinationLng": 90.3742,
      "destinationAddress": "Dhanmondi 27, Dhaka",
      "basePriceGenerated": 450,
      "offeredPrice": 500,
      "finalPrice": null,
      "paymentMethod": "CASH",
      "status": "PENDING",
      "driverId": null,
      "autoAcceptEnabled": false,
      "autoAcceptPrice": null,
      "scheduledFor": null,
      "startedAt": null,
      "completedAt": null,
      "createdAt": "2024-03-15T10:15:00.000Z",
      "stops": [
        {
          "id": "stop001",
          "rideId": "66f8b9876543210fedcba",
          "sequence": 1,
          "lat": 23.7808,
          "lng": 90.4217,
          "address": "Banani, Dhaka",
          "status": "PENDING"
        }
      ],
      "user": {
        "id": "66f8a1234567890abcdef",
        "name": "John Doe",
        "phoneNumber": "+8801712345678"
      }
    },
    "notifiedDrivers": 8,
    "driverIds": ["driver001", "driver002", "driver003", "driver004", "driver005", "driver006", "driver007", "driver008"]
  }
}
```

**Backend Actions:**
```
✅ Ride created (status: PENDING)
✅ Base price calculated using Haversine formula
✅ Stops created with sequence order
✅ Find nearby drivers within 7km radius using Redis GEORADIUS:
   GEORADIUS drivers:live 90.4125 23.8103 7000 m WITHCOORD WITHDIST ASC
✅ Filter drivers by status: ONLINE_AVAILABLE
✅ Send FCM notification to 8 nearby drivers
✅ Notification saved in DB for each driver
✅ BullMQ timeout job scheduled (10 minutes):
   - Auto-cancel if no driver accepts
   - Job ID: ride-timeout-66f8b9876543210fedcba
```

**FCM Notification Sent to Drivers:**
```json
{
  "notification": {
    "title": "🚗 New Ride Available",
    "body": "Pickup: Gulshan-1 → Drop: Dhanmondi 27 | Offered: ৳500"
  },
  "data": {
    "type": "NEW_RIDE_AVAILABLE",
    "rideId": "66f8b9876543210fedcba",
    "pickupLat": "23.8103",
    "pickupLng": "90.4125",
    "pickupAddress": "Gulshan-1, Dhaka",
    "destinationLat": "23.7461",
    "destinationLng": "90.3742",
    "destinationAddress": "Dhanmondi 27, Dhaka",
    "offeredPrice": "500",
    "distance": "8.5",
    "paymentMethod": "CASH",
    "userName": "John Doe"
  }
}
```

**Client Action:**
```javascript
// Store current ride ID
localStorage.setItem('currentRideId', response.data.ride.id);

// Show UI: "Finding drivers... 8 drivers notified"
// Show loading spinner
```

---

## PHASE 4: Receive Driver Offers

### STEP 8: Listen for Driver Acceptance (Socket Event)

**Listen Event:**
```javascript
// User এর socket এ notification আসবে যখন driver accept করবে
socket.on('notification', (data) => {
  console.log('📨 Notification received:', data);

  if (data.type === 'RIDE_ACCEPTED') {
    // Driver accepted at original price
    console.log('✅ Ride accepted by driver:', data.driver.name);
    // Navigate to ride tracking screen
    navigateToRideTracking(data.rideId);
  }

  if (data.type === 'NEW_OFFER_RECEIVED') {
    // Driver made counter offer
    console.log('💰 New offer:', data.offer.offeredPrice);
    // Show offer in UI
    showOfferModal(data.offer);
  }
});
```

**Notification Payload (Driver Accepted):**
```json
{
  "type": "RIDE_ACCEPTED",
  "rideId": "66f8b9876543210fedcba",
  "driver": {
    "id": "driver001",
    "name": "Driver Khan",
    "phone": "+8801987654321",
    "vehicle": "Toyota Corolla 2020 - Dhaka Metro Ga 12-3456",
    "photo": "https://example.com/driver.jpg",
    "rating": 4.8
  },
  "finalPrice": 500
}
```

**Notification Payload (New Offer):**
```json
{
  "type": "NEW_OFFER_RECEIVED",
  "rideId": "66f8b9876543210fedcba",
  "offer": {
    "id": "offer001",
    "driverId": "driver001",
    "driverName": "Driver Khan",
    "driverPhoto": "https://example.com/driver.jpg",
    "offeredPrice": 600,
    "message": "Traffic is heavy, but I'm the closest driver. ETA: 3 minutes",
    "createdAt": "2024-03-15T10:17:00.000Z"
  }
}
```

---

### STEP 9: Get Ride Details (Check Offers)

**API Endpoint:**
```http
GET http://localhost:5000/api/v1/rides/66f8b9876543210fedcba
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride details fetched successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "status": "NEGOTIATING",
    "offeredPrice": 500,
    "basePriceGenerated": 450,
    "finalPrice": null,
    "pickupAddress": "Gulshan-1, Dhaka",
    "destinationAddress": "Dhanmondi 27, Dhaka",
    "offers": [
      {
        "id": "offer001",
        "driverId": "driver001",
        "offeredPrice": 600,
        "message": "Traffic is heavy, but I'm the closest driver. ETA: 3 minutes",
        "status": "PENDING",
        "driver": {
          "id": "driver001",
          "name": "Driver Khan",
          "vehicleDetails": "Toyota Corolla 2020 - Dhaka Metro Ga 12-3456",
          "user": {
            "name": "Driver Khan",
            "phoneNumber": "+8801987654321",
            "profileImage": "https://example.com/driver.jpg"
          }
        },
        "createdAt": "2024-03-15T10:17:00.000Z"
      },
      {
        "id": "offer002",
        "driverId": "driver002",
        "offeredPrice": 550,
        "message": "I can be there in 2 minutes!",
        "status": "PENDING",
        "driver": {
          "id": "driver002",
          "name": "Driver Ahmed",
          "vehicleDetails": "Honda Civic 2019 - Dhaka Metro Ka 98-7654",
          "user": {
            "phoneNumber": "+8801555666777",
            "profileImage": "https://example.com/driver2.jpg"
          }
        },
        "createdAt": "2024-03-15T10:17:30.000Z"
      }
    ]
  }
}
```

---

### STEP 10: Accept Driver Offer

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/accept-offer
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "offerId": "offer002",
  "userId": "66f8a1234567890abcdef"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Offer accepted successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "userId": "66f8a1234567890abcdef",
    "driverId": "driver002",
    "status": "ACCEPTED",
    "finalPrice": 550,
    "driver": {
      "id": "driver002",
      "userId": "driverUserId456",
      "name": "Driver Ahmed",
      "licenseNumber": "DL123456",
      "vehicleDetails": "Honda Civic 2019 - Dhaka Metro Ka 98-7654",
      "user": {
        "name": "Driver Ahmed",
        "phoneNumber": "+8801555666777",
        "profileImage": "https://example.com/driver2.jpg"
      }
    },
    "user": {
      "id": "66f8a1234567890abcdef",
      "name": "John Doe",
      "phoneNumber": "+8801712345678"
    }
  }
}
```

**Backend Actions:**
```
✅ Offer002 status = ACCEPTED
✅ Other offers (offer001) status = REJECTED
✅ Ride updated:
   - driverId = driver002
   - status = ACCEPTED
   - finalPrice = 550
✅ Driver status updated:
   - driver002.isAvailable = false
   - Redis: HSET driver:driver002 status "IN_RIDE"
✅ Timeout job removed (BullMQ)
✅ FCM sent to selected driver (offer accepted)
✅ FCM sent to rejected drivers (offer not selected)
```

---

## PHASE 5: Real-time Ride Tracking

### STEP 11: Watch Ride (Socket Event)

**Emit Event:**
```javascript
socket.emit('watch-ride', {
  rideId: '66f8b9876543210fedcba'
});

// Listen for comprehensive response with ride details + driver location
socket.on('watching-ride', (data) => {
  console.log('✅ Now tracking ride:', data);

  // Update UI with ride details
  displayRideDetails(data.ride);

  // Show driver info
  displayDriverInfo(data.driver);

  // If driver location available, show on map
  if (data.driver?.currentLocation) {
    updateDriverMarker({
      lat: data.driver.currentLocation.lat,
      lng: data.driver.currentLocation.lng
    });
  }
});
```

**Watching-Ride Response:**
```json
{
  "rideId": "66f8b9876543210fedcba",
  "ride": {
    "id": "66f8b9876543210fedcba",
    "status": "ACCEPTED",
    "pickupLat": 23.8103,
    "pickupLng": 90.4125,
    "pickupAddress": "Gulshan-1, Dhaka",
    "destinationLat": 23.7461,
    "destinationLng": 90.3742,
    "destinationAddress": "Dhanmondi 27, Dhaka",
    "finalPrice": 550,
    "paymentMethod": "CASH",
    "startedAt": null,
    "completedAt": null
  },
  "driver": {
    "id": "driver002",
    "name": "Driver Ahmed",
    "phoneNumber": "+8801555666777",
    "profileImage": "https://example.com/driver2.jpg",
    "vehicleDetails": "Honda Civic 2019 - Dhaka Metro Ka 98-7654",
    "licenseNumber": "DL123456",
    "currentLocation": {
      "lat": 23.8115,
      "lng": 90.4140,
      "lastUpdated": "2024-03-15T10:22:00.000Z"
    }
  },
  "user": {
    "name": "John Doe",
    "phoneNumber": "+8801712345678",
    "profileImage": "https://example.com/user.jpg"
  }
}
```

**Backend Actions:**
```
✅ User socket joins room: ride:66f8b9876543210fedcba
✅ Fetch complete ride details from DB (with driver & user info)
✅ Fetch driver's current location from Redis
✅ Send comprehensive response with:
   - Full ride details (pickup, destination, price, status)
   - Driver info (name, phone, vehicle, license)
   - Current driver location (lat, lng, lastUpdated)
   - User info
✅ User will now receive all location updates for this ride
```

**Why This is Better:**
- **No additional API call needed** - Get all data in one event
- **Real-time driver location** - See where driver is immediately
- **Complete ride context** - All info for tracking UI
- **Driver contact info** - Can call/message driver instantly

---

### STEP 12: Receive Driver Location Updates (Socket Event)

**Listen Event:**
```javascript
socket.on('location-update', (data) => {
  console.log('📍 Driver location:', data);

  // Update driver marker on map
  updateDriverMarker({
    lat: data.lat,
    lng: data.lng,
    timestamp: data.timestamp
  });

  // Calculate ETA
  const eta = calculateETA(userLocation, { lat: data.lat, lng: data.lng });
  updateETA(eta);
});
```

**Location Update Payload (every 5-10 seconds):**
```json
{
  "userId": "driverUserId456",
  "lat": 23.8120,
  "lng": 90.4180,
  "timestamp": "2024-03-15T10:20:00.000Z"
}
```

---

### STEP 13: Ride Status Updates (Socket Event)

**Listen Event:**
```javascript
socket.on('ride-status-update', (data) => {
  console.log('🚗 Ride status:', data.status);

  if (data.status === 'IN_PROGRESS') {
    showNotification('Ride started! Enjoy your journey.');
    enableLiveRouteTracking();
  }

  if (data.status === 'COMPLETED') {
    showNotification('Ride completed! Thank you.');
    stopLocationTracking();
    navigateToRatingSeen();
  }
});
```

**Status Update Payload (Ride Started):**
```json
{
  "rideId": "66f8b9876543210fedcba",
  "status": "IN_PROGRESS",
  "startedAt": "2024-03-15T10:22:00.000Z"
}
```

**Status Update Payload (Ride Completed):**
```json
{
  "rideId": "66f8b9876543210fedcba",
  "status": "COMPLETED",
  "completedAt": "2024-03-15T10:52:00.000Z",
  "finalPrice": 550,
  "duration": 30
}
```

---

## PHASE 6: Ride Completion

### STEP 14: Unwatch Ride (Socket Event)

**Emit Event:**
```javascript
socket.emit('unwatch-ride', {
  rideId: '66f8b9876543210fedcba'
});
```

**Backend Actions:**
```
✅ User socket leaves room: ride:66f8b9876543210fedcba
✅ No more location updates will be received
```

---

### STEP 15: Get Completed Ride Details

**API Endpoint:**
```http
GET http://localhost:5000/api/v1/rides/66f8b9876543210fedcba
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride details fetched successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "userId": "66f8a1234567890abcdef",
    "driverId": "driver002",
    "status": "COMPLETED",
    "pickupAddress": "Gulshan-1, Dhaka",
    "destinationAddress": "Dhanmondi 27, Dhaka",
    "basePriceGenerated": 450,
    "offeredPrice": 500,
    "finalPrice": 550,
    "paymentMethod": "CASH",
    "startedAt": "2024-03-15T10:22:00.000Z",
    "completedAt": "2024-03-15T10:52:00.000Z",
    "duration": 30,
    "driver": {
      "id": "driver002",
      "name": "Driver Ahmed",
      "licenseNumber": "DL123456",
      "vehicleDetails": "Honda Civic 2019 - Dhaka Metro Ka 98-7654",
      "user": {
        "name": "Driver Ahmed",
        "phoneNumber": "+8801555666777",
        "profileImage": "https://example.com/driver2.jpg"
      }
    },
    "user": {
      "id": "66f8a1234567890abcdef",
      "name": "John Doe",
      "phoneNumber": "+8801712345678"
    },
    "stops": []
  }
}
```

---

## PHASE 7: Rate Driver

### STEP 16: Rate Completed Ride

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/rate
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "rating": 5,
  "comment": "Excellent driver! Very professional and safe driving.",
  "tags": ["Polite", "Clean Car", "On Time", "Safe Driving"]
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Driver rated successfully",
  "data": {
    "id": "rating001",
    "rideId": "66f8b9876543210fedcba",
    "userId": "66f8a1234567890abcdef",
    "driverId": "driver002",
    "rating": 5,
    "comment": "Excellent driver! Very professional and safe driving.",
    "tags": ["Polite", "Clean Car", "On Time", "Safe Driving"],
    "createdAt": "2024-03-15T11:00:00.000Z"
  }
}
```

**Backend Actions:**
```
✅ RideRating created in DB
✅ FCM notification sent to driver:
   "You received a 5-star rating for a ride"
✅ Rating can only be done once per ride
```

---

## PHASE 8: Chat with Driver (Optional)

### STEP 17: Join Chat Room (Socket Event)

**Emit Event:**
```javascript
socket.emit('join-chat', {
  userId: '66f8a1234567890abcdef',
  otherUserId: 'driverUserId456',
  rideId: '66f8b9876543210fedcba'
});

// Listen for confirmation
socket.on('chat-joined', (data) => {
  console.log('✅ Chat joined:', data.roomId);
});
```

**Backend Actions:**
```
✅ User socket joins room: chat:66f8b9876543210fedcba
✅ Both user and driver in same chat room
```

---

### STEP 18: Send Message (Socket Event)

**Emit Event:**
```javascript
socket.emit('send-message', {
  senderId: '66f8a1234567890abcdef',
  receiverId: 'driverUserId456',
  content: 'I'm near the main gate, wearing a blue shirt',
  rideId: '66f8b9876543210fedcba'
});

// Listen for confirmation
socket.on('message-sent', (data) => {
  console.log('✅ Message sent:', data.message);
});
```

**Message Sent Payload:**
```json
{
  "message": {
    "id": "msg001",
    "senderId": "66f8a1234567890abcdef",
    "receiverId": "driverUserId456",
    "content": "I'm near the main gate, wearing a blue shirt",
    "rideId": "66f8b9876543210fedcba",
    "read": false,
    "createdAt": "2024-03-15T10:20:00.000Z"
  }
}
```

---

### STEP 19: Receive Messages (Socket Event)

**Listen Event:**
```javascript
socket.on('chat-message', (data) => {
  console.log('💬 New message:', data.message.content);

  // Add message to chat UI
  addMessageToChat({
    id: data.message.id,
    sender: data.message.senderId,
    content: data.message.content,
    timestamp: data.message.createdAt
  });
});
```

**Message Received Payload:**
```json
{
  "message": {
    "id": "msg002",
    "senderId": "driverUserId456",
    "receiverId": "66f8a1234567890abcdef",
    "content": "Got it! I see you. Coming to the main gate now.",
    "rideId": "66f8b9876543210fedcba",
    "read": false,
    "createdAt": "2024-03-15T10:20:30.000Z"
  }
}
```

---

### STEP 20: Mark Messages as Read (Socket Event)

**Emit Event:**
```javascript
socket.emit('mark-read', {
  userId: '66f8a1234567890abcdef',
  otherUserId: 'driverUserId456',
  rideId: '66f8b9876543210fedcba'
});

socket.on('messages-marked-read', (data) => {
  console.log('✅ Messages marked as read');
});
```

---

### STEP 21: Get Chat History (REST API)

**API Endpoint:**
```http
GET http://localhost:5000/api/v1/chat/conversation/driverUserId456?rideId=66f8b9876543210fedcba
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Conversation retrieved successfully",
  "data": {
    "messages": [
      {
        "id": "msg001",
        "senderId": "66f8a1234567890abcdef",
        "receiverId": "driverUserId456",
        "content": "I'm near the main gate, wearing a blue shirt",
        "rideId": "66f8b9876543210fedcba",
        "read": true,
        "createdAt": "2024-03-15T10:20:00.000Z"
      },
      {
        "id": "msg002",
        "senderId": "driverUserId456",
        "receiverId": "66f8a1234567890abcdef",
        "content": "Got it! I see you. Coming to the main gate now.",
        "rideId": "66f8b9876543210fedcba",
        "read": true,
        "createdAt": "2024-03-15T10:20:30.000Z"
      }
    ],
    "unreadCount": 0
  }
}
```

---

## 📊 COMPLETE FLOW SUMMARY

### User Journey Steps:
```
1. POST /users/register
2. POST /users/verify-otp → Get Token
3. POST /auth/login (next time)
4. PUT /users/profile (FCM token)
5. Socket: connect → identify
6. POST /rides (create ride)
7. Socket: listen notification (driver accepts)
8. GET /rides/:id (check offers)
9. POST /rides/:id/accept-offer (accept driver)
10. Socket: watch-ride
11. Socket: listen location-update (tracking)
12. Socket: listen ride-status-update (started/completed)
13. Socket: unwatch-ride
14. POST /rides/:id/rate (rate driver)
15. Socket: join-chat, send-message (optional)
```

### Socket Events Used:
```javascript
// Outgoing (Emit)
- identify
- watch-ride
- unwatch-ride
- join-chat
- send-message
- mark-read

// Incoming (Listen)
- notification
- watching-ride
- location-update
- ride-status-update
- chat-joined
- chat-message
- message-sent
- messages-marked-read
```

### Total API Calls: 10-12
### Total Socket Events: 6-8
### Total FCM Notifications: 4-6

---

## 🎯 KEY POINTS

1. **Authentication**: JWT token required for all protected routes
2. **Real-time**: Socket.IO for live updates (location, status, chat)
3. **Notifications**: FCM for push notifications when app is closed
4. **Redis**: Used for driver location tracking (GEORADIUS)
5. **BullMQ**: Background jobs for ride timeout (auto-cancel after 10min)
6. **Prisma**: MongoDB ORM for all database operations
7. **Rate Limiting**: One rating per completed ride
8. **Chat**: Scoped to rideId/hiringId/deliveryId/freightId

---

**Documentation Version**: 2.0
**Last Updated**: 2026-04-05
**Author**: HDPRO4 Backend Team
