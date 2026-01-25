# Driver Hiring Service - Complete API Documentation

## Table of Contents

- [Overview](#overview)
- [Service Architecture](#service-architecture)
- [Database Models](#database-models)
- [API Endpoints](#api-endpoints)
- [Request/Response Examples](#requestresponse-examples)
- [Business Logic](#business-logic)
- [Integration Guide](#integration-guide)

---

## Overview

The **Driver Hiring Service** enables users to hire personal drivers for specified durations (days/hours). Unlike ride-sharing services that focus on point-to-point trips, this service allows users to have a dedicated driver for extended periods with multi-stop routes.

### Key Features

- ✅ Duration-based hiring (days + hours)
- ✅ Flexible vehicle ownership (user provides OR driver provides)
- ✅ Multi-stop route planning
- ✅ Competitive driver bidding system
- ✅ Auto-accept pricing for instant matching
- ✅ Real-time service tracking
- ✅ Comprehensive rating system with feedback tags
- ✅ Raise fare feature for better driver attraction

### Service Flow

```
User Creates Hiring Request
    ↓
Drivers Browse Available Requests
    ↓
Drivers Make Offers with Daily Rates
    ↓
User Reviews & Accepts Best Offer
    ↓
Driver Starts Service at Pickup Time
    ↓
Service in Progress (multi-day tracking)
    ↓
User Completes Service
    ↓
User Rates Driver & Provides Feedback
```

---

## Service Architecture

### Technology Stack

- **Framework**: Express.js + TypeScript
- **Database**: MongoDB via Prisma ORM
- **Authentication**: JWT-based auth middleware
- **Validation**: Zod schema validation
- **Error Handling**: Custom ApiError class

### Module Structure

```
DriverHiring/
├── driverHiring.interface.ts    # TypeScript interfaces & DTOs
├── driverHiring.service.ts      # Business logic layer
├── driverHiring.controller.ts   # HTTP request handlers
└── driverHiring.route.ts        # Express routes + validation
```

### Design Patterns

- **Service Layer Pattern**: Business logic separated from HTTP layer
- **Repository Pattern**: Prisma abstracts database operations
- **DTO Pattern**: Interfaces define data transfer objects
- **Middleware Chain**: Auth → Validation → Controller → Service

---

## Database Models

### 1. DriverHiring (Main Model)

Primary model for hiring requests and assignments.

```prisma
model DriverHiring {
  id                  String
  userId              String          // User who created hiring
  hiredDriverId       String?         // Selected driver (null until accepted)

  // Duration
  startDateTime       DateTime        // Hiring start time
  endDateTime         DateTime        // Hiring end time
  durationDays        Int             // Full days (e.g., 4 days)
  durationHours       Int             // Additional hours (e.g., 6 hours)

  // Location
  pickupLat           Float
  pickupLng           Float
  pickupAddress       String?
  stops               DriverHiringStop[]  // Multiple destinations

  // Vehicle Details
  vehicleOwnership    VehicleOwnership    // USER_PROVIDES | DRIVER_PROVIDES
  userVehicle         HiringVehicleInfo?  // User's car details
  requestedVehicleType String?            // If driver provides: SUV, Sedan
  requestedCarBrand    String?            // If driver provides: Lexus, Toyota
  requestedCarModel    String?            // If driver provides: RX-350
  requestedTransmission String?           // Automatic, Manual

  // Pricing
  dailyRate           Float           // ₦30,000/day (base rate)
  totalEstimatedCost  Float           // dailyRate × duration
  offeredPrice        Float?          // User's custom offer
  finalPrice          Float?          // Final agreed price
  autoAcceptEnabled   Boolean         // Auto-accept first matching offer
  autoAcceptPrice     Float?          // Max price for auto-accept

  // Payment
  paymentMethod       PaymentMethod   // CASH | WALLET | CARD

  // Metadata
  specialRequests     String?         // "Luggage assistance needed"
  status              HiringStatus    // PENDING → ACCEPTED → IN_PROGRESS → COMPLETED

  // Timestamps
  acceptedAt          DateTime?
  startedAt           DateTime?
  completedAt         DateTime?
  cancelledAt         DateTime?
  cancelReason        String?
  createdAt           DateTime
  updatedAt           DateTime

  // Relations
  user                User
  hiredDriver         Driver?
  offers              DriverHiringOffer[]
  rating              HiringRating?
  notifications       Notifications[]
}
```

**Status Flow:**

```
PENDING → (offer accepted) → ACCEPTED → (driver starts) → IN_PROGRESS → (user completes) → COMPLETED
    ↓
CANCELLED (any time before completion)
```

### 2. HiringVehicleInfo

Details of user's vehicle when they provide their own car.

```prisma
model HiringVehicleInfo {
  id              String
  hiringId        String        // One-to-one with DriverHiring

  vehicleType     String        // SUV, Sedan, Hatchback
  carBrand        String        // Lexus, Toyota, Honda
  carModel        String        // RX-350, Camry, Accord
  transmission    String        // Automatic, Manual
  licensePlate    String?       // Optional
  carColor        String?       // Optional
  carImages       String[]      // Image URLs

  createdAt       DateTime
  updatedAt       DateTime

  hiring          DriverHiring
}
```

### 3. DriverHiringOffer

Competitive offers from drivers bidding on hiring requests.

```prisma
model DriverHiringOffer {
  id                      String
  hiringId                String
  driverId                String

  // Pricing
  dailyRate               Float       // ₦32,500/day
  totalPrice              Float       // dailyRate × hiring duration
  message                 String?     // Driver's note: "I have 5 years experience"

  // Vehicle (if driver provides)
  driverProvidesVehicle   Boolean
  vehicleDetails          Json?       // { vehicleType, carBrand, carModel, transmission }

  // Status
  status                  OfferStatus // PENDING | ACCEPTED | REJECTED

  createdAt               DateTime
  updatedAt               DateTime

  // Relations
  hiring                  DriverHiring
  driver                  Driver
}
```

### 4. DriverHiringStop

Multiple destinations/stops during the hiring period.

```prisma
model DriverHiringStop {
  id            String
  hiringId      String
  sequence      Int           // Order: 1, 2, 3...

  lat           Float
  lng           Float
  address       String

  arrivedAt     DateTime?     // When driver arrived
  completedAt   DateTime?     // When user confirmed completion
  status        StopStatus    // PENDING | ARRIVED | COMPLETED

  createdAt     DateTime
  updatedAt     DateTime

  hiring        DriverHiring
}
```

### 5. HiringRating

User ratings and feedback after service completion.

```prisma
model HiringRating {
  id        String
  hiringId  String        // One-to-one with DriverHiring
  userId    String
  driverId  String

  rating    Int           // 1-5 stars
  feedback  String?       // Text feedback
  tags      String[]      // ["Friendly Driver", "Smooth Ride", "Professional"]

  createdAt DateTime

  // Relations
  hiring    DriverHiring
  user      User
  driver    Driver
}
```

### Enums

```typescript
enum HiringStatus {
  PENDING       // Created, waiting for offers
  NEGOTIATING   // Offers received, user reviewing
  ACCEPTED      // Offer accepted, driver assigned
  IN_PROGRESS   // Service ongoing
  COMPLETED     // Service finished
  CANCELLED     // User cancelled
}

enum VehicleOwnership {
  USER_PROVIDES    // User provides their car
  DRIVER_PROVIDES  // Driver provides vehicle
}

enum OfferStatus {
  PENDING   // Waiting for user decision
  ACCEPTED  // User accepted this offer
  REJECTED  // User rejected or accepted another
}

enum StopStatus {
  PENDING    // Not yet visited
  ARRIVED    // Driver arrived at stop
  COMPLETED  // Confirmed departure from stop
}
```

---

## API Endpoints

### Base URL

```
/api/v1/driver-hiring
```

### Endpoint Summary

| Method | Endpoint                | Auth | Role   | Description              |
| ------ | ----------------------- | ---- | ------ | ------------------------ |
| POST   | `/create`               | ✅   | USER   | Create hiring request    |
| GET    | `/available`            | ✅   | DRIVER | Browse available hirings |
| POST   | `/make-offer`           | ✅   | DRIVER | Submit offer on hiring   |
| POST   | `/accept-offer`         | ✅   | USER   | Accept driver's offer    |
| GET    | `/:hiringId`            | ✅   | BOTH   | Get hiring details       |
| PATCH  | `/:hiringId/start`      | ✅   | DRIVER | Start service            |
| POST   | `/complete`             | ✅   | USER   | Complete hiring          |
| POST   | `/rate`                 | ✅   | USER   | Rate driver              |
| GET    | `/:hiringId/tracking`   | ✅   | BOTH   | Real-time tracking       |
| PATCH  | `/:hiringId/cancel`     | ✅   | USER   | Cancel hiring            |
| GET    | `/history`              | ✅   | USER   | User's past hirings      |
| GET    | `/active`               | ✅   | DRIVER | Driver's active hirings  |
| PATCH  | `/:hiringId/raise-fare` | ✅   | USER   | Increase offered price   |

---

## Request/Response Examples

### 1. Create Hiring Request

**POST** `/api/v1/driver-hiring/create`

**Request Body:**

```json
{
  "startDateTime": "2024-02-15T09:45:00.000Z",
  "endDateTime": "2024-02-19T09:45:00.000Z",
  "pickupLat": 6.5244,
  "pickupLng": 3.3792,
  "pickupAddress": "123 Cactus St, Lekki Phase 1, Lagos",
  "vehicleOwnership": "USER_PROVIDES",
  "userVehicle": {
    "vehicleType": "SUV",
    "carBrand": "Lexus",
    "carModel": "RX-350",
    "transmission": "Automatic",
    "licensePlate": "ABC-123-XY",
    "carColor": "Black",
    "carImages": [
      "https://cloudinary.com/car-front.jpg",
      "https://cloudinary.com/car-side.jpg"
    ]
  },
  "specialRequests": "Need help with luggage assistance",
  "offeredPrice": 130000,
  "autoAcceptEnabled": false,
  "paymentMethod": "CASH",
  "stops": [
    {
      "sequence": 1,
      "lat": 6.5355,
      "lng": 3.3087,
      "address": "Victoria Island, Lagos"
    },
    {
      "sequence": 2,
      "lat": 6.4541,
      "lng": 3.3947,
      "address": "Ikoyi, Lagos"
    }
  ]
}
```

**Response:**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Driver hiring request created successfully",
  "data": {
    "id": "65f1a2b3c4d5e6f7g8h9i0j1",
    "userId": "user123",
    "hiredDriverId": null,
    "startDateTime": "2024-02-15T09:45:00.000Z",
    "endDateTime": "2024-02-19T09:45:00.000Z",
    "durationDays": 4,
    "durationHours": 0,
    "pickupLat": 6.5244,
    "pickupLng": 3.3792,
    "pickupAddress": "123 Cactus St, Lekki Phase 1, Lagos",
    "vehicleOwnership": "USER_PROVIDES",
    "dailyRate": 30000,
    "totalEstimatedCost": 120000,
    "offeredPrice": 130000,
    "autoAcceptEnabled": false,
    "paymentMethod": "CASH",
    "specialRequests": "Need help with luggage assistance",
    "status": "PENDING",
    "createdAt": "2024-02-10T10:00:00.000Z",
    "userVehicle": {
      "id": "vehicle123",
      "vehicleType": "SUV",
      "carBrand": "Lexus",
      "carModel": "RX-350",
      "transmission": "Automatic",
      "licensePlate": "ABC-123-XY",
      "carColor": "Black",
      "carImages": ["https://cloudinary.com/car-front.jpg"]
    },
    "stops": [
      {
        "id": "stop1",
        "sequence": 1,
        "address": "Victoria Island, Lagos",
        "status": "PENDING"
      },
      {
        "id": "stop2",
        "sequence": 2,
        "address": "Ikoyi, Lagos",
        "status": "PENDING"
      }
    ]
  }
}
```

---

### 2. Get Available Hirings (Driver)

**GET** `/api/v1/driver-hiring/available?page=1&limit=10`

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Available hiring requests fetched successfully",
  "data": {
    "hirings": [
      {
        "id": "hiring123",
        "pickupAddress": "123 Cactus St, Lekki",
        "startDateTime": "2024-02-15T09:45:00.000Z",
        "endDateTime": "2024-02-19T09:45:00.000Z",
        "durationDays": 4,
        "vehicleOwnership": "USER_PROVIDES",
        "offeredPrice": 130000,
        "dailyRate": 30000,
        "status": "PENDING",
        "user": {
          "id": "user123",
          "name": "John Smith",
          "profileImage": "https://cloudinary.com/profile.jpg"
        },
        "userVehicle": {
          "vehicleType": "SUV",
          "carBrand": "Lexus",
          "carModel": "RX-350"
        },
        "stops": [
          { "sequence": 1, "address": "Victoria Island" },
          { "sequence": 2, "address": "Ikoyi" }
        ],
        "offers": []
      }
    ],
    "total": 15,
    "page": 1,
    "limit": 10
  }
}
```

---

### 3. Make Offer (Driver)

**POST** `/api/v1/driver-hiring/make-offer`

**Request Body:**

```json
{
  "hiringId": "hiring123",
  "dailyRate": 32500,
  "totalPrice": 130000,
  "message": "I have 5 years experience with luxury vehicles. I can provide excellent service.",
  "driverProvidesVehicle": false
}
```

**Response:**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Offer submitted successfully",
  "data": {
    "id": "offer123",
    "hiringId": "hiring123",
    "driverId": "driver456",
    "dailyRate": 32500,
    "totalPrice": 130000,
    "message": "I have 5 years experience...",
    "driverProvidesVehicle": false,
    "status": "PENDING",
    "createdAt": "2024-02-10T11:00:00.000Z"
  }
}
```

---

### 4. Accept Offer (User)

**POST** `/api/v1/driver-hiring/accept-offer`

**Request Body:**

```json
{
  "offerId": "offer123"
}
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Offer accepted successfully",
  "data": {
    "id": "hiring123",
    "hiredDriverId": "driver456",
    "status": "ACCEPTED",
    "finalPrice": 130000,
    "dailyRate": 32500,
    "acceptedAt": "2024-02-10T12:00:00.000Z"
  }
}
```

---

### 5. Start Hiring (Driver)

**PATCH** `/api/v1/driver-hiring/hiring123/start`

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Hiring service started successfully",
  "data": {
    "id": "hiring123",
    "status": "IN_PROGRESS",
    "startedAt": "2024-02-15T09:50:00.000Z"
  }
}
```

---

### 6. Complete Hiring (User)

**POST** `/api/v1/driver-hiring/complete`

**Request Body:**

```json
{
  "hiringId": "hiring123"
}
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Hiring completed successfully",
  "data": {
    "id": "hiring123",
    "status": "COMPLETED",
    "completedAt": "2024-02-19T10:00:00.000Z"
  }
}
```

---

### 7. Rate Hiring (User)

**POST** `/api/v1/driver-hiring/rate`

**Request Body:**

```json
{
  "hiringId": "hiring123",
  "rating": 5,
  "feedback": "Excellent driver! Very professional and punctual throughout the 4-day period.",
  "tags": ["Friendly Driver", "Smooth Ride", "Professional", "Punctual"]
}
```

**Response:**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Hiring rated successfully",
  "data": {
    "id": "rating123",
    "hiringId": "hiring123",
    "userId": "user123",
    "driverId": "driver456",
    "rating": 5,
    "feedback": "Excellent driver!...",
    "tags": ["Friendly Driver", "Smooth Ride", "Professional", "Punctual"],
    "createdAt": "2024-02-19T10:05:00.000Z"
  }
}
```

---

### 8. Get Hiring Tracking

**GET** `/api/v1/driver-hiring/hiring123/tracking`

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Hiring tracking fetched successfully",
  "data": {
    "id": "hiring123",
    "status": "IN_PROGRESS",
    "currentLocation": {
      "lat": 6.5244,
      "lng": 3.3792
    },
    "driver": {
      "name": "James Wilson",
      "phone": "+2348012345678",
      "rating": 5
    },
    "stops": [
      {
        "sequence": 1,
        "address": "Victoria Island",
        "status": "COMPLETED",
        "arrivedAt": "2024-02-15T11:30:00.000Z",
        "completedAt": "2024-02-15T14:00:00.000Z"
      },
      {
        "sequence": 2,
        "address": "Ikoyi",
        "status": "PENDING"
      }
    ],
    "startDateTime": "2024-02-15T09:45:00.000Z",
    "endDateTime": "2024-02-19T09:45:00.000Z",
    "daysRemaining": 3,
    "hoursRemaining": 5
  }
}
```

---

### 9. Cancel Hiring

**PATCH** `/api/v1/driver-hiring/hiring123/cancel`

**Request Body:**

```json
{
  "reason": "Plans changed, need to postpone"
}
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Hiring cancelled successfully",
  "data": {
    "id": "hiring123",
    "status": "CANCELLED",
    "cancelledAt": "2024-02-14T16:00:00.000Z",
    "cancelReason": "Plans changed, need to postpone"
  }
}
```

---

### 10. Raise Fare

**PATCH** `/api/v1/driver-hiring/hiring123/raise-fare`

**Request Body:**

```json
{
  "newDailyRate": 35000
}
```

**Response:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Fare raised successfully",
  "data": {
    "id": "hiring123",
    "dailyRate": 35000,
    "totalEstimatedCost": 140000,
    "offeredPrice": 140000
  }
}
```

---

## Business Logic

### Pricing Calculation

**Formula:**

```typescript
totalCost = (durationDays × dailyRate) + (durationHours × (dailyRate / 24))
```

**Example:**

- Duration: 4 days + 6 hours
- Daily Rate: ₦30,000/day
- Calculation: (4 × 30,000) + (6 × (30,000 / 24)) = 120,000 + 7,500 = **₦127,500**

### Auto-Accept Logic

When a user enables auto-accept with a maximum price:

1. Driver submits offer
2. System checks: `offer.totalPrice <= hiring.autoAcceptPrice`
3. If true: Automatically accept offer and notify both parties
4. If false: Send offer notification to user for manual review

### Duration Validation

```typescript
// Ensure hiring is in the future
if (startDateTime <= now) {
  throw new Error("Start date must be in the future")
}

// Ensure end is after start
if (endDateTime <= startDateTime) {
  throw new Error("End date must be after start date")
}

// Minimum duration (1 hour)
const diffMs = endDateTime - startDateTime
if (diffMs < 3600000) {
  // 1 hour in milliseconds
  throw new Error("Minimum hiring duration is 1 hour")
}
```

### Offer Validation

```typescript
// Driver cannot bid too low (minimum 70% of base rate)
if (offer.dailyRate < hiring.dailyRate * 0.7) {
  throw new Error("Offered rate is too low")
}

// Driver cannot make multiple offers
const existingOffer = await findOffer(hiringId, driverId)
if (existingOffer) {
  throw new Error("You have already made an offer")
}
```

### Rating System

**Feedback Tags:**

```typescript
const feedbackTags = [
  "Friendly Driver",
  "Smooth Ride",
  "Professional",
  "Punctual",
  "Clean Vehicle",
  "Safe Driving",
  "Helpful",
  "Polite",
  "Excellent Navigation",
  "Good Communication",
]
```

**Rating Constraints:**

- Must be 1-5 stars
- Can only rate completed hirings
- Can only rate once per hiring
- Feedback text is optional
- Tags are optional (select multiple)

---

## Integration Guide

### Frontend Integration

**1. Create Hiring Flow:**

```typescript
// Step 1: Select route and duration
const routeData = {
  pickupAddress: "123 Cactus St",
  pickupLat: 6.5244,
  pickupLng: 3.3792,
  stops: [
    { sequence: 1, address: "Victoria Island", lat: 6.5355, lng: 3.3087 },
    { sequence: 2, address: "Ikoyi", lat: 6.4541, lng: 3.3947 },
  ],
  startDateTime: "2024-02-15T09:45:00Z",
  endDateTime: "2024-02-19T09:45:00Z",
}

// Step 2: Choose vehicle ownership
const vehicleChoice = "USER_PROVIDES" // or "DRIVER_PROVIDES"

// Step 3: If user provides, upload car details
const userVehicle = {
  vehicleType: "SUV",
  carBrand: "Lexus",
  carModel: "RX-350",
  transmission: "Automatic",
  carImages: ["url1", "url2"],
}

// Step 4: Set pricing preferences
const pricingData = {
  offeredPrice: 130000,
  autoAcceptEnabled: false,
  autoAcceptPrice: null,
}

// Step 5: Submit request
const response = await fetch("/api/v1/driver-hiring/create", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    ...routeData,
    vehicleOwnership: vehicleChoice,
    userVehicle,
    ...pricingData,
    specialRequests: "Need luggage assistance",
    paymentMethod: "CASH",
  }),
})
```

**2. Driver Dashboard:**

```typescript
// Fetch available hirings
const getAvailableHirings = async (page = 1) => {
  const response = await fetch(
    `/api/v1/driver-hiring/available?page=${page}&limit=10`,
    {
      headers: { Authorization: `Bearer ${driverToken}` },
    },
  )
  return response.json()
}

// Make offer on a hiring
const makeOffer = async (hiringId, dailyRate) => {
  const totalPrice = calculateTotalPrice(hiring, dailyRate)

  const response = await fetch("/api/v1/driver-hiring/make-offer", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${driverToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      hiringId,
      dailyRate,
      totalPrice,
      message: "I'm experienced with luxury vehicles",
      driverProvidesVehicle: false,
    }),
  })
  return response.json()
}
```

**3. Real-time Tracking:**

```typescript
// Poll for tracking updates every 30 seconds
const trackHiring = async (hiringId) => {
  setInterval(async () => {
    const response = await fetch(`/api/v1/driver-hiring/${hiringId}/tracking`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const tracking = await response.json()

    // Update UI with current location, remaining time, etc.
    updateMap(tracking.data.currentLocation)
    updateTimeRemaining(
      tracking.data.daysRemaining,
      tracking.data.hoursRemaining,
    )
  }, 30000)
}
```

### Mobile App Integration

**React Native Example:**

```typescript
import axios from "axios"

const api = axios.create({
  baseURL: "https://api.example.com/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
})

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Create hiring
export const createHiring = async (hiringData) => {
  const response = await api.post("/driver-hiring/create", hiringData)
  return response.data
}

// Get hiring details
export const getHiringDetails = async (hiringId) => {
  const response = await api.get(`/driver-hiring/${hiringId}`)
  return response.data
}

// Accept offer
export const acceptOffer = async (offerId) => {
  const response = await api.post("/driver-hiring/accept-offer", { offerId })
  return response.data
}
```

---

## Testing Guide

### Test Scenarios

**1. Complete Hiring Flow (Happy Path)**

```bash
# 1. Create hiring request
curl -X POST http://localhost:5000/api/v1/driver-hiring/create \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "startDateTime": "2024-02-15T09:00:00Z",
    "endDateTime": "2024-02-19T09:00:00Z",
    "pickupLat": 6.5244,
    "pickupLng": 3.3792,
    "pickupAddress": "Lekki Phase 1",
    "vehicleOwnership": "USER_PROVIDES",
    "userVehicle": {
      "vehicleType": "SUV",
      "carBrand": "Lexus",
      "carModel": "RX-350",
      "transmission": "Automatic"
    },
    "offeredPrice": 120000,
    "paymentMethod": "CASH"
  }'

# 2. Driver makes offer
curl -X POST http://localhost:5000/api/v1/driver-hiring/make-offer \
  -H "Authorization: Bearer DRIVER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "hiringId": "HIRING_ID",
    "dailyRate": 30000,
    "totalPrice": 120000
  }'

# 3. User accepts offer
curl -X POST http://localhost:5000/api/v1/driver-hiring/accept-offer \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"offerId": "OFFER_ID"}'

# 4. Driver starts service
curl -X PATCH http://localhost:5000/api/v1/driver-hiring/HIRING_ID/start \
  -H "Authorization: Bearer DRIVER_TOKEN"

# 5. User completes hiring
curl -X POST http://localhost:5000/api/v1/driver-hiring/complete \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"hiringId": "HIRING_ID"}'

# 6. User rates driver
curl -X POST http://localhost:5000/api/v1/driver-hiring/rate \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "hiringId": "HIRING_ID",
    "rating": 5,
    "feedback": "Excellent driver!",
    "tags": ["Friendly Driver", "Professional"]
  }'
```

**2. Test Auto-Accept Feature**

```bash
# Create hiring with auto-accept enabled
curl -X POST http://localhost:5000/api/v1/driver-hiring/create \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "startDateTime": "2024-02-15T09:00:00Z",
    "endDateTime": "2024-02-19T09:00:00Z",
    "pickupLat": 6.5244,
    "pickupLng": 3.3792,
    "pickupAddress": "Lekki",
    "vehicleOwnership": "USER_PROVIDES",
    "userVehicle": {...},
    "autoAcceptEnabled": true,
    "autoAcceptPrice": 120000
  }'

# Driver makes offer below auto-accept price
# System should automatically accept
curl -X POST http://localhost:5000/api/v1/driver-hiring/make-offer \
  -H "Authorization: Bearer DRIVER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "hiringId": "HIRING_ID",
    "dailyRate": 29000,
    "totalPrice": 116000
  }'
```

---

## Error Handling

### Common Error Codes

| Code | Message          | Description                            |
| ---- | ---------------- | -------------------------------------- |
| 400  | Invalid duration | Start date must be in future           |
| 400  | Offer too low    | Daily rate below 70% of base           |
| 401  | Unauthorized     | Missing or invalid auth token          |
| 403  | Forbidden        | User doesn't own this resource         |
| 404  | Not found        | Hiring/Offer ID doesn't exist          |
| 400  | Already rated    | Can't rate the same hiring twice       |
| 400  | Invalid status   | Can't perform action in current status |

### Error Response Format

```json
{
  "success": false,
  "message": "Failed to create hiring: Start date must be in the future",
  "errorMessages": [
    {
      "path": "startDateTime",
      "message": "Must be a future date"
    }
  ]
}
```

---

## Best Practices

### For Users

1. ✅ Provide accurate vehicle details when using USER_PROVIDES
2. ✅ Set realistic auto-accept prices for faster matching
3. ✅ Add detailed special requests (luggage, child seats, etc.)
4. ✅ Review driver profiles before accepting offers
5. ✅ Complete and rate hirings promptly

### For Drivers

1. ✅ Make competitive offers based on duration and vehicle
2. ✅ Add personalized messages to stand out
3. ✅ Arrive on time at pickup location
4. ✅ Maintain professionalism throughout service
5. ✅ Keep vehicle clean if providing own car

### For Developers

1. ✅ Always validate date ranges on frontend before submission
2. ✅ Implement real-time polling for tracking (30s interval)
3. ✅ Cache user/driver profiles to reduce API calls
4. ✅ Handle network errors gracefully
5. ✅ Implement retry logic for failed requests

---

## Appendix

### Calculation Helpers

```typescript
// Calculate duration from dates
export const calculateDuration = (start: Date, end: Date) => {
  const diffMs = end.getTime() - start.getTime()
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))
  return { days, hours }
}

// Calculate total price
export const calculateTotalPrice = (
  days: number,
  hours: number,
  dailyRate: number,
) => {
  return days * dailyRate + hours * (dailyRate / 24)
}

// Format remaining time
export const formatRemainingTime = (days: number, hours: number) => {
  if (days > 0)
    return `${days} day${days > 1 ? "s" : ""} ${hours} hour${hours > 1 ? "s" : ""}`
  return `${hours} hour${hours > 1 ? "s" : ""}`
}
```

---

## Support

For issues or questions:

- 📧 Email: support@example.com
- 📚 API Documentation: https://docs.example.com
- 🐛 Bug Reports: https://github.com/example/issues

---

**Last Updated:** February 2024  
**Version:** 1.0.0  
**Author:** Uber Practice Team
