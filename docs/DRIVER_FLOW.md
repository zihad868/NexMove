# 🚕 DRIVER COMPLETE FLOW - একটি সম্পূর্ণ রাইড

> Registration থেকে Ride Complete করা পর্যন্ত সম্পূর্ণ Flow
> প্রতিটি API এবং Socket Event - Full Request & Response সহ

---

## 📋 Table of Contents

1. [Account Creation & Verification](#phase-1-account-creation--verification)
2. [Driver Registration (5-Step KYC)](#phase-2-driver-registration-5-step-kyc)
3. [Admin Approval](#phase-3-admin-approval)
4. [Login & Socket Connection](#phase-4-login--socket-connection)
5. [Go Online & Receive Rides](#phase-5-go-online--receive-rides)
6. [Accept Ride / Make Offer](#phase-6-accept-ride--make-offer)
7. [Real-time Location Tracking](#phase-7-real-time-location-tracking)
8. [Start Ride](#phase-8-start-ride)
9. [Complete Ride](#phase-9-complete-ride)
10. [Go Offline](#phase-10-go-offline)
11. [Chat with User](#phase-11-chat-with-user-optional)

---

## PHASE 1: Account Creation & Verification

### STEP 1: User Account তৈরি

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/users/register
Content-Type: application/json
```

**Request Body:**
```json
{
  "name": "Driver Khan",
  "email": "driver@example.com",
  "password": "DriverPass123",
  "phoneNumber": "+8801987654321"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "User Registered successfully!",
  "data": {
    "email": "driver@example.com",
    "otpSent": true
  }
}
```

**Backend Actions:**
```
✅ User created in DB (role: USER, isVerified: false)
✅ Driver profile automatically created (userId linked)
✅ Password hashed with bcrypt
✅ 6-digit OTP generated and saved to DB
✅ OTP sent via email (Brevo SMTP)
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
  "email": "driver@example.com",
  "otp": "847291"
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
      "id": "driverUserId123",
      "name": "Driver Khan",
      "email": "driver@example.com",
      "phoneNumber": "+8801987654321",
      "role": "USER",
      "status": "ACTIVE",
      "isVerified": true
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6ImRyaXZlclVzZXJJZDEyMyJ9.xyz"
  }
}
```

**Backend Actions:**
```
✅ OTP verified and deleted
✅ User.isVerified = true
✅ JWT token generated
```

**⚠️ Important:**
```javascript
// Save this token - needed for all next steps!
localStorage.setItem('driverToken', response.data.token);
localStorage.setItem('driverUserId', response.data.user.id);
```

---

## PHASE 2: Driver Registration (5-Step KYC)

### STEP 3: Initialize Registration

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/driver-registration/initialize
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "registrationRole": "RIDE_SERVICE"
}
```

**Registration Role Options:**
- `RIDE_SERVICE` - Regular passenger rides (Uber/Pathao style)
- `COURIER_SERVICE` - Package/parcel delivery
- `FREIGHT_SERVICE` - Freight/cargo transport (requires truck/van)

**Response (201 Created):**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Registration initialized successfully",
  "data": {
    "id": "reg001",
    "driverId": "driver001",
    "userId": "driverUserId123",
    "registrationRole": "RIDE_SERVICE",
    "status": "PENDING",
    "currentStep": "PERSONAL_INFO",
    "createdAt": "2024-03-15T09:05:00.000Z"
  }
}
```

**Backend Actions:**
```
✅ Driver profile fetched (or created if not exists)
✅ DriverRegistration created
✅ currentStep = PERSONAL_INFO
✅ status = PENDING
```

**⚠️ Save registrationId:**
```javascript
const registrationId = response.data.id; // "reg001"
// Use this ID in all next registration steps!
```

---

### STEP 4: Submit Personal Information

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/driver-registration/reg001/personal-info
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "firstName": "Khan",
  "middleName": "Ali",
  "lastName": "Ahmed",
  "dateOfBirth": "1995-06-15",
  "nationality": "Bangladeshi",
  "fullAddress": "House 12, Road 5, Block C, Mirpur",
  "city": "Dhaka",
  "postalCode": "1216",
  "country": "Bangladesh"
}
```

**Required Fields:**
- `firstName`, `lastName`, `dateOfBirth`
- `fullAddress`, `city`, `postalCode`

**Validation:**
- Date of birth must be at least 18 years ago

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Personal information saved successfully",
  "data": {
    "id": "personalInfo001",
    "registrationId": "reg001",
    "firstName": "Khan",
    "middleName": "Ali",
    "lastName": "Ahmed",
    "dateOfBirth": "1995-06-15T00:00:00.000Z",
    "nationality": "Bangladeshi",
    "fullAddress": "House 12, Road 5, Block C, Mirpur",
    "city": "Dhaka",
    "postalCode": "1216",
    "country": "Bangladesh",
    "createdAt": "2024-03-15T09:06:00.000Z"
  }
}
```

**Backend Actions:**
```
✅ DriverPersonalInfo created (upsert)
✅ registration.currentStep = DOCUMENT_VERIFICATION
```

---

### STEP 5: Submit Document Verification

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/driver-registration/reg001/document-verification
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Option A - NIN (National ID Number):**
```json
{
  "issuingCountry": "Bangladesh",
  "documentType": "NIN",
  "nin": "12345678901",
  "privacyPolicyAccepted": true
}
```

**Option B - Passport:**
```json
{
  "issuingCountry": "Bangladesh",
  "documentType": "PASSPORT",
  "passportPhotoUrl": "https://example.com/uploads/passport.jpg",
  "privacyPolicyAccepted": true
}
```

**Option C - ID Card:**
```json
{
  "issuingCountry": "Bangladesh",
  "documentType": "ID_CARD",
  "idCardFrontUrl": "https://example.com/uploads/nid-front.jpg",
  "idCardBackUrl": "https://example.com/uploads/nid-back.jpg",
  "privacyPolicyAccepted": true
}
```

**Document Type Rules:**
- `NIN` → requires `nin` field
- `PASSPORT` → requires `passportPhotoUrl`
- `ID_CARD` → requires both `idCardFrontUrl` and `idCardBackUrl`
- `privacyPolicyAccepted` must be `true`

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Document verification saved successfully",
  "data": {
    "id": "docVerif001",
    "registrationId": "reg001",
    "issuingCountry": "Bangladesh",
    "documentType": "NIN",
    "nin": "12345678901",
    "passportPhotoUrl": null,
    "idCardFrontUrl": null,
    "idCardBackUrl": null,
    "privacyPolicyAccepted": true,
    "createdAt": "2024-03-15T09:07:00.000Z"
  }
}
```

**Backend Actions:**
```
✅ DriverDocumentVerification created (upsert)
✅ registration.currentStep = DRIVER_LICENSE
```

---

### STEP 6: Submit Driver License

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/driver-registration/reg001/driver-license
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "licenseNumber": "DL-BD-2024-123456",
  "expiryDate": "2028-12-31",
  "licensePhotoUrl": "https://example.com/uploads/license-photo.jpg",
  "selfiePhotoUrl": "https://example.com/uploads/selfie-with-license.jpg"
}
```

**All 4 fields are required!**

**Validation:**
- `expiryDate` must be in the future (not expired)
- `selfiePhotoUrl` = selfie holding the license

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver license saved successfully",
  "data": {
    "id": "license001",
    "registrationId": "reg001",
    "licenseNumber": "DL-BD-2024-123456",
    "expiryDate": "2028-12-31T00:00:00.000Z",
    "licensePhotoUrl": "https://example.com/uploads/license-photo.jpg",
    "selfiePhotoUrl": "https://example.com/uploads/selfie-with-license.jpg",
    "createdAt": "2024-03-15T09:08:00.000Z"
  }
}
```

**Backend Actions:**
```
✅ DriverLicense created (upsert)
✅ registration.currentStep = VEHICLE_INFORMATION
```

---

### STEP 7: Submit Vehicle Information

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/driver-registration/reg001/vehicle-information
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**For RIDE_SERVICE / COURIER_SERVICE:**
```json
{
  "carBrand": "Toyota",
  "carModel": "Corolla",
  "licensePlateNumber": "Dhaka Metro Ga 12-3456",
  "carColor": "White",
  "vehiclePhotos": [
    "https://example.com/uploads/car-front.jpg",
    "https://example.com/uploads/car-back.jpg",
    "https://example.com/uploads/car-side.jpg"
  ]
}
```

**For FREIGHT_SERVICE (vehicleSize required):**
```json
{
  "carBrand": "Isuzu",
  "carModel": "NKR Truck",
  "licensePlateNumber": "Dhaka Metro Ka 55-7890",
  "carColor": "Blue",
  "vehicleSize": "MEDIUM",
  "vehiclePhotos": [
    "https://example.com/uploads/truck-front.jpg",
    "https://example.com/uploads/truck-side.jpg"
  ]
}
```

**Vehicle Size Options (FREIGHT only):**
- `SMALL` - Small truck/van
- `MEDIUM` - Medium truck
- `LARGE` - Large truck
- `EXTRA_LARGE` - Extra large truck

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Vehicle information saved successfully",
  "data": {
    "id": "vehicle001",
    "registrationId": "reg001",
    "carBrand": "Toyota",
    "carModel": "Corolla",
    "licensePlateNumber": "Dhaka Metro Ga 12-3456",
    "carColor": "White",
    "vehicleSize": null,
    "vehiclePhotos": [
      "https://example.com/uploads/car-front.jpg",
      "https://example.com/uploads/car-back.jpg",
      "https://example.com/uploads/car-side.jpg"
    ],
    "createdAt": "2024-03-15T09:09:00.000Z"
  }
}
```

**Backend Actions:**
```
✅ VehicleInformation created (upsert)
✅ registration.currentStep = VEHICLE_DOCUMENTS
```

---

### STEP 8: Submit Vehicle Documents

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/driver-registration/reg001/vehicle-documents
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "vehicleRegistrationUrl": "https://example.com/uploads/vehicle-registration.jpg",
  "roadworthinessCertUrl": "https://example.com/uploads/roadworthy-cert.jpg"
}
```

**Required:**
- `vehicleRegistrationUrl` - Required

**Optional:**
- `roadworthinessCertUrl` - Optional

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Vehicle documents saved successfully",
  "data": {
    "id": "vehicleDoc001",
    "registrationId": "reg001",
    "vehicleRegistrationUrl": "https://example.com/uploads/vehicle-registration.jpg",
    "roadworthinessCertUrl": "https://example.com/uploads/roadworthy-cert.jpg",
    "createdAt": "2024-03-15T09:10:00.000Z"
  }
}
```

**Backend Actions:**
```
✅ VehicleDocuments created (upsert)
✅ registration.currentStep = COMPLETED ← All steps done!
```

---

### STEP 9: Submit for Admin Review

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/driver-registration/reg001/submit
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**No Request Body**

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Registration submitted successfully",
  "data": {
    "id": "reg001",
    "userId": "driverUserId123",
    "registrationRole": "RIDE_SERVICE",
    "status": "PENDING",
    "currentStep": "COMPLETED"
  }
}
```

**Backend Actions:**
```
✅ Validate all 5 steps are completed
✅ registration.status = PENDING (waiting for admin approval)
```

**Validation Errors (if any step missing):**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Personal information is missing"
}
```

---

### STEP 10: Check Registration Status (Optional)

**API Endpoint:**
```http
GET http://localhost:5000/api/v1/driver-registration/my-registration
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "My registration retrieved successfully",
  "data": {
    "id": "reg001",
    "userId": "driverUserId123",
    "registrationRole": "RIDE_SERVICE",
    "status": "PENDING",
    "currentStep": "COMPLETED",
    "rejectionReason": null,
    "personalInfo": {
      "firstName": "Khan",
      "lastName": "Ahmed",
      "city": "Dhaka"
    },
    "documentVerification": {
      "documentType": "NIN",
      "nin": "12345678901"
    },
    "driverLicense": {
      "licenseNumber": "DL-BD-2024-123456",
      "expiryDate": "2028-12-31T00:00:00.000Z"
    },
    "vehicleInformation": {
      "carBrand": "Toyota",
      "carModel": "Corolla",
      "licensePlateNumber": "Dhaka Metro Ga 12-3456"
    },
    "vehicleDocuments": {
      "vehicleRegistrationUrl": "https://..."
    },
    "createdAt": "2024-03-15T09:05:00.000Z",
    "updatedAt": "2024-03-15T09:10:00.000Z"
  }
}
```

---

## PHASE 3: Admin Approval

### STEP 11: Admin Approves Registration ✅

**API Endpoint (Admin Only):**
```http
PATCH http://localhost:5000/api/v1/driver-registration/reg001/approve
Authorization: Bearer <admin_token>
```

**No Request Body**

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Registration approved successfully",
  "data": {
    "id": "reg001",
    "status": "APPROVED",
    "currentStep": "COMPLETED"
  }
}
```

**Backend Actions:**
```
✅ registration.status = APPROVED
✅ driver.isVerified = true ← Driver now fully verified!
✅ Driver can now go online and accept rides
```

---

### STEP 11B: Admin Rejects Registration ❌ (If Issues Found)

**API Endpoint (Admin Only):**
```http
PATCH http://localhost:5000/api/v1/driver-registration/reg001/reject
Authorization: Bearer <admin_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "rejectionReason": "License photo is blurry. Please resubmit with a clearer image."
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Registration rejected successfully",
  "data": {
    "id": "reg001",
    "status": "REJECTED",
    "rejectionReason": "License photo is blurry. Please resubmit with a clearer image."
  }
}
```

**What Happens:**
Driver can re-submit steps 4-8 and resubmit for review.

---

## PHASE 4: Login & Socket Connection

### STEP 12: Login (পরবর্তীতে)

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/auth/login
Content-Type: application/json
```

**Request Body:**
```json
{
  "email": "driver@example.com",
  "password": "DriverPass123"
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

---

### STEP 13: Update FCM Token

**API Endpoint:**
```http
PUT http://localhost:5000/api/v1/users/profile
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "fcmToken": "fcm_device_token_from_firebase_sdk"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Profile updated successfully",
  "data": {
    "id": "driverUserId123",
    "name": "Driver Khan",
    "fcmToken": "fcm_device_token_from_firebase_sdk"
  }
}
```

**Why Important:**
Ride notifications won't work without FCM token!

---

### STEP 14: Connect to Socket.IO

**Socket Connection:**
```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  transports: ['websocket', 'polling'],
  auth: {
    token: localStorage.getItem('driverToken')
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

---

### STEP 15: Identify as Driver (Socket Event)

**Emit Event:**
```javascript
socket.emit('identify', {
  userId: 'driverUserId123',
  role: 'driver'
});
```

**Backend Actions:**
```
✅ socket.data.userId = 'driverUserId123'
✅ socket.data.role = 'driver'
✅ Driver joins room: user:driverUserId123
✅ Driver joins room: drivers (broadcast room)
```

---

## PHASE 5: Go Online & Receive Rides

### STEP 16: Go Online (Socket Event)

**Emit Event:**
```javascript
socket.emit('driver-go-online', {
  userId: 'driverUserId123',
  lat: 23.8103,
  lng: 90.4125
});

// Listen for confirmation
socket.on('driver-online-success', (data) => {
  console.log('✅ You are now ONLINE:', data);
  // data = {
  //   userId: 'driverUserId123',
  //   status: 'ONLINE_AVAILABLE',
  //   location: { lat: 23.8103, lng: 90.4125 },
  //   timestamp: '2024-03-15T10:00:00.000Z'
  // }
});

socket.on('error', (error) => {
  console.error('❌ Error going online:', error);
});
```

**Backend Actions:**
```
✅ Find driver by userId
✅ Update Redis:
   HSET driver:driver001 lat "23.8103" lng "90.4125" isOnline "true" status "ONLINE_AVAILABLE"
   GEOADD drivers:live 90.4125 23.8103 driver:driver001
   EXPIRE driver:driver001 3600
✅ Update DB: driver.isAvailable = true
```

**⚠️ Important:**
Without going online, you won't receive ride notifications!

---

### STEP 17: Receive Ride Notification (Automatic - FCM)

**Push Notification (Automatic):**
```json
{
  "notification": {
    "title": "🚗 New Ride Available",
    "body": "A ride request is available near you. Offered price: ৳500"
  },
  "data": {
    "type": "NEW_RIDE_AVAILABLE",
    "rideId": "66f8b9876543210fedcba",
    "pickupAddress": "Gulshan-1, Dhaka",
    "destinationAddress": "Dhanmondi 27, Dhaka",
    "pickupLat": "23.8103",
    "pickupLng": "90.4125",
    "destinationLat": "23.7461",
    "destinationLng": "90.3742",
    "offeredPrice": "500",
    "basePriceGenerated": "450",
    "paymentMethod": "CASH",
    "userName": "John Doe",
    "userPhone": "+8801712345678"
  }
}
```

**Trigger Condition:**
- User creates ride
- Driver location within 7km radius
- Driver status: ONLINE_AVAILABLE

---

### STEP 18: Get Available Rides

**API Endpoint:**
```http
GET http://localhost:5000/api/v1/rides/available
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response (200 OK):**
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
      "finalPrice": null,
      "status": "PENDING",
      "paymentMethod": "CASH",
      "distance": "2.34",
      "stops": [],
      "createdAt": "2024-03-15T10:15:00.000Z"
    }
  ]
}
```

**Error if location not set:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Driver location not found. Please update location first."
}
```
→ Go to STEP 16 first!

---

## PHASE 6: Accept Ride / Make Offer

### STEP 19A: Accept Ride at Original Price

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/accept
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**No Request Body**

**Response (200 OK):**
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
    "user": {
      "id": "66f8a1234567890abcdef",
      "name": "John Doe",
      "phoneNumber": "+8801712345678",
      "profileImage": "https://example.com/user.jpg"
    },
    "driver": {
      "id": "driver001",
      "userId": "driverUserId123",
      "name": "Driver Khan",
      "licenseNumber": "DL-BD-2024-123456",
      "vehicleDetails": "Toyota Corolla 2020 - Dhaka Metro Ga 12-3456"
    }
  }
}
```

**Backend Actions:**
```
✅ Ride updated:
   - driverId = driver001
   - status = ACCEPTED
   - finalPrice = 500 (from offeredPrice)
✅ All pending offers → REJECTED
✅ Driver status → IN_RIDE
   Redis: HSET driver:driver001 status "IN_RIDE"
✅ Timeout job removed (BullMQ)
✅ FCM notification to user: "Driver accepted your ride"
```

---

### STEP 19B: Make Counter Offer

**API Endpoint:**
```http
POST http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/counter-offer
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "offeredPrice": 600,
  "message": "Traffic is heavy, but I'm the closest driver. ETA: 3 minutes"
}
```

**Response (201 Created):**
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
      "licenseNumber": "DL-BD-2024-123456",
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

**Backend Actions:**
```
✅ RideOffer created (status: PENDING)
✅ Ride status → NEGOTIATING
✅ FCM notification to user: "Driver Khan offered ৳600 for your ride"
```

---

### STEP 19C: User Accepts Offer (Automatic Notification)

**Push Notification (Automatic):**
```json
{
  "notification": {
    "title": "🎉 Offer Accepted!",
    "body": "John Doe accepted your offer of ৳600"
  },
  "data": {
    "type": "OFFER_ACCEPTED",
    "rideId": "66f8b9876543210fedcba",
    "finalPrice": "600",
    "userName": "John Doe",
    "userPhone": "+8801712345678",
    "pickupAddress": "Gulshan-1, Dhaka"
  }
}
```

**Backend Actions (same time):**
```
✅ offer001.status = ACCEPTED
✅ Other offers → REJECTED
✅ Ride updated:
   - driverId = driver001
   - status = ACCEPTED
   - finalPrice = 600
✅ Driver status → IN_RIDE
✅ Timeout job removed
```

---

## PHASE 7: Real-time Location Tracking

### STEP 20: Send Location Updates (Every 5-10 seconds)

**Emit Event (Repeated):**
```javascript
// Run this in setInterval
setInterval(() => {
  // Get current GPS location
  navigator.geolocation.getCurrentPosition((position) => {
    socket.emit('driver-location', {
      userId: 'driverUserId123',
      rideId: '66f8b9876543210fedcba',
      lat: position.coords.latitude,   // e.g., 23.8115
      lng: position.coords.longitude   // e.g., 90.4140
    });
  });
}, 5000); // Every 5 seconds

// Listen for acknowledgment
socket.on('location-acked', (data) => {
  console.log('✅ Location update sent:', data);
  // data = { success: true }
});
```

**Backend Actions:**
```
✅ Update Redis:
   HSET driver:driver001 lat "23.8115" lng "90.4140" lastUpdated "2024-03-15T10:20:30Z"
   GEOADD drivers:live 90.4140 23.8115 driver:driver001
✅ Broadcast to room: ride:66f8b9876543210fedcba
   Socket event: location-update
   Payload: { userId, lat, lng, timestamp }
✅ User (if watching) receives location update on map
```

**User Receives (Socket Event):**
```json
{
  "userId": "driverUserId123",
  "lat": 23.8115,
  "lng": 90.4140,
  "timestamp": "2024-03-15T10:20:30.000Z"
}
```

---

## PHASE 8: Start Ride

### STEP 21: Start Ride (User উঠলে)

**API Endpoint:**
```http
PATCH http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/start
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "status": "IN_PROGRESS"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride status updated successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "status": "IN_PROGRESS",
    "startedAt": "2024-03-15T10:22:00.000Z",
    "finalPrice": 500,
    "user": {
      "name": "John Doe"
    }
  }
}
```

**Backend Actions:**
```
✅ Ride updated:
   - status = IN_PROGRESS
   - startedAt = current timestamp
✅ FCM notification to user:
   "Driver Khan has started your ride. ETA: 15 minutes"
✅ Socket notification to user:
   Event: ride-status-update
   Payload: { rideId, status: "IN_PROGRESS", startedAt }
```

---

### STEP 22: Continue Location Updates

Same as STEP 20 - keep sending location every 5-10 seconds until ride completes.

---

## PHASE 9: Complete Ride

### STEP 23: Complete Ride (Destination এ পৌঁছালে)

**API Endpoint:**
```http
PATCH http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/complete
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "status": "COMPLETED"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride status updated successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "userId": "66f8a1234567890abcdef",
    "driverId": "driver001",
    "status": "COMPLETED",
    "startedAt": "2024-03-15T10:22:00.000Z",
    "completedAt": "2024-03-15T10:52:00.000Z",
    "finalPrice": 500,
    "duration": 30,
    "user": {
      "name": "John Doe",
      "phoneNumber": "+8801712345678"
    },
    "driver": {
      "name": "Driver Khan",
      "phoneNumber": "+8801987654321",
      "vehicleDetails": "Toyota Corolla 2020"
    }
  }
}
```

**Backend Actions:**
```
✅ Ride updated:
   - status = COMPLETED
   - completedAt = current timestamp
   - duration calculated (completedAt - startedAt)
✅ Driver status → ONLINE_AVAILABLE (available again!)
   Redis: HSET driver:driver001 status "ONLINE_AVAILABLE"
✅ FCM notification to user:
   "Ride completed. Total amount: ৳500"
✅ FCM notification to driver:
   "Ride completed successfully. You earned ৳500"
✅ Socket notifications to both user and driver
```

---

### STEP 24: View My Ride History

**API Endpoint:**
```http
GET http://localhost:5000/api/v1/rides/driver
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver rides fetched successfully",
  "data": [
    {
      "id": "66f8b9876543210fedcba",
      "userId": "66f8a1234567890abcdef",
      "user": {
        "name": "John Doe",
        "phoneNumber": "+8801712345678"
      },
      "pickupAddress": "Gulshan-1, Dhaka",
      "destinationAddress": "Dhanmondi 27, Dhaka",
      "finalPrice": 500,
      "status": "COMPLETED",
      "startedAt": "2024-03-15T10:22:00.000Z",
      "completedAt": "2024-03-15T10:52:00.000Z",
      "duration": 30,
      "createdAt": "2024-03-15T10:15:00.000Z"
    }
  ]
}
```

---

## PHASE 10: Go Offline

### STEP 25: Go Offline (Socket Event)

**Emit Event:**
```javascript
socket.emit('driver-go-offline', {
  userId: 'driverUserId123'
});

// Listen for confirmation
socket.on('driver-offline-success', (data) => {
  console.log('✅ You are now OFFLINE:', data);
  // data = {
  //   userId: 'driverUserId123',
  //   status: 'OFFLINE',
  //   timestamp: '2024-03-15T11:00:00.000Z'
  // }
});

socket.on('error', (error) => {
  console.error('❌ Cannot go offline:', error);
  // Error if IN_RIDE: "Cannot go offline while in active ride"
});
```

**Backend Actions:**
```
✅ Check if driver is IN_RIDE
   - If IN_RIDE → Send error (cannot go offline)
   - If ONLINE_AVAILABLE → Allow offline
✅ Update Redis:
   HSET driver:driver001 status "OFFLINE"
   DEL driver:driver001 (remove from geospatial index)
✅ Update DB: driver.isAvailable = false
```

**⚠️ Important:**
Cannot go offline while in active ride! Complete ride first.

---

### STEP 26: App Closing Handler (Optional but Recommended)

**Emit Event:**
```javascript
// Call this when user closes app or logs out
socket.emit('driver-closing-app', {
  userId: 'driverUserId123'
});
```

**Backend Actions:**
```
✅ Gracefully handle driver disconnect
✅ If ONLINE_AVAILABLE → Mark OFFLINE
✅ If IN_RIDE → Keep status for 5-minute grace period
```

---

## PHASE 11: View Performance & Earnings

### STEP 27: Get Performance Stats

**API Endpoint:**
```http
GET http://localhost:5000/api/v1/drivers/performance/stats?period=daily
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Query Parameters:**
- `period` (required): `daily` or `monthly`
  - `daily` → Last 7 days data (day-wise breakdown)
  - `monthly` → Current month aggregated data

**Response (200 OK) - Daily:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver performance fetched successfully",
  "data": {
    "period": "daily",
    "startDate": "2024-03-09T00:00:00.000Z",
    "endDate": "2024-03-15T23:59:59.999Z",
    "days": [
      {
        "day": "Sunday",
        "deliveries": 0,
        "distance": 0,
        "averageRating": 0,
        "averageTime": 0
      },
      {
        "day": "Monday",
        "deliveries": 5,
        "distance": 42.5,
        "averageRating": 4.6,
        "averageTime": 22.3
      },
      {
        "day": "Tuesday",
        "deliveries": 7,
        "distance": 58.2,
        "averageRating": 4.8,
        "averageTime": 24.1
      },
      {
        "day": "Wednesday",
        "deliveries": 6,
        "distance": 51.3,
        "averageRating": 4.7,
        "averageTime": 23.5
      },
      {
        "day": "Thursday",
        "deliveries": 8,
        "distance": 67.9,
        "averageRating": 4.9,
        "averageTime": 21.8
      },
      {
        "day": "Friday",
        "deliveries": 9,
        "distance": 72.4,
        "averageRating": 4.7,
        "averageTime": 25.2
      },
      {
        "day": "Saturday",
        "deliveries": 10,
        "distance": 85.1,
        "averageRating": 4.8,
        "averageTime": 23.9
      }
    ],
    "summary": {
      "totalDeliveries": 45,
      "totalDistanceCovered": 377.4,
      "averageCustomerRating": 4.8,
      "averageDeliveryTime": 23.5
    }
  }
}
```

**Response (200 OK) - Monthly:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver performance fetched successfully",
  "data": {
    "period": "monthly",
    "startDate": "2024-03-01T00:00:00.000Z",
    "endDate": "2024-03-31T23:59:59.999Z",
    "summary": {
      "totalDeliveries": 187,
      "totalDistanceCovered": 1542.8,
      "averageCustomerRating": 4.7,
      "averageDeliveryTime": 24.2
    }
  }
}
```

**Backend Actions:**
```
✅ Fetch all completed:
   - Rides (COMPLETED status)
   - Courier deliveries (DELIVERED status)
   - Freight deliveries (DELIVERED status)
   - Driver hirings (COMPLETED status)
✅ Calculate distance using Haversine formula
✅ Calculate delivery time (completedAt - startedAt)
✅ Aggregate ratings from all services
✅ Group by day (if period=daily)
```

**What's Included:**
- **Deliveries**: All rides + courier + freight + hirings
- **Distance**: Calculated using pickup → destination coordinates
- **Rating**: Average from all service ratings (ride, courier, freight, hiring)
- **Time**: Average delivery/ride completion time in minutes

---

### STEP 28: Get Earnings Stats

**API Endpoint:**
```http
GET http://localhost:5000/api/v1/drivers/earnings/stats?period=daily
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Query Parameters:**
- `period` (required): `daily`, `weekly`, or `monthly`
  - `daily` → Last 7 days earnings (day-wise breakdown)
  - `weekly` → Last 4 weeks earnings (week-wise breakdown)
  - `monthly` → Last 12 months earnings (month-wise breakdown)

**Response (200 OK) - Daily:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver earnings fetched successfully",
  "data": {
    "period": "daily",
    "startDate": "2024-03-09T00:00:00.000Z",
    "endDate": "2024-03-15T23:59:59.999Z",
    "days": [
      {
        "day": "Sunday",
        "earning": 0
      },
      {
        "day": "Monday",
        "earning": 2150
      },
      {
        "day": "Tuesday",
        "earning": 3250
      },
      {
        "day": "Wednesday",
        "earning": 2890
      },
      {
        "day": "Thursday",
        "earning": 3580
      },
      {
        "day": "Friday",
        "earning": 4120
      },
      {
        "day": "Saturday",
        "earning": 4500
      }
    ],
    "summary": {
      "totalEarnings": 20490,
      "withdrawableBalance": 18441,
      "platformFee": 2049
    }
  }
}
```

**Backend Actions:**
```
✅ Fetch all completed services with finalPrice:
   - Rides (COMPLETED)
   - Courier deliveries (DELIVERED)
   - Freight deliveries (DELIVERED)
   - Driver hirings (COMPLETED)
✅ Sum earnings by day/week/month
✅ Calculate platform fee (10%)
✅ Calculate withdrawable balance (90% of total)
```

**Earnings Calculation:**
```
Total Earnings = Sum of all finalPrice from completed services
Platform Fee = Total Earnings × 10%
Withdrawable Balance = Total Earnings × 90%
```

**Why Withdrawable ≠ Total?**
- Platform takes 10% commission
- Driver receives 90% of total earnings

---

## PHASE 12: Chat with User (Optional)

### STEP 29: Join Chat Room (Socket Event)

**Emit Event:**
```javascript
socket.emit('join-chat', {
  userId: 'driverUserId123',
  otherUserId: '66f8a1234567890abcdef',
  rideId: '66f8b9876543210fedcba'
});

socket.on('chat-joined', (data) => {
  console.log('✅ Chat room joined:', data.roomId);
});
```

---

### STEP 30: Send Message (Socket Event)

**Emit Event:**
```javascript
socket.emit('send-message', {
  senderId: 'driverUserId123',
  receiverId: '66f8a1234567890abcdef',
  content: 'I have arrived at your pickup location',
  rideId: '66f8b9876543210fedcba'
});

socket.on('message-sent', (data) => {
  console.log('✅ Message sent:', data.message);
});
```

---

### STEP 31: Receive Messages (Socket Event)

**Listen Event:**
```javascript
socket.on('chat-message', (data) => {
  console.log('💬 New message from user:', data.message.content);

  // Add to chat UI
  addMessageToChat({
    id: data.message.id,
    sender: data.message.senderId,
    content: data.message.content,
    timestamp: data.message.createdAt
  });
});
```

---

### STEP 32: Get Chat History (REST API)

**API Endpoint:**
```http
GET http://localhost:5000/api/v1/chat/conversation/66f8a1234567890abcdef?rideId=66f8b9876543210fedcba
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
        "senderId": "driverUserId123",
        "receiverId": "66f8a1234567890abcdef",
        "content": "I have arrived at your pickup location",
        "rideId": "66f8b9876543210fedcba",
        "read": true,
        "createdAt": "2024-03-15T10:20:00.000Z"
      },
      {
        "id": "msg002",
        "senderId": "66f8a1234567890abcdef",
        "receiverId": "driverUserId123",
        "content": "I'm near the main gate, wearing a blue shirt",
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

### Registration Steps (1-11):
```
1. POST /users/register
2. POST /users/verify-otp → Get Token
3. POST /driver-registration/initialize → Get registrationId
4. POST /driver-registration/:id/personal-info
5. POST /driver-registration/:id/document-verification
6. POST /driver-registration/:id/driver-license
7. POST /driver-registration/:id/vehicle-information
8. POST /driver-registration/:id/vehicle-documents
9. POST /driver-registration/:id/submit
10. GET /driver-registration/my-registration (check status)
11. ADMIN: PATCH /driver-registration/:id/approve
```

### Operational Steps (12-32):
```
12. POST /auth/login
13. PUT /users/profile (FCM token)
14. Socket: connect
15. Socket: identify (role: driver)
16. Socket: driver-go-online
17. FCM: receive ride notification (automatic)
18. GET /rides/available
19. POST /rides/:id/accept OR POST /rides/:id/counter-offer
20. Socket: driver-location (every 5-10s)
21. PATCH /rides/:id/start
22. Socket: driver-location (continue)
23. PATCH /rides/:id/complete
24. GET /rides/driver (history)
25. Socket: driver-go-offline
26. Socket: driver-closing-app (optional)
27. GET /drivers/performance/stats?period=daily (performance)
28. GET /drivers/earnings/stats?period=daily (earnings)
29-32. Chat (optional)
```

### Socket Events:
```javascript
// Outgoing (Emit)
- identify
- driver-go-online
- driver-go-offline
- driver-location
- driver-closing-app
- join-chat
- send-message
- mark-read

// Incoming (Listen)
- driver-online-success
- driver-offline-success
- location-acked
- notification
- chat-joined
- chat-message
- message-sent
- error
```

---

## 🎯 KEY POINTS

1. **5-Step KYC**: Personal Info → Documents → License → Vehicle Info → Vehicle Docs
2. **Admin Approval Required**: Driver cannot go online until approved
3. **Driver Status Flow**: OFFLINE → ONLINE_AVAILABLE → IN_RIDE → ONLINE_AVAILABLE → OFFLINE
4. **Location Updates**: Every 5-10 seconds via Socket.IO
5. **FCM Notifications**: New rides, offer accepted, ride completed
6. **Redis**: Used for geospatial queries (find nearby rides)
7. **Auto-Online**: Driver status automatically managed by backend
8. **Grace Period**: 5-minute reconnection grace if disconnected during ride
9. **Cannot Offline**: Cannot go offline while IN_RIDE status

---

**Registration Role Options:**
| Role | Description | vehicleSize Required? |
|------|-------------|---------------------|
| `RIDE_SERVICE` | Regular passenger rides | No |
| `COURIER_SERVICE` | Package/parcel delivery | No |
| `FREIGHT_SERVICE` | Freight/cargo transport | Yes (SMALL/MEDIUM/LARGE/EXTRA_LARGE) |

**Document Type Options:**
| Type | Required Fields |
|------|----------------|
| `NIN` | `nin` |
| `PASSPORT` | `passportPhotoUrl` |
| `ID_CARD` | `idCardFrontUrl` + `idCardBackUrl` |

---

**Documentation Version**: 2.0
**Last Updated**: 2026-04-05
**Author**: HDPRO4 Backend Team
