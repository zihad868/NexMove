# Driver Complete Journey — Step by Step
# Registration থেকে Ride Complete পর্যন্ত সম্পূর্ণ Flow

> Serial wise সব step — REST API এবং Socket.IO একসাথে
> প্রতিটি step এ req body, response এবং backend action সহ

---

## ══════════════════════════════════════════
## PHASE 1: ACCOUNT তৈরি ও OTP VERIFY
## ══════════════════════════════════════════

---

### ▶ STEP 1 — User Account তৈরি করুন

**TYPE:** `REST API — Public`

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

**Response:**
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
DB → User তৈরি হয়  (role: USER, isVerified: false)
Email → 6-digit OTP পাঠানো হয় driver@example.com এ
```

---

### ▶ STEP 2 — OTP Verify করুন

**TYPE:** `REST API — Public`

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

**Response:**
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
      "role": "USER",
      "status": "ACTIVE",
      "isVerified": true
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6ImRyaXZlclVzZXJJZDEyMyJ9.xyz"
  }
}
```

**⚠️ এই token save করুন — পরের সব step এ লাগবে**

```
Backend Actions:
DB → user.isVerified = true
DB → OTP delete হয়
JWT → token generate হয়
```

---

## ══════════════════════════════════════════
## PHASE 2: LOGIN (পরের বার app খুললে)
## ══════════════════════════════════════════

---

### ▶ STEP 3 — Login করুন

**TYPE:** `REST API — Public`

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

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "driverUserId123",
      "name": "Driver Khan",
      "email": "driver@example.com",
      "role": "USER",
      "status": "ACTIVE",
      "fcmToken": null
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

### ▶ STEP 4 — FCM Token সেট করুন

**TYPE:** `REST API — Protected`

```http
PUT http://localhost:5000/api/v1/users/profile
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "fcmToken": "fcm_device_token_from_firebase_sdk"
}
```

**Response:**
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

**কেন দরকার:** Ride notification FCM দিয়ে আসে — token না থাকলে notification পাবে না।

---

## ══════════════════════════════════════════
## PHASE 3: DRIVER REGISTRATION (5 STEPS)
## ══════════════════════════════════════════

> এই phase এ driver তার personal, document, license, vehicle info submit করে।
> সব step complete হলে admin review করে approve করবে।
> Registration step order:
> PERSONAL_INFO → DOCUMENT_VERIFICATION → DRIVER_LICENSE → VEHICLE_INFORMATION → VEHICLE_DOCUMENTS → COMPLETED

---

### ▶ STEP 5 — Registration Initialize করুন

**TYPE:** `REST API — Protected (USER or DRIVER)`

```http
POST http://localhost:5000/api/v1/driver-registration/initialize
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "registrationRole": "RIDE_SERVICE"
}
```

> **registrationRole এর Options:**
> - `"RIDE_SERVICE"` — সাধারণ ride (Uber/Pathao type)
> - `"COURIER_SERVICE"` — package/parcel delivery
> - `"FREIGHT_SERVICE"` — বড় মাল পরিবহন (truck/van)

**Response:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Registration initialized successfully",
  "data": {
    "id": "reg001",
    "userId": "driverUserId123",
    "registrationRole": "RIDE_SERVICE",
    "status": "PENDING",
    "currentStep": "PERSONAL_INFO",
    "createdAt": "2024-03-15T09:05:00.000Z",
    "updatedAt": "2024-03-15T09:05:00.000Z"
  }
}
```

**⚠️ `data.id` = "reg001" — এই registrationId পরের সব step এ URL এ লাগবে**

```
Backend Actions:
DB → যদি Driver profile না থাকে → Driver তৈরি হয় { userId }
DB → DriverRegistration তৈরি হয়
     status: PENDING
     currentStep: PERSONAL_INFO
```

---

### ▶ STEP 6 — Personal Information দিন

**TYPE:** `REST API — Protected`

```http
POST http://localhost:5000/api/v1/driver-registration/reg001/personal-info
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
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

> **Required:** `firstName`, `lastName`, `dateOfBirth`, `fullAddress`, `city`, `postalCode`
> **Optional:** `middleName`, `nationality` (default: Nigeria), `country` (default: Nigeria)
> **Validation:** বয়স কমপক্ষে 18 হতে হবে

**Response:**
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

```
Backend Actions:
DB → DriverPersonalInfo upsert (create or update)
DB → registration.currentStep = DOCUMENT_VERIFICATION
```

---

### ▶ STEP 7 — Document Verification দিন

**TYPE:** `REST API — Protected`

```http
POST http://localhost:5000/api/v1/driver-registration/reg001/document-verification
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Option A — NIN দিলে:**
```json
{
  "issuingCountry": "Bangladesh",
  "documentType": "NIN",
  "nin": "12345678901",
  "privacyPolicyAccepted": true
}
```

**Option B — Passport দিলে:**
```json
{
  "issuingCountry": "Bangladesh",
  "documentType": "PASSPORT",
  "passportPhotoUrl": "https://example.com/uploads/passport.jpg",
  "privacyPolicyAccepted": true
}
```

**Option C — ID Card দিলে:**
```json
{
  "issuingCountry": "Bangladesh",
  "documentType": "ID_CARD",
  "idCardFrontUrl": "https://example.com/uploads/nid-front.jpg",
  "idCardBackUrl": "https://example.com/uploads/nid-back.jpg",
  "privacyPolicyAccepted": true
}
```

> **documentType Options:** `"NIN"` | `"PASSPORT"` | `"ID_CARD"`
> **Validation Rules:**
> - `NIN` → `nin` required
> - `PASSPORT` → `passportPhotoUrl` required
> - `ID_CARD` → `idCardFrontUrl` ও `idCardBackUrl` দুটোই required
> - `privacyPolicyAccepted` must be `true`

**Response:**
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

```
Backend Actions:
DB → DriverDocumentVerification upsert
DB → registration.currentStep = DRIVER_LICENSE
```

---

### ▶ STEP 8 — Driver License দিন

**TYPE:** `REST API — Protected`

```http
POST http://localhost:5000/api/v1/driver-registration/reg001/driver-license
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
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

> **All 4 fields Required**
> **Validation:** `expiryDate` ভবিষ্যতের date হতে হবে — expired হলে error
> `selfiePhotoUrl` = license হাতে ধরে তোলা selfie

**Response:**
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

```
Backend Actions:
DB → DriverLicense upsert
DB → registration.currentStep = VEHICLE_INFORMATION
```

---

### ▶ STEP 9 — Vehicle Information দিন

**TYPE:** `REST API — Protected`

```http
POST http://localhost:5000/api/v1/driver-registration/reg001/vehicle-information
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**RIDE_SERVICE / COURIER_SERVICE হলে:**
```json
{
  "carBrand": "Toyota",
  "carModel": "Corolla",
  "licensePlateNumber": "Dhaka Metro Ga 12-3456",
  "carColor": "White",
  "vehiclePhotos": [
    "https://example.com/uploads/car-front.jpg",
    "https://example.com/uploads/car-back.jpg"
  ]
}
```

**FREIGHT_SERVICE হলে (vehicleSize required):**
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

> **vehicleSize Options (FREIGHT only):** `"SMALL"` | `"MEDIUM"` | `"LARGE"` | `"EXTRA_LARGE"`
> **Validation (FREIGHT):** `vehicleSize` required + কমপক্ষে 1টা `vehiclePhotos` required

**Response:**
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
      "https://example.com/uploads/car-back.jpg"
    ],
    "createdAt": "2024-03-15T09:09:00.000Z"
  }
}
```

```
Backend Actions:
DB → VehicleInformation upsert
DB → registration.currentStep = VEHICLE_DOCUMENTS
```

---

### ▶ STEP 10 — Vehicle Documents দিন

**TYPE:** `REST API — Protected`

```http
POST http://localhost:5000/api/v1/driver-registration/reg001/vehicle-documents
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "vehicleRegistrationUrl": "https://example.com/uploads/vehicle-registration.jpg",
  "roadworthinessCertUrl": "https://example.com/uploads/roadworthy-cert.jpg"
}
```

> `vehicleRegistrationUrl` → Required
> `roadworthinessCertUrl` → Optional

**Response:**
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

```
Backend Actions:
DB → VehicleDocuments upsert
DB → registration.currentStep = COMPLETED  ← সব step শেষ!
```

---

### ▶ STEP 11 — Submit করুন (Admin Review এর জন্য)

**TYPE:** `REST API — Protected`

```http
POST http://localhost:5000/api/v1/driver-registration/reg001/submit
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Body নেই।**

**Response:**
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

> **⚠️ Error আসবে যদি কোনো step miss হয়:**
> - `"Personal information is missing"`
> - `"Document verification is missing"`
> - `"Driver license information is missing"`
> - `"Vehicle information is missing"`
> - `"Vehicle documents are missing"`

```
Backend Actions:
DB → registration.status = PENDING (admin review এর অপেক্ষা)
```

---

### ▶ STEP 12 — Registration Status Check করুন (Optional)

**TYPE:** `REST API — Protected`

```http
GET http://localhost:5000/api/v1/driver-registration/my-registration
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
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

## ══════════════════════════════════════════
## PHASE 4: ADMIN APPROVAL
## ══════════════════════════════════════════

---

### ▶ STEP 13 — Admin: Registration Approve ✅

**TYPE:** `REST API — Admin Only`

```http
PATCH http://localhost:5000/api/v1/driver-registration/reg001/approve
Authorization: <admin_token>
```

**Body নেই।**

**Response:**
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

```
Backend Actions:
DB → registration.status = APPROVED
DB → driver.isVerified = true  ← এখন driver fully verified!
```

---

### ▶ STEP 13B — Admin: Registration Reject ❌ (সমস্যা থাকলে)

**TYPE:** `REST API — Admin Only`

```http
PATCH http://localhost:5000/api/v1/driver-registration/reg001/reject
Authorization: <admin_token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "rejectionReason": "License photo is blurry. Please resubmit with a clearer image."
}
```

**Response:**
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

> Reject হলে driver আবার STEP 6-11 করে resubmit করতে পারবে।

---

## ══════════════════════════════════════════
## PHASE 5: SOCKET CONNECT + ONLINE
## ══════════════════════════════════════════

> Admin APPROVED করার পর এই phase শুরু হবে।

---

### ▶ STEP 14 — Socket.IO Connect করুন

**TYPE:** `SOCKET.IO`

```
Postman → New → Socket.IO
URL: http://localhost:5000
Connect বাটন চাপুন

Listen events যোগ করুন:
  driver-online-success
  driver-offline-success
  location-acked
  notification
  error
```

---

### ▶ STEP 15 — Socket: Identify করুন

**TYPE:** `SOCKET EVENT — Emit`

**Event Name:** `identify`

**Body:**
```json
{
  "userId": "driverUserId123",
  "role": "driver"
}
```

Response আসবে না। Server এ join হয়:
```
room: user:driverUserId123
room: drivers
```

---

### ▶ STEP 16 — Socket: Driver Online করুন

**TYPE:** `SOCKET EVENT — Emit`

**Event Name:** `driver-go-online`

**Body:**
```json
{
  "userId": "driverUserId123",
  "lat": 23.8103,
  "lng": 90.4125
}
```

**Listen → `driver-online-success`:**
```json
{
  "userId": "driverUserId123",
  "status": "ONLINE_AVAILABLE",
  "location": { "lat": 23.8103, "lng": 90.4125 },
  "timestamp": "2024-03-15T10:00:00.000Z"
}
```

```
Backend Actions:
Redis HSET driver:driver001 → { lat, lng, isOnline: true, status: ONLINE_AVAILABLE }
Redis GEOADD drivers:live → geospatial index এ add
Redis EXPIRE driver:driver001 → 3600 seconds
DB → driver.isAvailable = true
```

**⚠️ এই step ছাড়া available rides দেখা যাবে না।**

---

## ══════════════════════════════════════════
## PHASE 6: RIDE RECEIVE এবং ACCEPT
## ══════════════════════════════════════════

---

### ▶ STEP 17 — FCM Notification পাবেন (Automatic)

**TYPE:** `PUSH NOTIFICATION`

User ride create করলে automatically phone এ আসবে:
```json
{
  "title": "New Ride Available",
  "body": "A ride request is available near you. Offered price: 500",
  "data": {
    "rideId": "66f8b9876543210fedcba",
    "pickupAddress": "Gulshan-1, Dhaka",
    "destinationAddress": "Dhanmondi 27, Dhaka",
    "offeredPrice": "500",
    "paymentMethod": "CASH",
    "userName": "John Doe"
  }
}
```

শর্ত: Driver এর location 7km এর মধ্যে + status `ONLINE_AVAILABLE`

---

### ▶ STEP 18 — Available Rides দেখুন

**TYPE:** `REST API — Protected (DRIVER)`

```http
GET http://localhost:5000/api/v1/rides/available
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Available rides fetched successfully",
  "data": [
    {
      "id": "66f8b9876543210fedcba",
      "user": {
        "name": "John Doe",
        "phoneNumber": "+8801712345678"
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
      "distance": "2.34",
      "stops": [],
      "createdAt": "2024-03-15T10:15:00.000Z"
    }
  ]
}
```

> **⚠️ Error:** `"Driver location not found. Please update location first."` → STEP 16 আগে করুন।

---

### ▶ STEP 19A — সরাসরি Accept করুন (User এর price তে রাজি হলে)

**TYPE:** `REST API — Protected (DRIVER)`

```http
POST http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/accept
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Body নেই।**

**Response:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Ride accepted successfully",
  "data": {
    "id": "66f8b9876543210fedcba",
    "userId": "driverUserId123",
    "status": "ACCEPTED",
    "finalPrice": 500,
    "user": {
      "name": "John Doe",
      "phoneNumber": "+8801712345678"
    }
  }
}
```

```
Backend Actions:
DB → ride.userId = driverUserId123
DB → ride.finalPrice = 500  (offeredPrice থেকে)
DB → ride.status = ACCEPTED
DB → অন্য সব pending offers → REJECTED
Redis → driver:driver001 status = IN_RIDE
BullMQ → 10min timeout job REMOVE
FCM → User কে: "Driver accepted your ride"
```

---

### ▶ STEP 19B — Counter Offer করুন (Different Price চাইলে)

**TYPE:** `REST API — Protected (DRIVER)`

```http
POST http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/counter-offer
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
{
  "offeredPrice": 600,
  "message": "Traffic is heavy. I'm 3 minutes away."
}
```

**Response:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Counter-offer submitted successfully",
  "data": {
    "id": "offer001",
    "rideId": "66f8b9876543210fedcba",
    "userId": "driverUserId123",
    "offeredPrice": 600,
    "message": "Traffic is heavy. I'm 3 minutes away.",
    "status": "PENDING",
    "driver": {
      "user": { "name": "Driver Khan", "phoneNumber": "+8801987654321" }
    }
  }
}
```

```
Backend Actions:
DB → RideOffer তৈরি (status: PENDING)
DB → ride.status = NEGOTIATING
FCM → User কে: "Driver Khan offered ৳600 for your ride"
```

---

### ▶ STEP 19C — User Accept করলে Notification পাবেন (Automatic)

**TYPE:** `PUSH NOTIFICATION — Automatic`

```json
{
  "title": "Offer Accepted",
  "body": "John Doe has accepted your offer",
  "data": {
    "rideId": "66f8b9876543210fedcba",
    "finalPrice": "600"
  }
}
```

```
Backend Actions (same time):
DB → offer001.status = ACCEPTED
DB → ride.userId = driverUserId123, finalPrice = 600, status = ACCEPTED
Redis → driver:driver001 status = IN_RIDE
BullMQ → timeout job REMOVE
```

---

## ══════════════════════════════════════════
## PHASE 7: LOCATION TRACKING (Pickup যাওয়া)
## ══════════════════════════════════════════

---

### ▶ STEP 20 — Socket: Location Update পাঠান (প্রতি 5-10 সেকেন্ডে)

**TYPE:** `SOCKET EVENT — Emit (Repeated)`

**Event Name:** `driver-location`

**Body:**
```json
{
  "userId": "driverUserId123",
  "rideId": "66f8b9876543210fedcba",
  "lat": 23.8115,
  "lng": 90.4140
}
```

**Listen → `location-acked`:**
```json
{ "success": true }
```

User এর socket এ automatically যাবে → `location-update`:
```json
{
  "userId": "driverUserId123",
  "lat": 23.8115,
  "lng": 90.4140,
  "timestamp": "2024-03-15T10:20:30.000Z"
}
```

```
Backend Actions:
Redis HSET driver:driver001 → lat, lng, lastUpdated update
Redis GEOADD drivers:live → position update
Socket → ride:66f8b9876543210fedcba room এ broadcast
         (User watch-ride করলে map update পাবে)
```

---

## ══════════════════════════════════════════
## PHASE 8: RIDE START
## ══════════════════════════════════════════

---

### ▶ STEP 21 — Ride Start করুন (User উঠলে)

**TYPE:** `REST API — Protected (DRIVER)`

```http
PATCH http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/start
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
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
    "id": "66f8b9876543210fedcba",
    "status": "IN_PROGRESS",
    "startedAt": "2024-03-15T10:22:00.000Z",
    "finalPrice": 500
  }
}
```

```
Backend Actions:
DB → ride.status = IN_PROGRESS
DB → ride.startedAt = now
FCM → User কে: "Driver Khan has started your ride. ETA: 15 minutes"
```

---

### ▶ STEP 22 — Socket: Location Update চালিয়ে যান (Destination পর্যন্ত)

STEP 20 এর মতোই — same event, same body, শুধু coordinates বদলাবে।

---

## ══════════════════════════════════════════
## PHASE 9: RIDE COMPLETE
## ══════════════════════════════════════════

---

### ▶ STEP 23 — Ride Complete করুন (Destination এ পৌঁছালে)

**TYPE:** `REST API — Protected (DRIVER)`

```http
PATCH http://localhost:5000/api/v1/rides/66f8b9876543210fedcba/complete
Authorization: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
Content-Type: application/json
```

**Request Body:**
```json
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
    "id": "66f8b9876543210fedcba",
    "status": "COMPLETED",
    "startedAt": "2024-03-15T10:22:00.000Z",
    "completedAt": "2024-03-15T10:52:00.000Z",
    "finalPrice": 500,
    "user": { "name": "John Doe" }
  }
}
```

```
Backend Actions:
DB → ride.status = COMPLETED
DB → ride.completedAt = now
Redis → driver:driver001 status = ONLINE_AVAILABLE  ← আবার available!
FCM → User AND Driver দুজনকেই:
      Title: "Ride Completed"
      Body:  "Ride completed. Total amount: ৳500"
      data:  { finalPrice: 500, duration: 30 }
```

---

## ══════════════════════════════════════════
## PHASE 10: OFFLINE যাওয়া
## ══════════════════════════════════════════

---

### ▶ STEP 24 — Socket: Offline করুন

**TYPE:** `SOCKET EVENT — Emit`

**Event Name:** `driver-go-offline`

**Body:**
```json
{
  "userId": "driverUserId123"
}
```

**Listen → `driver-offline-success`:**
```json
{
  "userId": "driverUserId123",
  "status": "OFFLINE",
  "timestamp": "2024-03-15T11:00:00.000Z"
}
```

> **⚠️ IN_RIDE অবস্থায় হলে `error` আসবে:** `{ "message": "Cannot go offline while in a ride" }`

---

### ▶ STEP 25 — App বন্ধের আগে (Optional কিন্তু Recommended)

**TYPE:** `SOCKET EVENT — Emit`

**Event Name:** `driver-closing-app`

**Body:**
```json
{
  "userId": "driverUserId123"
}
```

---

## ══════════════════════════════════════════════════════════
## FULL SERIAL ORDER — ONE PAGE COMPLETE REFERENCE
## ══════════════════════════════════════════════════════════

```
┌────┬──────────────────────────────────────────────┬──────────┬─────────────────────────────────────────────┐
│ #  │ ACTION                                       │ TYPE     │ ENDPOINT / EVENT                            │
├────┼──────────────────────────────────────────────┼──────────┼─────────────────────────────────────────────┤
│    │ ── ACCOUNT ──                                │          │                                             │
│ 1  │ Account তৈরি                                 │ REST     │ POST /users/register                        │
│ 2  │ OTP verify → token পাবেন                     │ REST     │ POST /users/verify-otp                      │
│    │ ── LOGIN (পরের বার) ──                       │          │                                             │
│ 3  │ Login                                        │ REST     │ POST /auth/login                            │
│ 4  │ FCM token save                               │ REST     │ PUT  /users/profile                         │
│    │ ── DRIVER REGISTRATION ──                    │          │                                             │
│ 5  │ Initialize (role বেছে নিন) → registrationId  │ REST     │ POST /driver-registration/initialize        │
│ 6  │ Personal info                                │ REST     │ POST /driver-registration/:id/personal-info │
│ 7  │ Document verification (NIN/PASSPORT/ID_CARD) │ REST     │ POST /driver-registration/:id/document-verification │
│ 8  │ Driver license                               │ REST     │ POST /driver-registration/:id/driver-license│
│ 9  │ Vehicle information                          │ REST     │ POST /driver-registration/:id/vehicle-information  │
│ 10 │ Vehicle documents                            │ REST     │ POST /driver-registration/:id/vehicle-documents    │
│ 11 │ Submit for admin review                      │ REST     │ POST /driver-registration/:id/submit         │
│ 12 │ Status check (Optional)                      │ REST     │ GET  /driver-registration/my-registration    │
│    │ ── ADMIN SIDE ──                             │          │                                             │
│ 13 │ Admin approve → driver.isVerified = true     │ REST     │ PATCH /driver-registration/:id/approve       │
│    │ ── SOCKET + ONLINE ──                        │          │                                             │
│ 14 │ Socket connect                               │ SOCKET   │ Connect http://localhost:5000               │
│ 15 │ Identify                                     │ SOCKET ↑ │ emit: identify                              │
│ 16 │ Go online                                    │ SOCKET ↑ │ emit: driver-go-online                      │
│    │                                              │          │ listen: driver-online-success               │
│    │ ── RIDE ──                                   │          │                                             │
│ 17 │ Ride notification পাবেন                      │ FCM AUTO │ (automatic)                                 │
│ 18 │ Available rides দেখুন                        │ REST     │ GET /rides/available                        │
│ 19A│ Accept at user price                          │ REST     │ POST /rides/:id/accept                      │
│ OR │                                              │          │                                             │
│ 19B│ Counter offer                                │ REST     │ POST /rides/:id/counter-offer               │
│ 19C│ User accept → FCM পাবেন                      │ FCM AUTO │ (automatic)                                 │
│    │ ── TRACKING (PICKUP) ──                     │          │                                             │
│ 20 │ Location update (প্রতি 5s)                    │ SOCKET ↑ │ emit: driver-location → listen: location-acked │
│    │ ── START ──                                  │          │                                             │
│ 21 │ Ride start                                   │ REST     │ PATCH /rides/:id/start { status: "IN_PROGRESS" }  │
│    │ ── TRACKING (DESTINATION) ──                 │          │                                             │
│ 22 │ Location update continue (প্রতি 5s)           │ SOCKET ↑ │ emit: driver-location → listen: location-acked │
│    │ ── COMPLETE ──                               │          │                                             │
│ 23 │ Ride complete                                │ REST     │ PATCH /rides/:id/complete { status: "COMPLETED" } │
│    │ ── OFFLINE ──                                │          │                                             │
│ 24 │ Go offline                                   │ SOCKET ↑ │ emit: driver-go-offline                     │
│    │                                              │          │ listen: driver-offline-success              │
│ 25 │ App close (Optional)                         │ SOCKET ↑ │ emit: driver-closing-app                    │
└────┴──────────────────────────────────────────────┴──────────┴─────────────────────────────────────────────┘
```

---

## Registration Step Flow

```
[STEP 5] initialize
     │
     ▼
[STEP 6] PERSONAL_INFO ──────────▶ [STEP 7] DOCUMENT_VERIFICATION
                                                     │
                                                     ▼
[STEP 10] VEHICLE_DOCUMENTS ◀── [STEP 9] VEHICLE_INFORMATION ◀── [STEP 8] DRIVER_LICENSE
     │
     ▼
  COMPLETED
     │
     ▼
[STEP 11] Submit → status: PENDING
     │
     ▼
[STEP 13] Admin APPROVE → driver.isVerified = true
```

---

## Quick Reference: registrationRole vs Document Types

| registrationRole | কি করে | vehicleSize লাগে? |
|----------------|--------|-----------------|
| `RIDE_SERVICE` | সাধারণ passenger ride | না |
| `COURIER_SERVICE` | Package/parcel delivery | না |
| `FREIGHT_SERVICE` | মালবাহী truck/van | **হ্যাঁ (Required)** |

| documentType | Required Fields |
|-------------|----------------|
| `NIN` | `nin` |
| `PASSPORT` | `passportPhotoUrl` |
| `ID_CARD` | `idCardFrontUrl` + `idCardBackUrl` (দুটোই) |
