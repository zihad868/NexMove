# Complete Ride Flow Documentation - HDPRO4 Backend (Updated)

## Overview
This document provides a complete step-by-step guide for how a user and driver interact to complete a full ride, including all request/response details, socket events, and notifications.

**NEW FEATURES:**
- ✅ Multiple drivers can accept/make offers for the same ride
- ✅ User can see all drivers who made offers
- ✅ User can make counter-offers to specific drivers (adjust price up/down)
- ✅ User selects the final driver from all available offers

---

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Flow Scenarios](#flow-scenarios)
3. [Complete Ride Flow - Scenario 1: User Accepts Direct Offer](#scenario-1-user-accepts-direct-offer)
4. [Complete Ride Flow - Scenario 2: User Makes Counter-Offer](#scenario-2-user-makes-counter-offer)
5. [Socket Events](#socket-events)
6. [Status Transitions](#status-transitions)
7. [Error Handling](#error-handling)

---

## Prerequisites

### User Registration & Authentication
Both user and driver must be registered and authenticated.

**User Registration:**
```http
POST /api/v1/auth/signup
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "phoneNumber": "+234801234567",
  "password": "Password123!",
  "role": "USER"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "User registered successfully. Please verify your email.",
  "data": {
    "user": {
      "id": "user_123abc",
      "name": "John Doe",
      "email": "john@example.com",
      "phoneNumber": "+234801234567",
      "role": "USER",
      "isVerified": false
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Driver Must Complete Registration** (See DriverRegistration module for full flow)

### Socket Connection Setup

**User Socket Connection:**
```javascript
// Client-side connection
const socket = io('http://localhost:5000');

// Identify as user
socket.emit('identify', {
  userId: 'user_123abc',
  role: 'user'
});

// Listen for notifications
socket.on('notification', (data) => {
  console.log('Notification:', data);
});
```

**Driver Socket Connection:**
```javascript
const socket = io('http://localhost:5000');

// Identify as driver
socket.emit('identify', {
  userId: 'driver_user_456def',  // Driver's userId (not driverId)
  role: 'driver'
});

// Driver goes online with location
socket.emit('driver-go-online', {
  userId: 'driver_user_456def',
  lat: 6.5244,
  lng: 3.3792
});

// Listen for ride notifications
socket.on('notification', (data) => {
  console.log('New ride available:', data);
});
```

---

## Flow Scenarios

There are two main scenarios for completing a ride:
1. **User Accepts Direct Offer**: Multiple drivers make offers, user picks one
2. **User Makes Counter-Offer**: User adjusts price for specific drivers, then selects one

---

## SCENARIO 1: User Accepts Direct Offer

### Step 1: User Creates Ride Request

**Request:**
```http
POST /api/v1/rides
Authorization: Bearer <user_access_token>
Content-Type: application/json

{
  "pickup": {
    "lat": 6.5244,
    "lng": 3.3792,
    "address": "Ikeja, Lagos"
  },
  "destination": {
    "lat": 6.4281,
    "lng": 3.4219,
    "address": "Victoria Island, Lagos"
  },
  "stops": [
    {
      "lat": 6.4698,
      "lng": 3.5852,
      "address": "Lekki Phase 1"
    }
  ],
  "offeredPrice": 2500,
  "paymentMethod": "CASH"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Ride request created successfully",
  "data": {
    "ride": {
      "id": "ride_789xyz",
      "userId": "user_123abc",
      "driverId": null,
      "pickupLat": 6.5244,
      "pickupLng": 3.3792,
      "pickupAddress": "Ikeja, Lagos",
      "destinationLat": 6.4281,
      "destinationLng": 3.4219,
      "destinationAddress": "Victoria Island, Lagos",
      "basePriceGenerated": 2300,
      "offeredPrice": 2500,
      "finalPrice": null,
      "paymentMethod": "CASH",
      "status": "PENDING",
      "autoAcceptEnabled": false,
      "autoAcceptPrice": null,
      "createdAt": "2026-04-06T10:00:00.000Z",
      "user": {
        "id": "user_123abc",
        "name": "John Doe",
        "phoneNumber": "+234801234567"
      },
      "stops": [
        {
          "id": "stop_001",
          "rideId": "ride_789xyz",
          "sequence": 1,
          "lat": 6.4698,
          "lng": 3.5852,
          "address": "Lekki Phase 1",
          "status": "PENDING"
        }
      ]
    },
    "notifiedDrivers": 5,
    "driverIds": ["driver_001", "driver_002", "driver_003", "driver_004", "driver_005"]
  }
}
```

**What Happens Automatically:**
1. System calculates base price (₦2,300)
2. User offers ₦2,500
3. System finds **ALL nearby drivers within 7km radius** who are online
4. All nearby available drivers receive push notification via FCM and socket

**Socket Event Sent to ALL Nearby Drivers (within 7km):**
```javascript
// All online drivers within 7km receive this notification
socket.on('notification', {
  title: 'New Ride Available',
  body: 'A ride request is available near you. Offered price: 2500',
  rideId: 'ride_789xyz',
  pickupLat: 6.5244,
  pickupLng: 3.3792,
  pickupAddress: 'Ikeja, Lagos',
  destinationLat: 6.4281,
  destinationLng: 3.4219,
  destinationAddress: 'Victoria Island, Lagos',
  offeredPrice: 2500,
  basePriceGenerated: 2300,
  paymentMethod: 'CASH',
  userName: 'John Doe'
});
```

---

### Step 2: Drivers View Available Rides

**Request (Driver 1):**
```http
GET /api/v1/rides/available
Authorization: Bearer <driver1_access_token>
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Available rides fetched successfully",
  "data": [
    {
      "id": "ride_789xyz",
      "userId": "user_123abc",
      "driverId": null,
      "pickupLat": 6.5244,
      "pickupLng": 3.3792,
      "pickupAddress": "Ikeja, Lagos",
      "destinationLat": 6.4281,
      "destinationLng": 3.4219,
      "destinationAddress": "Victoria Island, Lagos",
      "basePriceGenerated": 2300,
      "offeredPrice": 2500,
      "finalPrice": null,
      "paymentMethod": "CASH",
      "status": "PENDING",
      "createdAt": "2026-04-06T10:00:00.000Z",
      "user": {
        "id": "user_123abc",
        "name": "John Doe",
        "phoneNumber": "+234801234567"
      },
      "stops": [
        {
          "id": "stop_001",
          "sequence": 1,
          "lat": 6.4698,
          "lng": 3.5852,
          "address": "Lekki Phase 1",
          "status": "PENDING"
        }
      ],
      "distance": "3.45"
    }
  ]
}
```

---

### Step 3: Multiple Drivers Make Offers

#### Driver 1 Accepts at User's Price

**Request:**
```http
POST /api/v1/rides/ride_789xyz/accept
Authorization: Bearer <driver1_access_token>
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride accepted successfully",
  "data": {
    "id": "offer_001",
    "rideId": "ride_789xyz",
    "driverId": "driver_001",
    "offeredPrice": 2500,
    "message": "I accept your offered price",
    "status": "PENDING",
    "createdAt": "2026-04-06T10:02:00.000Z",
    "driver": {
      "id": "driver_001",
      "user": {
        "id": "driver_user_456def",
        "name": "Ahmed Hassan",
        "phoneNumber": "+234807654321"
      }
    }
  }
}
```

**Socket Event Sent to User:**
```javascript
socket.on('notification', {
  title: 'Driver Accepted Your Ride',
  body: 'Ahmed Hassan is ready to take your ride at ₦2500',
  rideId: 'ride_789xyz',
  offerId: 'offer_001'
});
```

#### Driver 2 Makes Counter-Offer (Different Price)

**Request:**
```http
POST /api/v1/rides/ride_789xyz/counter-offer
Authorization: Bearer <driver2_access_token>
Content-Type: application/json

{
  "offeredPrice": 2700,
  "message": "Can do it for ₦2,700 due to traffic"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Counter-offer submitted successfully",
  "data": {
    "id": "offer_002",
    "rideId": "ride_789xyz",
    "driverId": "driver_002",
    "offeredPrice": 2700,
    "message": "Can do it for ₦2,700 due to traffic",
    "status": "PENDING",
    "createdAt": "2026-04-06T10:03:00.000Z",
    "driver": {
      "id": "driver_002",
      "user": {
        "id": "driver_user_789ghi",
        "name": "Chioma Okafor",
        "phoneNumber": "+234809876543"
      }
    }
  }
}
```

**Socket Event Sent to User:**
```javascript
socket.on('notification', {
  title: 'New Offer Received',
  body: 'Chioma Okafor offered ₦2700 for your ride',
  rideId: 'ride_789xyz'
});
```

#### Driver 3 Also Makes Counter-Offer

**Request:**
```http
POST /api/v1/rides/ride_789xyz/counter-offer
Authorization: Bearer <driver3_access_token>
Content-Type: application/json

{
  "offeredPrice": 2400,
  "message": "I can do it for ₦2,400"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Counter-offer submitted successfully",
  "data": {
    "id": "offer_003",
    "rideId": "ride_789xyz",
    "driverId": "driver_003",
    "offeredPrice": 2400,
    "message": "I can do it for ₦2,400",
    "status": "PENDING",
    "createdAt": "2026-04-06T10:04:00.000Z",
    "driver": {
      "id": "driver_003",
      "user": {
        "id": "driver_user_xyz123",
        "name": "Tunde Adeyemi",
        "phoneNumber": "+234808765432"
      }
    }
  }
}
```

**Socket Event Sent to User:**
```javascript
socket.on('notification', {
  title: 'New Offer Received',
  body: 'Tunde Adeyemi offered ₦2400 for your ride',
  rideId: 'ride_789xyz'
});
```

---

### Step 4: User Views All Offers

**Request:**
```http
GET /api/v1/rides/ride_789xyz
Authorization: Bearer <user_access_token>
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride details fetched successfully",
  "data": {
    "id": "ride_789xyz",
    "userId": "user_123abc",
    "driverId": null,
    "pickupLat": 6.5244,
    "pickupLng": 3.3792,
    "pickupAddress": "Ikeja, Lagos",
    "destinationLat": 6.4281,
    "destinationLng": 3.4219,
    "destinationAddress": "Victoria Island, Lagos",
    "basePriceGenerated": 2300,
    "offeredPrice": 2500,
    "finalPrice": null,
    "paymentMethod": "CASH",
    "status": "NEGOTIATING",
    "createdAt": "2026-04-06T10:00:00.000Z",
    "user": {
      "id": "user_123abc",
      "name": "John Doe",
      "phoneNumber": "+234801234567"
    },
    "offers": [
      {
        "id": "offer_003",
        "rideId": "ride_789xyz",
        "driverId": "driver_003",
        "offeredPrice": 2400,
        "message": "I can do it for ₦2,400",
        "status": "PENDING",
        "createdAt": "2026-04-06T10:04:00.000Z",
        "driver": {
          "id": "driver_003",
          "user": {
            "id": "driver_user_xyz123",
            "name": "Tunde Adeyemi",
            "phoneNumber": "+234808765432"
          }
        }
      },
      {
        "id": "offer_002",
        "rideId": "ride_789xyz",
        "driverId": "driver_002",
        "offeredPrice": 2700,
        "message": "Can do it for ₦2,700 due to traffic",
        "status": "PENDING",
        "createdAt": "2026-04-06T10:03:00.000Z",
        "driver": {
          "id": "driver_002",
          "user": {
            "id": "driver_user_789ghi",
            "name": "Chioma Okafor",
            "phoneNumber": "+234809876543"
          }
        }
      },
      {
        "id": "offer_001",
        "rideId": "ride_789xyz",
        "driverId": "driver_001",
        "offeredPrice": 2500,
        "message": "I accept your offered price",
        "status": "PENDING",
        "createdAt": "2026-04-06T10:02:00.000Z",
        "driver": {
          "id": "driver_001",
          "user": {
            "id": "driver_user_456def",
            "name": "Ahmed Hassan",
            "phoneNumber": "+234807654321"
          }
        }
      }
    ],
    "stops": [...]
  }
}
```

**User Now Sees 3 Offers:**
1. **Driver 1 (Ahmed)**: ₦2,500 (User's original price)
2. **Driver 2 (Chioma)**: ₦2,700 (Higher price)
3. **Driver 3 (Tunde)**: ₦2,400 (Lower price - BEST DEAL!)

---

### Step 5: User Selects a Driver

User decides to select **Driver 3 (Tunde)** because he offered the lowest price (₦2,400).

**Request:**
```http
POST /api/v1/rides/ride_789xyz/select-driver
Authorization: Bearer <user_access_token>
Content-Type: application/json

{
  "driverId": "driver_003"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver selected successfully",
  "data": {
    "id": "ride_789xyz",
    "userId": "user_123abc",
    "driverId": "driver_003",
    "pickupLat": 6.5244,
    "pickupLng": 3.3792,
    "pickupAddress": "Ikeja, Lagos",
    "destinationLat": 6.4281,
    "destinationLng": 3.4219,
    "destinationAddress": "Victoria Island, Lagos",
    "basePriceGenerated": 2300,
    "offeredPrice": 2500,
    "finalPrice": 2400,
    "paymentMethod": "CASH",
    "status": "ACCEPTED",
    "createdAt": "2026-04-06T10:00:00.000Z",
    "updatedAt": "2026-04-06T10:05:00.000Z",
    "user": {
      "id": "user_123abc",
      "name": "John Doe",
      "phoneNumber": "+234801234567"
    },
    "driver": {
      "id": "driver_003",
      "user": {
        "id": "driver_user_xyz123",
        "name": "Tunde Adeyemi",
        "phoneNumber": "+234808765432"
      }
    },
    "offers": [
      {
        "id": "offer_003",
        "status": "ACCEPTED",
        "driverId": "driver_003",
        "offeredPrice": 2400,
        "driver": {...}
      },
      {
        "id": "offer_002",
        "status": "REJECTED",
        "driverId": "driver_002",
        "offeredPrice": 2700,
        "driver": {...}
      },
      {
        "id": "offer_001",
        "status": "REJECTED",
        "driverId": "driver_001",
        "offeredPrice": 2500,
        "driver": {...}
      }
    ]
  }
}
```

**What Happens Automatically:**
1. Driver 3's offer status → `ACCEPTED`
2. Driver 1 & 2's offers → `REJECTED`
3. Ride status → `ACCEPTED`
4. `finalPrice` set to ₦2,400
5. `driverId` assigned to driver_003
6. Driver 3's status → `IN_RIDE`
7. Timeout job removed

**Socket Event Sent to Selected Driver (Driver 3):**
```javascript
socket.on('notification', {
  title: 'You Got the Ride!',
  body: 'John Doe selected you for the ride at ₦2400',
  rideId: 'ride_789xyz'
});
```

**Socket Events Sent to Rejected Drivers (Driver 1 & 2):**
```javascript
socket.on('notification', {
  title: 'Offer Not Selected',
  body: 'User selected another driver for this ride',
  rideId: 'ride_789xyz'
});
```

---

### Step 6: Driver Goes to Pickup Location

Driver updates location in real-time:

**Socket Event (Continuous):**
```javascript
// Driver sends location updates every ~5 seconds
socket.emit('driver-location', {
  userId: 'driver_user_xyz123',
  lat: 6.5200,
  lng: 3.3800,
  heading: 45
});
```

**User Watches Driver Location:**
```javascript
// User subscribes to driver location updates
socket.emit('watch-ride', {
  rideId: 'ride_789xyz'
});

// User receives driver location updates
socket.on('driver-location-update', {
  rideId: 'ride_789xyz',
  driverId: 'driver_003',
  lat: 6.5200,
  lng: 3.3800,
  heading: 45,
  timestamp: '2026-04-06T10:06:00.000Z'
});
```

---

### Step 7: Driver Starts the Ride (Picked Up User)

**Request:**
```http
PATCH /api/v1/rides/ride_789xyz/start
Authorization: Bearer <driver3_access_token>
Content-Type: application/json

{
  "status": "IN_PROGRESS"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride status updated successfully",
  "data": {
    "id": "ride_789xyz",
    "userId": "user_123abc",
    "driverId": "driver_003",
    "finalPrice": 2400,
    "paymentMethod": "CASH",
    "status": "IN_PROGRESS",
    "startedAt": "2026-04-06T10:15:00.000Z",
    "driver": {
      "user": {
        "name": "Tunde Adeyemi"
      }
    }
  }
}
```

**Socket Event Sent to User:**
```javascript
socket.on('notification', {
  title: 'Ride Started',
  body: 'Tunde Adeyemi has started your ride. ETA: 15 minutes',
  rideId: 'ride_789xyz'
});
```

---

### Step 8: Driver Completes the Ride

**Request:**
```http
PATCH /api/v1/rides/ride_789xyz/complete
Authorization: Bearer <driver3_access_token>
Content-Type: application/json

{
  "status": "COMPLETED"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride status updated successfully",
  "data": {
    "id": "ride_789xyz",
    "status": "COMPLETED",
    "startedAt": "2026-04-06T10:15:00.000Z",
    "completedAt": "2026-04-06T10:40:00.000Z",
    "finalPrice": 2400
  }
}
```

**Socket Event Sent to Both User & Driver:**
```javascript
socket.on('notification', {
  title: 'Ride Completed',
  body: 'Ride completed. Total amount: ₦2400',
  rideId: 'ride_789xyz',
  finalPrice: 2400,
  duration: 25
});
```

---

### Step 9: User Rates the Driver

**Request:**
```http
POST /api/v1/rides/ride_789xyz/rate
Authorization: Bearer <user_access_token>
Content-Type: application/json

{
  "rating": 5,
  "comment": "Excellent driver! Best price and smooth ride.",
  "tags": ["Friendly Driver", "Smooth Ride", "On Time", "Clean Car"]
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Driver rated successfully",
  "data": {
    "id": "rating_001",
    "rideId": "ride_789xyz",
    "userId": "user_123abc",
    "driverId": "driver_003",
    "rating": 5,
    "comment": "Excellent driver! Best price and smooth ride.",
    "tags": ["Friendly Driver", "Smooth Ride", "On Time", "Clean Car"],
    "createdAt": "2026-04-06T10:45:00.000Z"
  }
}
```

---

## SCENARIO 2: User Makes Counter-Offer

### Step 1-4: Same as Scenario 1
User creates ride, multiple drivers make offers, user views all offers.

### Step 5: User Makes Counter-Offer to Specific Drivers

User sees 3 offers:
- Driver 1: ₦2,500
- Driver 2: ₦2,700
- Driver 3: ₦2,400

User thinks ₦2,400 is too low and ₦2,700 is too high. User decides to counter-offer to **Driver 1 and Driver 2** at ₦2,600.

**Request:**
```http
POST /api/v1/rides/ride_789xyz/user-counter-offer
Authorization: Bearer <user_access_token>
Content-Type: application/json

{
  "driverIds": ["driver_001", "driver_002"],
  "offeredPrice": 2600,
  "message": "Can you do it for ₦2,600? Fair price for both of us."
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Counter-offer sent to drivers successfully",
  "data": {
    "rideId": "ride_789xyz",
    "offeredPrice": 2600,
    "notifiedDrivers": 2,
    "drivers": [
      {
        "id": "driver_001",
        "name": "Ahmed Hassan",
        "phoneNumber": "+234807654321"
      },
      {
        "id": "driver_002",
        "name": "Chioma Okafor",
        "phoneNumber": "+234809876543"
      }
    ]
  }
}
```

**What Happens:**
1. Ride's `offeredPrice` is updated to ₦2,600
2. Driver 1 and Driver 2 receive notification with new price

**Socket Events Sent to Driver 1 & Driver 2:**
```javascript
socket.on('notification', {
  title: 'New Counter-Offer',
  body: 'User adjusted price to ₦2600. Can you do it for ₦2,600? Fair price for both of us.',
  rideId: 'ride_789xyz',
  offeredPrice: 2600,
  message: 'Can you do it for ₦2,600? Fair price for both of us.'
});
```

---

### Step 6: Driver Responds to Counter-Offer

Driver 1 sees the counter-offer and decides to accept the new price of ₦2,600.

**Request:**
```http
POST /api/v1/rides/ride_789xyz/counter-offer
Authorization: Bearer <driver1_access_token>
Content-Type: application/json

{
  "offeredPrice": 2600,
  "message": "Okay, I accept ₦2,600"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Counter-offer submitted successfully",
  "data": {
    "id": "offer_004",
    "rideId": "ride_789xyz",
    "driverId": "driver_001",
    "offeredPrice": 2600,
    "message": "Okay, I accept ₦2,600",
    "status": "PENDING",
    "createdAt": "2026-04-06T10:08:00.000Z"
  }
}
```

**Socket Event Sent to User:**
```javascript
socket.on('notification', {
  title: 'New Offer Received',
  body: 'Ahmed Hassan offered ₦2600 for your ride',
  rideId: 'ride_789xyz'
});
```

---

### Step 7: User Selects Driver

Now user has multiple offers at ₦2,600. User checks driver ratings and selects Driver 1 (Ahmed).

**Request:**
```http
POST /api/v1/rides/ride_789xyz/select-driver
Authorization: Bearer <user_access_token>
Content-Type: application/json

{
  "driverId": "driver_001"
}
```

**Response:** (Same as Scenario 1 - driver gets selected, others rejected)

### Step 8-10: Same as Scenario 1
Driver goes to pickup, starts ride, completes ride, user rates driver.

---

## Socket Events

### Driver Goes Online
```javascript
socket.emit('driver-go-online', {
  userId: 'driver_user_456def',
  lat: 6.5244,
  lng: 3.3792
});
```

### Driver Goes Offline
```javascript
socket.emit('driver-go-offline', {
  userId: 'driver_user_456def'
});
```

### Driver Location Update (Real-time)
```javascript
// Send every ~5 seconds while online
socket.emit('driver-location', {
  userId: 'driver_user_456def',
  lat: 6.5200,
  lng: 3.3800,
  heading: 45
});
```

### User Watches Ride
```javascript
socket.emit('watch-ride', {
  rideId: 'ride_789xyz'
});

// Receive updates
socket.on('driver-location-update', (data) => {
  console.log('Driver location:', data);
});
```

### User Stops Watching Ride
```javascript
socket.emit('unwatch-ride', {
  rideId: 'ride_789xyz'
});
```

### Chat Messages
```javascript
// Join chat room
socket.emit('join-chat', {
  contextId: 'ride_789xyz',
  contextType: 'ride'
});

// Send message
socket.emit('send-message', {
  receiverId: 'driver_user_456def',
  content: 'I am at the pickup location',
  rideId: 'ride_789xyz'
});

// Receive message
socket.on('new-message', {
  id: 'msg_001',
  senderId: 'driver_user_456def',
  receiverId: 'user_123abc',
  content: 'I am 2 minutes away',
  rideId: 'ride_789xyz',
  createdAt: '2026-04-06T10:12:00.000Z',
  read: false
});

// Mark message as read
socket.emit('mark-read', {
  messageIds: ['msg_001', 'msg_002']
});
```

---

## Status Transitions

### Ride Status Flow:
```
PENDING → NEGOTIATING → ACCEPTED → IN_PROGRESS → COMPLETED
   ↓           ↓            ↓           ↓
CANCELLED  CANCELLED   CANCELLED   CANCELLED
```

### Offer Status Flow:
```
PENDING → ACCEPTED
   ↓
REJECTED / WITHDRAWN
```

### Driver Status Flow:
```
OFFLINE → ONLINE_AVAILABLE → IN_RIDE → ONLINE_AVAILABLE
```

---

## Error Handling

### Common Error Responses

**Unauthorized (No Token):**
```json
{
  "success": false,
  "statusCode": 401,
  "message": "Unauthorized"
}
```

**Ride Not Found:**
```json
{
  "success": false,
  "statusCode": 404,
  "message": "Ride not found"
}
```

**Ride Already Assigned:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Ride already assigned to a driver"
}
```

**Driver Already Made an Offer:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "You have already made an offer for this ride"
}
```

**No Pending Offer from Driver:**
```json
{
  "success": false,
  "statusCode": 404,
  "message": "No pending offer from this driver"
}
```

**Invalid Rating:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Rating must be between 1 and 5"
}
```

**Already Rated:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "You have already rated this ride"
}
```

**Ride Not Completed:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Ride must be completed before rating"
}
```

**Driver Location Not Found:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Driver location not found. Please update location first."
}
```

**Invalid Driver IDs (Counter-Offer):**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "driverIds must be a non-empty array"
}
```

---

## Additional Features

### Auto-Accept Feature

User can enable auto-accept to automatically accept offers at or below a certain price:

**Request:**
```http
PATCH /api/v1/rides/ride_789xyz/auto-accept
Authorization: Bearer <user_access_token>
Content-Type: application/json

{
  "autoAcceptEnabled": true,
  "autoAcceptPrice": 2800
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Auto-accept enabled successfully",
  "data": {
    "id": "ride_789xyz",
    "autoAcceptEnabled": true,
    "autoAcceptPrice": 2800,
    ...
  }
}
```

Any driver offer at or below ₦2,800 will be automatically selected.

---

### Scheduled Rides

User can schedule a ride for a future time:

**Request:**
```http
POST /api/v1/rides
Authorization: Bearer <user_access_token>
Content-Type: application/json

{
  "pickup": {...},
  "destination": {...},
  "offeredPrice": 2500,
  "paymentMethod": "CASH",
  "scheduledFor": "2026-04-07T09:00:00.000Z"
}
```

**Behavior:**
- Ride status starts as `SCHEDULED`
- Drivers are not notified immediately
- At scheduled time, ride activates (status → `PENDING`) and drivers are notified

---

### User History

Get all user's rides:

**Request:**
```http
GET /api/v1/rides/user?status=COMPLETED&page=1&limit=10
Authorization: Bearer <user_access_token>
```

---

### Driver History

Get all driver's rides:

**Request:**
```http
GET /api/v1/rides/driver
Authorization: Bearer <driver_access_token>
```

---

## API Endpoints Summary

### User Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/rides` | Create a ride request |
| GET | `/api/v1/rides/:id` | Get ride details with all offers |
| GET | `/api/v1/rides/user` | Get user's ride history |
| POST | `/api/v1/rides/:id/user-counter-offer` | **NEW** - User makes counter-offer to drivers |
| POST | `/api/v1/rides/:id/select-driver` | **NEW** - User selects final driver |
| PATCH | `/api/v1/rides/:id/auto-accept` | Toggle auto-accept |
| POST | `/api/v1/rides/:id/rate` | Rate driver after completed ride |
| PATCH | `/api/v1/rides/:id/cancel` | Cancel ride |

### Driver Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/v1/rides/available` | Get nearby available rides (within 10km) |
| POST | `/api/v1/rides/:id/accept` | **UPDATED** - Accept ride (creates offer, doesn't assign) |
| POST | `/api/v1/rides/:id/counter-offer` | Make counter-offer with custom price |
| GET | `/api/v1/rides/driver` | Get driver's ride history |
| PATCH | `/api/v1/rides/:id/start` | Start ride (picked up user) |
| PATCH | `/api/v1/rides/:id/complete` | Complete ride |

---

## Summary

### User Journey:
1. **Create ride request** (All nearby drivers within 7km notified)
2. **Wait for offers** (Multiple drivers can make offers)
3. **View all offers** (See all driver offers with prices)
4. **OPTION A**: Accept one offer directly
5. **OPTION B**: Make counter-offer to selected drivers (adjust price up/down)
6. **Select final driver** (Choose one driver from all offers)
7. **Track driver's location** in real-time
8. **Ride starts** when driver picks up
9. **Ride completes** when driver reaches destination
10. **Rate driver**

### Driver Journey:
1. **Go online** with location updates
2. **Receive notifications** for nearby rides (within 7km if online)
3. **View available rides** via REST API
4. **OPTION A**: Accept at user's price (creates offer)
5. **OPTION B**: Make counter-offer with custom price
6. **Wait for user's decision** (user can counter-offer back or select you)
7. **If selected**: Navigate to pickup location
8. **Start ride** when user is picked up
9. **Complete ride** at destination
10. **Go back to available status**

---

**Key Changes from Previous Version:**

✅ **Multiple drivers can accept** - Not just first-come-first-serve anymore
✅ **User sees all offers** - Compare all drivers and prices
✅ **User can negotiate** - Make counter-offers to specific drivers
✅ **Price flexibility** - User can increase OR decrease price
✅ **Better driver selection** - User chooses best driver, not automatic

**End of Documentation**
