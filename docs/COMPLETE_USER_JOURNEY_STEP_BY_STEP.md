# Complete User Journey - Step by Step
# ইউজার রেজিস্ট্রেশন থেকে রাইড কমপ্লিট পর্যন্ত সম্পূর্ণ Flow

> **এই ডকুমেন্টে প্রতিটি step এর জন্য API endpoint, request/response body, এবং socket events দেওয়া আছে**

---

## 📱 PART 1: USER REGISTRATION & LOGIN

### STEP 1: User Registration (রেজিস্ট্রেশন শুরু)

**API Endpoint:**
```http
POST /api/v1/users/register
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

**Response (Success):**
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

**কি ঘটে (Backend Actions):**
1. ✅ Database এ user create হয় (isVerified: false)
2. ✅ Password bcrypt দিয়ে hash করা হয়
3. ✅ OTP generate হয় (6 digit)
4. ✅ OTP database এ save হয়
5. ✅ Email এর মাধ্যমে OTP পাঠানো হয়

---

### STEP 2: OTP Verification (OTP ভেরিফিকেশন)

**API Endpoint:**
```http
POST /api/v1/users/verify-otp
Content-Type: application/json
```

**Request Body:**
```json
{
  "email": "john@example.com",
  "otp": "123456"
}
```

**Response (Success):**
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
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY2ZjhhMTIzNDU2Nzg5MGFiY2RlZiIsImVtYWlsIjoiam9obkBleGFtcGxlLmNvbSIsInJvbGUiOiJVU0VSIiwiaWF0IjoxNzEwNDk1NjAwLCJleHAiOjE3MTExMDAyMDB9.abc123xyz"
  }
}
```

**কি ঘটে (Backend Actions):**
1. ✅ OTP verify করা হয়
2. ✅ User এর isVerified = true করা হয়
3. ✅ JWT token generate হয়
4. ✅ OTP database থেকে delete হয়

**Client Side Action:**
```javascript
// Token save করুন
localStorage.setItem('token', response.data.token);
localStorage.setItem('user', JSON.stringify(response.data.user));
```

---

### STEP 3: Login (পরবর্তীতে লগইন করার জন্য)

**API Endpoint:**
```http
POST /api/v1/auth/login
Content-Type: application/json
```

**Request Body:**
```json
{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "66f8a1234567890abcdef",
      "name": "John Doe",
      "email": "john@example.com",
      "phoneNumber": "+8801712345678",
      "role": "USER",
      "status": "ACTIVE",
      "isVerified": true,
      "fcmToken": null
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Client Side Action:**
```javascript
// Token save করুন
localStorage.setItem('token', response.data.token);
localStorage.setItem('user', JSON.stringify(response.data.user));
```

---

### STEP 4: Update FCM Token (Push Notification এর জন্য)

**API Endpoint:**
```http
PUT /api/v1/users/profile
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "fcmToken": "fXYZ123abc456def789ghi012jkl345mno"
}
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Profile updated successfully",
  "data": {
    "id": "66f8a1234567890abcdef",
    "name": "John Doe",
    "email": "john@example.com",
    "fcmToken": "fXYZ123abc456def789ghi012jkl345mno"
  }
}
```

**কি ঘটে:**
- FCM token database এ save হয়
- এখন backend এই user কে push notification পাঠাতে পারবে

---

## 🚗 PART 2: CREATE RIDE REQUEST

### STEP 5: Get Pricing Quote (Optional - দাম আগে জানার জন্য)

**API Endpoint:**
```http
GET /api/v1/admin/pricing/quote?pickupLat=23.8103&pickupLng=90.4125&destinationLat=23.7461&destinationLng=90.3742
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Base price estimated successfully",
  "data": {
    "basePrice": 450
  }
}
```

**কি ঘটে:**
- Haversine formula দিয়ে distance calculate হয়
- Pricing config থেকে rate নিয়ে base price calculate হয়
- Formula: `baseFare + (distance × perKmRate) + (time × perMinuteRate)`

---

### STEP 6: Connect to Socket.IO (Real-time updates এর জন্য)

**Socket Connection:**
```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  transports: ['websocket'],
  auth: {
    token: localStorage.getItem('token')
  }
});

socket.on('connect', () => {
  console.log('✅ Socket connected:', socket.id);
});
```

**Socket Event: Identify User**
```javascript
socket.emit('identify', {
  userId: '66f8a1234567890abcdef',  // User ID from localStorage
  role: 'user'
});
```

**কি ঘটে:**
1. ✅ Socket connection establish হয়
2. ✅ Backend এ socket.data.userId এবং socket.data.role set হয়
3. ✅ User automatically `user:66f8a1234567890abcdef` room এ join করে
4. ✅ User automatically `users` broadcast room এ join করে

---

### STEP 7: Create Ride Request (রাইড বুক করা)

**API Endpoint:**
```http
POST /api/v1/rides
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body (Simple - without stops):**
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

**Request Body (With Multiple Stops):**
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

**Response (Success):**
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
      "autoAcceptEnabled": false,
      "autoAcceptPrice": null,
      "startedAt": null,
      "completedAt": null,
      "createdAt": "2024-03-15T10:15:00.000Z",
      "stops": [
        {
          "id": "stop001",
          "sequence": 1,
          "lat": 23.7808,
          "lng": 90.4217,
          "address": "Banani, Dhaka",
          "status": "PENDING"
        }
      ]
    },
    "notifiedDrivers": 8,
    "driverIds": [
      "driver001",
      "driver002",
      "driver003",
      "driver004",
      "driver005",
      "driver006",
      "driver007",
      "driver008"
    ]
  }
}
```

**কি ঘটে (Backend Actions - এটা খুবই গুরুত্বপূর্ণ):**

1. ✅ **Ride create হয়** database এ (status: PENDING)
2. ✅ **Base price calculate হয়** pricing engine দিয়ে
3. ✅ **Stops create হয়** যদি থাকে (sequence order সহ)
4. ✅ **Redis থেকে nearby drivers খুঁজা হয়:**
   ```redis
   GEORADIUS drivers:live 90.4125 23.8103 7000 m WITHCOORD WITHDIST ASC
   ```
   - Radius: 7 km
   - Only drivers with status: "ONLINE_AVAILABLE"

5. ✅ **প্রতিটি nearby driver কে FCM notification পাঠানো হয়:**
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
       "paymentMethod": "CASH"
     }
   }
   ```

6. ✅ **Notification database এ save হয়** (প্রতিটি driver এর জন্য)

7. ✅ **Timeout job schedule হয়** (BullMQ):
   ```javascript
   await rideTimeoutQueue.add(
     `ride-timeout-66f8b9876543210fedcba`,
     { rideId: '66f8b9876543210fedcba' },
     {
       delay: 10 * 60 * 1000,  // 10 minutes
       jobId: `ride-timeout-66f8b9876543210fedcba`
     }
   );
   ```
   - 10 minutes পর automatically cancel হবে যদি কোন driver accept না করে

**Client Side Action:**
```javascript
// User এর UI তে দেখাবে:
// "Finding nearby drivers..."
// "8 drivers notified"
// Loading spinner with "Waiting for driver acceptance..."

// Store ride ID
localStorage.setItem('currentRideId', response.data.ride.id);
```

---

## 👨‍✈️ PART 3: DRIVER RECEIVES & RESPONDS

### STEP 8: Driver Receives FCM Notification

**Driver's Phone:**
```
Notification:
┌─────────────────────────────────┐
│ 🚗 New Ride Available           │
│ Pickup: Gulshan-1 → Drop:       │
│ Dhanmondi 27 | Offered: ৳500    │
└─────────────────────────────────┘
```

**Driver clicks notification → App opens**

---

### STEP 9: Driver Connects to Socket.IO

**Socket Connection (Driver App):**
```javascript
const socket = io('http://localhost:5000', {
  transports: ['websocket'],
  auth: {
    token: localStorage.getItem('driverToken')
  }
});

// Identify as driver
socket.emit('identify', {
  userId: 'driverUserId123',
  role: 'driver'
});
```

**কি ঘটে:**
- Driver automatically `user:driverUserId123` room এ join করে
- Driver automatically `drivers` broadcast room এ join করে

---

### STEP 10: Driver Goes Online

**Socket Event:**
```javascript
socket.emit('driver-go-online', {
  driverId: 'driver001',
  lat: 23.8150,
  lng: 90.4200
});

// Listen for success
socket.on('driver-online-success', (data) => {
  console.log('✅ You are now online', data);
  // data = {
  //   driverId: 'driver001',
  //   status: 'ONLINE_AVAILABLE',
  //   location: { lat: 23.8150, lng: 90.4200 },
  //   timestamp: '2024-03-15T10:16:00Z'
  // }
});
```

**কি ঘটে (Backend):**
1. ✅ Redis এ driver location set হয়:
   ```redis
   HSET driver:driver001 lat "23.8150" lng "90.4200" isOnline "true" status "ONLINE_AVAILABLE"
   GEOADD drivers:live 90.4200 23.8150 driver:driver001
   EXPIRE driver:driver001 3600
   ```

2. ✅ Database এ driver.isAvailable = true update হয়

---

### STEP 11: Driver Views Available Rides

**API Endpoint:**
```http
GET /api/v1/rides/available
Authorization: <driver_token>
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Available rides fetched successfully",
  "data": [
    {
      "id": "66f8b9876543210fedcba",
      "userId": "66f8a1234567890abcdef",
      "user": {
        "id": "66f8a1234567890abcdef",
        "name": "John Doe",
        "phoneNumber": "+8801712345678",
        "profileImage": "https://example.com/user.jpg"
      },
      "pickupLat": 23.8103,
      "pickupLng": 90.4125,
      "pickupAddress": "Gulshan-1, Dhaka",
      "destinationLat": 23.7461,
      "destinationLng": 90.3742,
      "destinationAddress": "Dhanmondi 27, Dhaka",
      "basePriceGenerated": 450,
      "offeredPrice": 500,
      "status": "PENDING",
      "paymentMethod": "CASH",
      "distance": "8.5",
      "stops": [
        {
          "sequence": 1,
          "lat": 23.7808,
          "lng": 90.4217,
          "address": "Banani, Dhaka",
          "status": "PENDING"
        }
      ],
      "createdAt": "2024-03-15T10:15:00.000Z"
    }
  ]
}
```

---

### OPTION A: Driver Accepts at Original Price

**API Endpoint:**
```http
POST /api/v1/rides/66f8b9876543210fedcba/accept
Authorization: <driver_token>
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride accepted successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "userId": "66f8a1234567890abcdef",
    "driverId": "driver001",
    "status": "ACCEPTED",
    "finalPrice": 500,
    "driver": {
      "id": "driver001",
      "userId": "driverUserId123",
      "name": "Driver Khan",
      "licenseNumber": "DL123456",
      "vehicleDetails": "Toyota Corolla 2020 - Dhaka Metro Ga 12-3456",
      "user": {
        "name": "Driver Khan",
        "phoneNumber": "+8801987654321",
        "profileImage": "https://example.com/driver.jpg"
      }
    }
  }
}
```

**কি ঘটে (Backend Actions):**

1. ✅ **Ride update হয়:**
   - driverId = 'driver001'
   - status = 'ACCEPTED'
   - finalPrice = 500 (offeredPrice থেকে)

2. ✅ **Driver status update হয়:**
   - driver.isAvailable = false
   - Redis: `HSET driver:driver001 status "IN_RIDE"`

3. ✅ **অন্য সব pending offers reject হয়** (যদি থাকে)

4. ✅ **Timeout job cancel/remove হয়:**
   ```javascript
   await rideTimeoutQueue.remove(`ride-timeout-66f8b9876543210fedcba`);
   ```

5. ✅ **User কে FCM notification পাঠানো হয়:**
   ```json
   {
     "notification": {
       "title": "🎉 Ride Accepted!",
       "body": "Driver Khan accepted your ride. Vehicle: Dhaka Metro Ga 12-3456"
     },
     "data": {
       "type": "RIDE_ACCEPTED",
       "rideId": "66f8b9876543210fedcba",
       "driverId": "driver001",
       "driverName": "Driver Khan",
       "driverPhone": "+8801987654321",
       "vehicleDetails": "Toyota Corolla 2020 - Dhaka Metro Ga 12-3456",
       "finalPrice": "500"
     }
   }
   ```

6. ✅ **User কে Socket.IO notification:**
   ```javascript
   // Backend sends to user's room
   io.to('user:66f8a1234567890abcdef').emit('notification', {
     type: 'RIDE_ACCEPTED',
     rideId: '66f8b9876543210fedcba',
     driver: {
       id: 'driver001',
       name: 'Driver Khan',
       phone: '+8801987654321',
       vehicle: 'Toyota Corolla 2020',
       photo: 'https://example.com/driver.jpg'
     },
     finalPrice: 500
   });
   ```

**User Side Socket Listener:**
```javascript
socket.on('notification', (data) => {
  if (data.type === 'RIDE_ACCEPTED') {
    // Show "Driver found!" popup
    // Navigate to ride tracking screen
    // Display driver details
  }
});
```

---

### OPTION B: Driver Makes Counter Offer

**API Endpoint:**
```http
POST /api/v1/rides/66f8b9876543210fedcba/counter-offer
Authorization: <driver_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "offeredPrice": 600,
  "message": "Traffic is heavy, but I'm the closest driver. ETA: 3 minutes"
}
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Counter-offer submitted successfully",
  "data": {
    "id": "offer001",
    "rideId": "66f8b9876543210fedcba",
    "driverId": "driver001",
    "offeredPrice": 600,
    "message": "Traffic is heavy, but I'm the closest driver. ETA: 3 minutes",
    "status": "PENDING",
    "driver": {
      "id": "driver001",
      "userId": "driverUserId123",
      "name": "Driver Khan",
      "licenseNumber": "DL123456",
      "vehicleDetails": "Toyota Corolla 2020 - Dhaka Metro Ga 12-3456",
      "user": {
        "name": "Driver Khan",
        "phoneNumber": "+8801987654321",
        "profileImage": "https://example.com/driver.jpg"
      }
    },
    "createdAt": "2024-03-15T10:17:00.000Z"
  }
}
```

**কি ঘটে (Backend Actions):**

1. ✅ **RideOffer create হয়** database এ

2. ✅ **Ride status update হয়:**
   - status = 'NEGOTIATING'

3. ✅ **User কে FCM notification:**
   ```json
   {
     "notification": {
       "title": "💰 New Offer Received",
       "body": "Driver Khan offered ৳600 for your ride"
     },
     "data": {
       "type": "NEW_OFFER_RECEIVED",
       "rideId": "66f8b9876543210fedcba",
       "offerId": "offer001",
       "driverId": "driver001",
       "driverName": "Driver Khan",
       "offeredPrice": "600",
       "message": "Traffic is heavy, but I'm the closest driver. ETA: 3 minutes"
     }
   }
   ```

4. ✅ **User কে Socket.IO notification:**
   ```javascript
   io.to('user:66f8a1234567890abcdef').emit('notification', {
     type: 'NEW_OFFER_RECEIVED',
     rideId: '66f8b9876543210fedcba',
     offer: {
       id: 'offer001',
       driverId: 'driver001',
       driverName: 'Driver Khan',
       offeredPrice: 600,
       message: 'Traffic is heavy...'
     }
   });
   ```

---

### STEP 12: User Views Offers

**API Endpoint:**
```http
GET /api/v1/rides/66f8b9876543210fedcba
Authorization: <user_token>
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride fetched successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "status": "NEGOTIATING",
    "offeredPrice": 500,
    "basePriceGenerated": 450,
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
          "vehicleDetails": "Honda Civic 2019 - Dhaka Metro Ka 98-7654"
        },
        "createdAt": "2024-03-15T10:17:30.000Z"
      }
    ]
  }
}
```

---

### STEP 13: User Accepts an Offer

**API Endpoint:**
```http
POST /api/v1/rides/66f8b9876543210fedcba/accept-offer
Authorization: <user_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "offerId": "offer002",
  "userId": "66f8a1234567890abcdef"
}
```

**Response (Success):**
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
      "vehicleDetails": "Honda Civic 2019 - Dhaka Metro Ka 98-7654",
      "user": {
        "name": "Driver Ahmed",
        "phoneNumber": "+8801555666777",
        "profileImage": "https://example.com/driver2.jpg"
      }
    }
  }
}
```

**কি ঘটে (Backend Actions):**

1. ✅ **Selected offer accept হয়:**
   - offer002.status = 'ACCEPTED'

2. ✅ **অন্য সব offers reject হয়:**
   - offer001.status = 'REJECTED'
   - offer003.status = 'REJECTED' (যদি থাকে)

3. ✅ **Ride update হয়:**
   - driverId = 'driver002'
   - status = 'ACCEPTED'
   - finalPrice = 550

4. ✅ **Driver status update হয়:**
   - driver002.isAvailable = false
   - Redis: `HSET driver:driver002 status "IN_RIDE"`

5. ✅ **Timeout job remove হয়**

6. ✅ **Selected driver কে FCM notification:**
   ```json
   {
     "notification": {
       "title": "🎉 Offer Accepted!",
       "body": "John Doe accepted your offer of ৳550"
     },
     "data": {
       "type": "OFFER_ACCEPTED",
       "rideId": "66f8b9876543210fedcba",
       "finalPrice": "550",
       "userName": "John Doe",
       "userPhone": "+8801712345678",
       "pickupAddress": "Gulshan-1, Dhaka"
     }
   }
   ```

7. ✅ **Rejected drivers কে FCM notification:**
   ```json
   {
     "notification": {
       "title": "Offer Not Selected",
       "body": "User selected another driver for this ride"
     },
     "data": {
       "type": "OFFER_REJECTED",
       "rideId": "66f8b9876543210fedcba"
     }
   }
   ```

---

## 🗺️ PART 4: REAL-TIME TRACKING

### STEP 14: User Starts Watching Ride

**Socket Event (User App):**
```javascript
socket.emit('watch-ride', {
  rideId: '66f8b9876543210fedcba'
});

// Listen for confirmation
socket.on('watching-ride', (data) => {
  console.log('✅ Now watching ride:', data.rideId);
  // data = { rideId: '66f8b9876543210fedcba' }
});
```

**কি ঘটে:**
- User এর socket `ride:66f8b9876543210fedcba` room এ join করে
- এখন এই ride এর সব location updates user পাবে

---

### STEP 15: Driver Sends Location Updates (Repeatedly)

**Socket Event (Driver App - Every 5-10 seconds):**
```javascript
// Driver app runs this in setInterval
setInterval(() => {
  // Get current GPS location
  navigator.geolocation.getCurrentPosition((position) => {
    socket.emit('driver-location', {
      driverId: 'driver002',
      rideId: '66f8b9876543210fedcba',
      lat: position.coords.latitude,  // 23.8120
      lng: position.coords.longitude  // 90.4180
    });
  });
}, 5000); // Every 5 seconds

// Listen for acknowledgment
socket.on('location-acked', (data) => {
  // data = { success: true }
});
```

**কি ঘটে (Backend):**

1. ✅ **Redis এ location update হয়:**
   ```redis
   HSET driver:driver002 lat "23.8120" lng "90.4180" lastUpdated "2024-03-15T10:20:00Z"
   GEOADD drivers:live 90.4180 23.8120 driver:driver002
   ```

2. ✅ **Socket.IO broadcast হয় `ride:66f8b9876543210fedcba` room এ:**
   ```javascript
   io.to('ride:66f8b9876543210fedcba').emit('location-update', {
     driverId: 'driver002',
     lat: 23.8120,
     lng: 90.4180,
     timestamp: '2024-03-15T10:20:00Z'
   });
   ```

**User Side Listener:**
```javascript
socket.on('location-update', (data) => {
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

---

### STEP 16: Driver Starts Ride

**API Endpoint:**
```http
PATCH /api/v1/rides/66f8b9876543210fedcba/start
Authorization: <driver_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "status": "IN_PROGRESS"
}
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride status updated successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "status": "IN_PROGRESS",
    "startedAt": "2024-03-15T10:22:00.000Z",
    "finalPrice": 550
  }
}
```

**কি ঘটে (Backend Actions):**

1. ✅ **Ride update হয়:**
   - status = 'IN_PROGRESS'
   - startedAt = current timestamp

2. ✅ **User কে FCM notification:**
   ```json
   {
     "notification": {
       "title": "🚗 Ride Started",
       "body": "Driver Ahmed has started your ride. Enjoy your journey!"
     },
     "data": {
       "type": "RIDE_STARTED",
       "rideId": "66f8b9876543210fedcba",
       "startedAt": "2024-03-15T10:22:00Z"
     }
   }
   ```

3. ✅ **Socket.IO broadcast:**
   ```javascript
   // To user's room
   io.to('user:66f8a1234567890abcdef').emit('ride-status-update', {
     rideId: '66f8b9876543210fedcba',
     status: 'IN_PROGRESS',
     startedAt: '2024-03-15T10:22:00Z'
   });
   ```

**User Side Listener:**
```javascript
socket.on('ride-status-update', (data) => {
  if (data.status === 'IN_PROGRESS') {
    // Update UI
    showNotification('Ride Started!');
    // Start showing live route
    enableLiveRouteTracking();
  }
});
```

---

## 🏁 PART 5: RIDE COMPLETION

### STEP 17: Driver Completes Ride

**API Endpoint:**
```http
PATCH /api/v1/rides/66f8b9876543210fedcba/complete
Authorization: <driver_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "status": "COMPLETED"
}
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride status updated successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "userId": "66f8a1234567890abcdef",
    "driverId": "driver002",
    "status": "COMPLETED",
    "startedAt": "2024-03-15T10:22:00.000Z",
    "completedAt": "2024-03-15T10:52:00.000Z",
    "finalPrice": 550,
    "duration": 30,
    "user": {
      "name": "John Doe",
      "phoneNumber": "+8801712345678"
    },
    "driver": {
      "name": "Driver Ahmed",
      "phoneNumber": "+8801555666777",
      "vehicleDetails": "Honda Civic 2019"
    }
  }
}
```

**কি ঘটে (Backend Actions):**

1. ✅ **Ride update হয়:**
   - status = 'COMPLETED'
   - completedAt = current timestamp
   - duration calculated (completedAt - startedAt)

2. ✅ **Driver status update হয়:**
   - driver002.isAvailable = true (back to available)
   - Redis: `HSET driver:driver002 status "ONLINE_AVAILABLE"`

3. ✅ **User কে FCM notification:**
   ```json
   {
     "notification": {
       "title": "✅ Ride Completed",
       "body": "Your ride is complete. Total amount: ৳550. Thank you!"
     },
     "data": {
       "type": "RIDE_COMPLETED",
       "rideId": "66f8b9876543210fedcba",
       "finalPrice": "550",
       "duration": "30",
       "completedAt": "2024-03-15T10:52:00Z"
     }
   }
   ```

4. ✅ **Driver কে FCM notification:**
   ```json
   {
     "notification": {
       "title": "💰 Ride Completed",
       "body": "Ride completed successfully. You earned ৳550"
     },
     "data": {
       "type": "RIDE_COMPLETED",
       "rideId": "66f8b9876543210fedcba",
       "earnings": "550",
       "completedAt": "2024-03-15T10:52:00Z"
     }
   }
   ```

5. ✅ **Socket.IO broadcast to both:**
   ```javascript
   // To user
   io.to('user:66f8a1234567890abcdef').emit('ride-status-update', {
     rideId: '66f8b9876543210fedcba',
     status: 'COMPLETED',
     completedAt: '2024-03-15T10:52:00Z',
     finalPrice: 550,
     duration: 30
   });

   // To driver
   io.to('user:driverUserId456').emit('ride-status-update', {
     rideId: '66f8b9876543210fedcba',
     status: 'COMPLETED',
     earnings: 550
   });
   ```

**User Side Listener:**
```javascript
socket.on('ride-status-update', (data) => {
  if (data.status === 'COMPLETED') {
    // Stop location tracking
    stopLocationTracking();

    // Show completion screen with:
    // - Total amount
    // - Duration
    // - Route summary
    // - Rating option
    showRideCompletionScreen(data);

    // Clear current ride
    localStorage.removeItem('currentRideId');
  }
});
```

---

### STEP 18: User Stops Watching Ride

**Socket Event (User App):**
```javascript
socket.emit('unwatch-ride', {
  rideId: '66f8b9876543210fedcba'
});
```

**কি ঘটে:**
- User এর socket `ride:66f8b9876543210fedcba` room থেকে leave করে

---

### STEP 19: View Ride History

**API Endpoint:**
```http
GET /api/v1/rides/user?page=1&limit=10&status=COMPLETED
Authorization: <user_token>
```

**Response (Success):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User rides fetched successfully",
  "data": [
    {
      "id": "66f8b9876543210fedcba",
      "pickupAddress": "Gulshan-1, Dhaka",
      "destinationAddress": "Dhanmondi 27, Dhaka",
      "finalPrice": 550,
      "status": "COMPLETED",
      "startedAt": "2024-03-15T10:22:00.000Z",
      "completedAt": "2024-03-15T10:52:00.000Z",
      "duration": 30,
      "driver": {
        "name": "Driver Ahmed",
        "vehicleDetails": "Honda Civic 2019 - Dhaka Metro Ka 98-7654"
      }
    }
  ],
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 15
  }
}
```

---

## 🔄 SPECIAL FLOWS

### AUTO-ACCEPT FEATURE

**Enable Auto-Accept on Ride:**

**API Endpoint:**
```http
PATCH /api/v1/rides/66f8b9876543210fedcba/auto-accept
Authorization: <user_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "autoAcceptEnabled": true,
  "autoAcceptPrice": 600
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Auto-accept enabled successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "autoAcceptEnabled": true,
    "autoAcceptPrice": 600
  }
}
```

**কিভাবে কাজ করে:**
- যখন কোন driver offer করে (counter-offer)
- Backend check করে: `offeredPrice <= autoAcceptPrice`
- যদি true হয়, automatically offer accept হয়ে যায়
- User কে manual accept করতে হয় না
- First driver যে qualify করবে, সে automatically selected হবে

---

### RIDE TIMEOUT (AUTO-CANCEL)

**যদি 10 minutes এ কোন driver accept না করে:**

**Background Job Executes:**
```javascript
// After 10 minutes
rideTimeoutWorker.process(async (job) => {
  const { rideId } = job.data;

  // Check ride status
  const ride = await prisma.ride.findUnique({
    where: { id: rideId }
  });

  if (ride.status === 'PENDING' || ride.status === 'NEGOTIATING') {
    // Cancel ride
    await prisma.ride.update({
      where: { id: rideId },
      data: {
        status: 'CANCELLED',
        cancelReason: 'No driver accepted within timeout period',
        cancelledAt: new Date()
      }
    });

    // Notify user
    await sendFCMNotification(ride.userId, {
      title: '⏰ Ride Request Expired',
      body: 'No driver accepted your ride. Please try again.',
      data: {
        type: 'RIDE_TIMEOUT',
        rideId: rideId
      }
    });
  }
});
```

**User Receives Notification:**
```json
{
  "notification": {
    "title": "⏰ Ride Request Expired",
    "body": "No driver accepted your ride. Please try again."
  },
  "data": {
    "type": "RIDE_TIMEOUT",
    "rideId": "66f8b9876543210fedcba"
  }
}
```

---

### CANCEL RIDE (User Side)

**API Endpoint:**
```http
PATCH /api/v1/rides/66f8b9876543210fedcba/cancel
Authorization: <user_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "status": "CANCELLED"
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride cancelled successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "status": "CANCELLED",
    "cancelledAt": "2024-03-15T10:25:00Z"
  }
}
```

**কি ঘটে:**
1. ✅ Ride status = 'CANCELLED'
2. ✅ যদি driver assigned ছিল, তাহলে driver.isAvailable = true
3. ✅ Timeout job remove হয়
4. ✅ Driver কে notification যায় (যদি assigned ছিল)

---

## 📊 COMPLETE FLOW SUMMARY

```
USER JOURNEY:
1. Register → 2. Verify OTP → 3. Login → 4. Update FCM Token
          ↓
5. Connect Socket.IO → 6. Identify User
          ↓
7. Get Price Quote → 8. Create Ride Request
          ↓
9. Wait for Driver (Receive notifications)
          ↓
10. View Offers → 11. Accept Offer (or driver accepts directly)
          ↓
12. Watch Ride (Socket) → 13. Receive Location Updates
          ↓
14. Driver Starts Ride → 15. Real-time Tracking
          ↓
16. Ride Completed → 17. View Receipt → 18. Unwatch Ride
          ↓
19. View Ride History
```

```
SOCKET EVENTS TIMELINE:
User: socket.connect()
User: socket.emit('identify', { userId, role: 'user' })
User: socket.emit('watch-ride', { rideId })
User: socket.on('location-update') // Repeated every 5s
User: socket.on('ride-status-update')
User: socket.on('notification')
User: socket.emit('unwatch-ride', { rideId })
```

```
API CALLS COUNT:
Registration Flow: 4 API calls
Create Ride: 2 API calls (1 optional quote)
Accept Ride: 1-2 API calls (view offers + accept)
Ride Progress: 2 API calls (start + complete)
History: 1 API call

Total: ~10-12 API calls for complete journey
```

---

## 🎯 KEY TAKEAWAYS

### প্রতিটি Ride এর জন্য:
1. ✅ **7 main API calls** (user side)
2. ✅ **5+ Socket events** (real-time updates)
3. ✅ **4-6 FCM notifications** (driver + user)
4. ✅ **Redis operations** (location tracking)
5. ✅ **Background job** (timeout handler)

### Real-time Communication:
- **Socket.IO**: Driver location updates (every 5-10s)
- **FCM**: Push notifications (when app closed)
- **Redis**: Geospatial queries (find nearby drivers)

### Critical Paths:
- **Ride Creation** → Find drivers → Notify → Timeout job
- **Accept Ride** → Update status → Remove timeout → Notify
- **Location Updates** → Redis → Socket broadcast → User map
- **Complete Ride** → Update status → Make driver available → Notify both

---

**Documentation Version**: 1.0
**Last Updated**: March 15, 2024
**Complete Journey**: Registration → Ride → Completion
