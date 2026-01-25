# 🚚 Freight Service Module

Complete documentation for the Freight Delivery Service - a platform for cargo transportation and logistics.

## 📑 Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Database Models](#database-models)
- [API Endpoints](#api-endpoints)
- [Flow Diagram](#flow-diagram)
- [Key Features](#key-features)
- [Business Logic](#business-logic)
- [Error Handling](#error-handling)

---

## 🎯 Overview

The Freight Service module handles cargo transportation requests, enabling users to request freight delivery services from drivers with appropriate vehicles (small trucks, vans, box trucks). The system supports offers, negotiations, real-time tracking, and delivery confirmations.

### Key Capabilities

- **Multi-vehicle support**: Small trucks, vans, box trucks
- **Dynamic pricing**: Vehicle-size multipliers applied
- **Offer system**: Drivers bid on freight requests
- **PIN-based confirmation**: Secure delivery verification
- **Real-time tracking**: Monitor freight in transit
- **Rating system**: User feedback with tags
- **Schedule support**: Optional scheduled pickups
- **Cargo documentation**: Photo uploads for cargo

---

## 🏗️ Architecture

### Module Structure

```
FreightService/
├── freight.interface.ts    # TypeScript interfaces
├── freight.service.ts      # Business logic
├── freight.controller.ts   # Request handlers
├── freight.route.ts        # Route definitions
└── README.md               # This file
```

### Data Flow

```
User Request → Controller → Service → Database
                    ↓
              Notifications → Driver
                    ↓
            Driver Offers → User
                    ↓
         User Accepts → Freight Assigned
                    ↓
          Driver Completes → PIN Confirmation
                    ↓
         User Rates → Completed
```

---

## 📊 Database Models

### FreightDelivery

Main freight request entity.

```prisma
model FreightDelivery {
  id                 String             @id
  userId             String
  driverId           String?

  vehicleSize        FreightVehicleSize
  paymentMethod      PaymentMethod
  status             FreightStatus

  pickupLat          Float
  pickupLng          Float
  pickupAddress      String?

  destinationLat     Float
  destinationLng     Float
  destinationAddress String?

  basePriceGenerated Float
  offeredPrice       Float?
  finalPrice         Float?
  autoAcceptEnabled  Boolean
  autoAcceptPrice    Float?

  cargoDescription   String?
  cargoPhotos        String[]
  loadersRequired    Int?
  specialInstructions String?
  deliveryPin        String?

  scheduledAt        DateTime?
  acceptedAt         DateTime?
  startedAt          DateTime?
  completedAt        DateTime?
  cancelledAt        DateTime?
  cancelReason       String?

  user               User
  driver             Driver?
  offers             FreightOffer[]
  stops              FreightStop[]
  rating             FreightRating?
  notifications      Notifications[]
}
```

### FreightOffer

Driver offers on freight requests.

```prisma
model FreightOffer {
  id                 String
  freightId          String
  driverId           String

  offeredPrice       Float
  estimatedTimeMin   Int?
  message            String?
  status             OfferStatus

  freight            FreightDelivery
  driver             Driver
}
```

### FreightStop

Multi-stop support for freight deliveries.

```prisma
model FreightStop {
  id                 String
  freightId          String

  sequence           Int
  lat                Float
  lng                Float
  address            String?

  arrivedAt          DateTime?
  completedAt        DateTime?
  status             StopStatus

  freight            FreightDelivery
}
```

### FreightRating

User ratings for completed freight deliveries.

```prisma
model FreightRating {
  id                 String
  freightId          String @unique
  userId             String
  driverId           String

  rating             Int        // 1-5
  feedback           String?
  tags               String[]

  freight            FreightDelivery
  user               User
  driver             Driver
}
```

---

## 🔌 API Endpoints

### User Endpoints

#### 1. Create Freight Request

```http
POST /api/v1/freight/create-request
Authorization: Bearer <token>
Content-Type: application/json

{
  "vehicleSize": "VAN",
  "paymentMethod": "CASH",
  "pickupLat": 9.082,
  "pickupLng": 8.6753,
  "pickupAddress": "123 Industrial Area",
  "destinationLat": 9.1234,
  "destinationLng": 8.7654,
  "destinationAddress": "456 Warehouse District",
  "cargoDescription": "Furniture and appliances",
  "cargoPhotos": ["url1", "url2"],
  "loadersRequired": 2,
  "specialInstructions": "Fragile items, handle with care",
  "offeredPrice": 15000,
  "scheduledAt": "2025-01-26T09:00:00Z"
}
```

**Response:**

```json
{
  "statusCode": 201,
  "success": true,
  "message": "Freight request created successfully",
  "data": {
    "id": "freight_id",
    "userId": "user_id",
    "vehicleSize": "VAN",
    "status": "PENDING",
    "basePriceGenerated": 15000,
    "deliveryPin": "5555",
    "createdAt": "2025-01-25T10:00:00Z"
  }
}
```

#### 2. Accept Driver Offer

```http
POST /api/v1/freight/accept-offer
Authorization: Bearer <token>

{
  "offerId": "offer_id"
}
```

#### 3. Get Freight Details

```http
GET /api/v1/freight/:freightId
Authorization: Bearer <token>
```

#### 4. Rate Freight

```http
POST /api/v1/freight/:freightId/rate
Authorization: Bearer <token>

{
  "rating": 5,
  "feedback": "Excellent service, careful handling",
  "tags": ["Professional", "On Time", "Careful"]
}
```

#### 5. Cancel Freight

```http
PATCH /api/v1/freight/:freightId/cancel
Authorization: Bearer <token>

{
  "reason": "Plans changed"
}
```

#### 6. Get Freight History

```http
GET /api/v1/freight/history/user
Authorization: Bearer <token>
```

#### 7. Track Freight

```http
GET /api/v1/freight/:freightId/tracking
Authorization: Bearer <token>
```

---

### Driver Endpoints

#### 1. Get Available Freight

```http
GET /api/v1/freight/available?page=1&limit=10
Authorization: Bearer <token>
```

#### 2. Make Offer

```http
POST /api/v1/freight/make-offer
Authorization: Bearer <token>

{
  "freightId": "freight_id",
  "offeredPrice": 14500,
  "estimatedTimeMin": 120,
  "message": "Experienced with furniture moving"
}
```

#### 3. Start Freight

```http
POST /api/v1/freight/:freightId/start
Authorization: Bearer <token>
```

#### 4. Confirm Delivery (PIN)

```http
POST /api/v1/freight/:freightId/confirm
Authorization: Bearer <token>

{
  "pin": "5555"
}
```

#### 5. Get Active Freight

```http
GET /api/v1/freight/active/driver
Authorization: Bearer <token>
```

---

## 📈 Flow Diagram

### Complete Freight Flow

```
┌─────────┐
│  USER   │
└────┬────┘
     │
     ├─── 1. Create Freight Request
     │         ↓
     │    Generate PIN
     │    Calculate Base Price
     │    Apply Vehicle Multiplier
     │         ↓
     │    [PENDING]
     │         ↓
     │    Notify Available Drivers
     │
┌────┴────────┐
│  DRIVERS    │
└────┬────────┘
     │
     ├─── 2. View Available Freight
     │         ↓
     ├─── 3. Make Offers (multiple drivers)
     │         ↓
     │    Notify User
     │
┌────┴────┐
│  USER   │
└────┬────┘
     │
     ├─── 4. Review Offers
     │         ↓
     ├─── 5. Accept Offer
     │         ↓
     │    [ACCEPTED]
     │    Assign Driver
     │    Set Final Price
     │    Reject Other Offers
     │         ↓
     │    Notify Accepted Driver
     │
┌────┴────────┐
│  DRIVER     │
└────┬────────┘
     │
     ├─── 6. Start Freight
     │         ↓
     │    [IN_PROGRESS]
     │         ↓
     ├─── 7. Real-time Tracking
     │         ↓
     ├─── 8. Arrive at Destination
     │         ↓
     ├─── 9. Request PIN from User
     │         ↓
     ├─── 10. Enter PIN
     │         ↓
     │    Validate PIN
     │         ↓
     │    [COMPLETED]
     │    Credit Driver Wallet (TODO)
     │    Allocate Admin Share (TODO)
     │         ↓
     │    Notify User
     │
┌────┴────┐
│  USER   │
└────┬────┘
     │
     └─── 11. Rate Freight
              ↓
         Add Tags
              ↓
         Notify Driver
```

---

## ✨ Key Features

### 1. Vehicle Size Support

- **SMALL_TRUCK**: 2x price multiplier
- **VAN**: 2.5x price multiplier
- **BOX_TRUCK**: 3x price multiplier

### 2. Offer System

- Multiple drivers can make offers
- User reviews and accepts best offer
- Auto-reject other offers on acceptance

### 3. PIN-Based Confirmation

- 4-digit PIN generated on creation
- Shared with user
- Driver enters to confirm delivery

### 4. Cargo Documentation

- Upload multiple cargo photos
- Specify cargo description
- Indicate loaders required
- Add special instructions

### 5. Scheduled Pickups

- Optional `scheduledAt` field
- Support for future freight requests

### 6. Multi-Stop Support

- Add multiple stops along route
- Track arrival at each stop
- Sequential stop completion

---

## 💼 Business Logic

### Pricing Calculation

```typescript
basePrice = calculateDistancePrice(pickup, destination)
adjustedPrice = basePrice * vehicleSizeMultiplier

vehicleSizeMultiplier: SMALL_TRUCK: 2.0
VAN: 2.5
BOX_TRUCK: 3.0
```

### Offer Validation

- Offered price must be ≥ 80% of base price
- Only one offer per driver per freight
- Cannot offer on non-PENDING freight

### Status Transitions

```
PENDING → (accept offer) → ACCEPTED
ACCEPTED → (start) → IN_PROGRESS
IN_PROGRESS → (confirm PIN) → COMPLETED
PENDING/ACCEPTED → (cancel) → CANCELLED
```

### PIN Generation

```typescript
PIN = random 4-digit number (1000-9999)
```

---

## ⚠️ Error Handling

### Common Errors

| Status | Error                          | Cause                               |
| ------ | ------------------------------ | ----------------------------------- |
| 400    | Offered price is too low       | Price < 80% of base                 |
| 400    | Already made an offer          | Duplicate offer from same driver    |
| 400    | Freight is no longer available | Status not PENDING                  |
| 400    | Invalid delivery PIN           | PIN mismatch                        |
| 400    | Cannot cancel in status        | Freight in IN_PROGRESS or COMPLETED |
| 403    | Unauthorized                   | User/driver mismatch                |
| 404    | Freight request not found      | Invalid freight ID                  |
| 404    | Offer not found                | Invalid offer ID                    |

---

## 🔐 Authorization

### User Actions

- Create freight request
- Accept offers
- Cancel freight
- Rate freight
- View own freight history

### Driver Actions

- View available freight
- Make offers
- Start freight
- Confirm delivery
- View active freight

---

## 🚀 Future Enhancements

### Wallet Integration

When wallet service is implemented:

```typescript
// On freight completion
- Credit driver wallet: finalPrice * 0.85 (85%)
- Credit admin wallet: finalPrice * 0.15 (15%)
```

### Advanced Features

1. **Real-time driver location tracking**
2. **In-app chat between user and driver**
3. **Cargo insurance options**
4. **Recurring freight bookings**
5. **Driver rating history**
6. **Photo proof of delivery**
7. **Electronic signature on delivery**
8. **Multi-vehicle freight (convoy)**

---

## 📝 Notes

- PIN is stored in database for validation
- All prices in Nigerian Naira (₦)
- Timestamps in UTC
- Photos stored as URLs (requires upload service)
- Notifications sent for key events
- Vehicle size is required (not optional)

---

## 🧪 Testing

### Test Scenarios

1. Create freight with different vehicle sizes
2. Multiple drivers making offers
3. Accept offer and complete delivery
4. Cancel freight at different stages
5. Invalid PIN confirmation
6. Rating with tags
7. Scheduled freight requests

---

## 📚 Related Documentation

- [Courier Service](../CourierService/README.md)
- [Driver Hiring Service](../DriverHiring/README.md)
- [Driver Registration](../DriverRegistration/README.md)
- [Notification Service](../Notification/README.md)

---

**Module Status**: ✅ Complete  
**Last Updated**: January 25, 2025  
**Author**: GitHub Copilot
