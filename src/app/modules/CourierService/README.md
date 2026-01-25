# Courier Service Module Documentation

## Overview

The Courier Service module enables users to request package deliveries and couriers to accept and fulfill delivery requests. It provides a complete delivery workflow with real-time tracking, pricing negotiation, and rating systems.

## Features

- **User-Side**: Create delivery requests, view offers, accept courier offers, track deliveries, rate couriers
- **Courier-Side**: View available deliveries, make price offers, accept assignments, confirm deliveries
- **Auto-Accept**: Users can set auto-accept pricing for faster matching
- **PIN Verification**: 4-digit PIN for secure delivery confirmation
- **Real-Time Tracking**: Track courier location and delivery progress
- **Rating System**: 1-5 star rating with optional feedback
- **Multiple Delivery Types**: Standard, Fragile, Perishable, Urgent
- **Vehicle Types**: Motorcycle, Car, Van with different pricing multipliers

## Database Models

### CourierDelivery (Main Delivery Record)

- **id**: Unique identifier
- **userId**: User requesting delivery
- **courierId**: Assigned courier (null until offer accepted)
- **deliveryType**: Type of delivery (STANDARD, FRAGILE, PERISHABLE, URGENT)
- **vehicleType**: Vehicle type (MOTORCYCLE, CAR, VAN)
- **status**: Current status (PENDING, ACCEPTED, IN_PROGRESS, COMPLETED, CANCELLED)
- **paymentMethod**: Payment type (CASH, CARD, BANK_TRANSFER)
- **Location Fields**:
  - pickupLat, pickupLng, pickupAddress
  - destinationLat, destinationLng, destinationAddress
- **Pricing Fields**:
  - basePriceGenerated: System-calculated base price
  - offeredPrice: User's offered price
  - finalPrice: Final accepted price
- **Metadata**:
  - packageDescription, estimatedWeight, specialInstructions
  - senderName, senderPhone, senderEmail
  - receiverName, receiverPhone, receiverEmail
  - deliveryPin: 4-digit PIN for confirmation
- **Timestamps**:
  - startedAt, completedAt, cancelledAt, createdAt, updatedAt

### CourierOffer (Courier's Bid)

- **id**: Unique identifier
- **deliveryId**: Reference to delivery
- **courierId**: Courier making offer
- **offeredPrice**: Proposed price
- **estimatedTimeMin**: Estimated delivery time in minutes
- **message**: Optional message from courier
- **status**: Offer status (PENDING, ACCEPTED, REJECTED)
- **timestamps**: createdAt, updatedAt

### DeliveryStop (Intermediate Stops)

- **id**: Unique identifier
- **deliveryId**: Reference to delivery
- **sequence**: Order of stops (1, 2, 3...)
- **lat, lng**: Stop coordinates
- **address**: Stop address
- **arrivedAt**: When courier arrived
- **completedAt**: When stop was completed
- **status**: Stop status (PENDING, ARRIVED, SKIPPED)

### DeliveryRating (User Feedback)

- **id**: Unique identifier
- **deliveryId**: Reference to delivery
- **userId**: User providing rating
- **courierId**: Courier being rated
- **rating**: Rating (1-5 stars)
- **feedback**: Optional text feedback
- **timestamps**: createdAt, updatedAt

## API Endpoints

### 1. Create Delivery Request

**POST** `/api/v1/courier/create-request`

```
Headers:
  Authorization: Bearer {token}
  Content-Type: application/json

Body:
{
  "deliveryType": "STANDARD|FRAGILE|PERISHABLE|URGENT",
  "vehicleType": "MOTORCYCLE|CAR|VAN",
  "paymentMethod": "CASH|CARD|BANK_TRANSFER",

  "pickupLat": 6.5244,
  "pickupLng": 3.3792,
  "pickupAddress": "123 Pickup Street, Lagos",

  "destinationLat": 6.5522,
  "destinationLng": 3.3719,
  "destinationAddress": "456 Delivery Avenue, Lagos",

  "offeredPrice": 3500,
  "autoAcceptEnabled": false,
  "autoAcceptPrice": 3200,

  "packageDescription": "Fragile electronics",
  "estimatedWeight": "Light",
  "specialInstructions": "Handle with care",

  "senderName": "John Doe",
  "senderPhone": "+2348123456789",
  "senderEmail": "john@example.com",

  "receiverName": "Jane Smith",
  "receiverPhone": "+2348123456790",
  "receiverEmail": "jane@example.com"
}

Response (201):
{
  "statusCode": 201,
  "success": true,
  "message": "Delivery request created successfully",
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "userId": "507f1f77bcf86cd799439012",
    "courierId": null,
    "deliveryType": "STANDARD",
    "vehicleType": "MOTORCYCLE",
    "status": "PENDING",
    "basePriceGenerated": 3200,
    "offeredPrice": 3500,
    "finalPrice": null,
    "deliveryPin": "1234",
    "createdAt": "2024-01-15T10:00:00Z",
    "updatedAt": "2024-01-15T10:00:00Z"
  }
}
```

### 2. Get Available Deliveries for Courier

**GET** `/api/v1/courier/available-deliveries?page=1&limit=10`

```
Headers:
  Authorization: Bearer {courier_token}

Response (200):
{
  "statusCode": 200,
  "success": true,
  "message": "Available deliveries fetched successfully",
  "data": {
    "deliveries": [
      {
        "id": "507f1f77bcf86cd799439011",
        "userId": "507f1f77bcf86cd799439012",
        "deliveryType": "STANDARD",
        "vehicleType": "MOTORCYCLE",
        "status": "PENDING",
        "pickupAddress": "123 Pickup Street, Lagos",
        "destinationAddress": "456 Delivery Avenue, Lagos",
        "basePriceGenerated": 3200,
        "offeredPrice": 3500,
        "offers": [] // Any offers this courier made
      }
    ],
    "total": 25,
    "page": 1,
    "limit": 10
  }
}
```

### 3. Make Offer on Delivery

**POST** `/api/v1/courier/make-offer`

```
Headers:
  Authorization: Bearer {courier_token}
  Content-Type: application/json

Body:
{
  "deliveryId": "507f1f77bcf86cd799439011",
  "offeredPrice": 3000,
  "estimatedTimeMin": 25,
  "message": "I can deliver within 25 minutes"
}

Response (201):
{
  "statusCode": 201,
  "success": true,
  "message": "Offer made successfully",
  "data": {
    "id": "507f1f77bcf86cd799439013",
    "deliveryId": "507f1f77bcf86cd799439011",
    "courierId": "507f1f77bcf86cd799439014",
    "offeredPrice": 3000,
    "estimatedTimeMin": 25,
    "status": "PENDING",
    "createdAt": "2024-01-15T10:05:00Z"
  }
}
```

### 4. Accept Courier Offer

**POST** `/api/v1/courier/accept-offer`

```
Headers:
  Authorization: Bearer {user_token}
  Content-Type: application/json

Body:
{
  "offerId": "507f1f77bcf86cd799439013"
}

Response (200):
{
  "statusCode": 200,
  "success": true,
  "message": "Offer accepted successfully",
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "status": "ACCEPTED",
    "courierId": "507f1f77bcf86cd799439014",
    "finalPrice": 3000,
    "updatedAt": "2024-01-15T10:10:00Z"
  }
}
```

### 5. Get Delivery Details

**GET** `/api/v1/courier/{deliveryId}`

```
Headers:
  Authorization: Bearer {token}

Response (200):
{
  "statusCode": 200,
  "success": true,
  "message": "Delivery details fetched successfully",
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "status": "ACCEPTED",
    "deliveryType": "STANDARD",
    "vehicleType": "MOTORCYCLE",
    "finalPrice": 3000,
    "user": {
      "id": "507f1f77bcf86cd799439012",
      "name": "John Doe",
      "profileImage": "https://..."
    },
    "courier": {
      "id": "507f1f77bcf86cd799439014",
      "name": "Ahmed Driver",
      "phoneNumber": "+2348123456789"
    },
    "pickupAddress": "123 Pickup Street, Lagos",
    "destinationAddress": "456 Delivery Avenue, Lagos",
    "senderName": "John Doe",
    "receiverName": "Jane Smith",
    "stops": [],
    "rating": null,
    "offers": [
      {
        "id": "507f1f77bcf86cd799439013",
        "offeredPrice": 3000,
        "estimatedTimeMin": 25,
        "status": "ACCEPTED"
      }
    ]
  }
}
```

### 6. Start Delivery (Courier)

**POST** `/api/v1/courier/{deliveryId}/start`

```
Headers:
  Authorization: Bearer {courier_token}

Response (200):
{
  "statusCode": 200,
  "success": true,
  "message": "Delivery started successfully",
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "status": "IN_PROGRESS",
    "startedAt": "2024-01-15T10:15:00Z"
  }
}
```

### 7. Confirm Delivery with PIN

**POST** `/api/v1/courier/{deliveryId}/confirm`

```
Headers:
  Authorization: Bearer {courier_token}
  Content-Type: application/json

Body:
{
  "pin": "1234"
}

Response (200):
{
  "statusCode": 200,
  "success": true,
  "message": "Delivery confirmed successfully",
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "status": "COMPLETED",
    "completedAt": "2024-01-15T10:40:00Z"
  }
}
```

### 8. Rate Delivery

**POST** `/api/v1/courier/{deliveryId}/rate`

```
Headers:
  Authorization: Bearer {user_token}
  Content-Type: application/json

Body:
{
  "rating": 5,
  "feedback": "Excellent service, very professional"
}

Response (201):
{
  "statusCode": 201,
  "success": true,
  "message": "Delivery rated successfully",
  "data": {
    "id": "507f1f77bcf86cd799439015",
    "deliveryId": "507f1f77bcf86cd799439011",
    "rating": 5,
    "feedback": "Excellent service, very professional",
    "createdAt": "2024-01-15T10:45:00Z"
  }
}
```

### 9. Get Delivery Tracking

**GET** `/api/v1/courier/{deliveryId}/tracking`

```
Headers:
  Authorization: Bearer {token}

Response (200):
{
  "statusCode": 200,
  "success": true,
  "message": "Delivery tracking fetched successfully",
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "status": "IN_PROGRESS",
    "currentLocation": {
      "lat": 6.5300,
      "lng": 3.3750
    },
    "estimatedArrival": "2024-01-15T10:35:00Z",
    "courier": {
      "name": "Ahmed Driver",
      "phone": "+2348123456789",
      "rating": 4.8
    },
    "stops": [
      {
        "sequence": 1,
        "address": "123 Pickup Street, Lagos",
        "status": "ARRIVED",
        "arrivedAt": "2024-01-15T10:20:00Z"
      }
    ]
  }
}
```

### 10. Cancel Delivery

**PATCH** `/api/v1/courier/{deliveryId}/cancel`

```
Headers:
  Authorization: Bearer {user_token}
  Content-Type: application/json

Body:
{
  "reason": "Found alternative delivery service"
}

Response (200):
{
  "statusCode": 200,
  "success": true,
  "message": "Delivery cancelled successfully",
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "status": "CANCELLED",
    "cancelledAt": "2024-01-15T10:50:00Z",
    "cancelReason": "Found alternative delivery service"
  }
}
```

### 11. Get User Delivery History

**GET** `/api/v1/courier/history/user?page=1&limit=10`

```
Headers:
  Authorization: Bearer {user_token}

Response (200):
{
  "statusCode": 200,
  "success": true,
  "message": "User delivery history fetched successfully",
  "data": {
    "deliveries": [
      {
        "id": "507f1f77bcf86cd799439011",
        "deliveryType": "STANDARD",
        "status": "COMPLETED",
        "finalPrice": 3000,
        "courier": {
          "id": "507f1f77bcf86cd799439014",
          "name": "Ahmed Driver"
        },
        "rating": {
          "rating": 5,
          "feedback": "Excellent service"
        },
        "completedAt": "2024-01-15T10:40:00Z"
      }
    ],
    "total": 5,
    "page": 1,
    "limit": 10
  }
}
```

### 12. Get Courier Active Deliveries

**GET** `/api/v1/courier/active/courier`

```
Headers:
  Authorization: Bearer {courier_token}

Response (200):
{
  "statusCode": 200,
  "success": true,
  "message": "Active deliveries fetched successfully",
  "data": [
    {
      "id": "507f1f77bcf86cd799439011",
      "status": "IN_PROGRESS",
      "deliveryType": "STANDARD",
      "user": {
        "name": "John Doe",
        "phoneNumber": "+2348123456789"
      },
      "pickupAddress": "123 Pickup Street, Lagos",
      "destinationAddress": "456 Delivery Avenue, Lagos",
      "stops": [
        {
          "sequence": 1,
          "address": "123 Pickup Street, Lagos",
          "status": "ARRIVED"
        }
      ],
      "startedAt": "2024-01-15T10:15:00Z"
    }
  ]
}
```

## Pricing Model

### Base Price Calculation

```
base_price = base_fare + (distance_km * per_km_rate) + (estimated_time_min * per_minute_rate)
```

### Vehicle Type Multipliers

- MOTORCYCLE: 1.0x
- CAR: 1.3x
- VAN: 1.5x

### Delivery Type Surcharges (Optional)

- STANDARD: 1.0x
- FRAGILE: 1.2x (premium handling required)
- PERISHABLE: 1.25x (temperature controlled)
- URGENT: 1.5x (fast delivery)

## Delivery Status Flow

```
PENDING (awaiting offers)
    ↓
ACCEPTED (offer accepted, awaiting start)
    ↓
IN_PROGRESS (courier on route)
    ↓
COMPLETED (delivered and confirmed)
    OR
CANCELLED (cancelled by user or system)
```

## Courier Offer Status Flow

```
PENDING (awaiting user response)
    ↓
ACCEPTED (user accepted)
    OR
REJECTED (user rejected or other offer accepted)
```

## Authorization Rules

- **Users** can:
  - Create delivery requests
  - View their own deliveries
  - Accept offers on their deliveries
  - Cancel their own deliveries
  - Confirm PIN for received deliveries (No - couriers do this)
  - Rate completed deliveries
  - View delivery tracking
  - Access delivery history

- **Couriers** can:
  - View available deliveries (PENDING with no courier)
  - Make offers on deliveries
  - Start accepted deliveries
  - Confirm delivery with PIN
  - View active deliveries
  - Not: Rate deliveries (only users can)

- **ADMIN** can:
  - View all deliveries
  - Manage pricing configurations
  - Access analytics and reports
  - Resolve disputes

## Error Handling

| Status Code | Error                        | Resolution                      |
| ----------- | ---------------------------- | ------------------------------- |
| 400         | Delivery not found           | Verify delivery ID              |
| 400         | Delivery no longer available | Delivery already assigned       |
| 400         | Offered price too low        | Increase offer price            |
| 400         | Already made offer           | Use existing offer              |
| 400         | Invalid delivery PIN         | Verify PIN is correct           |
| 403         | Unauthorized                 | Check authorization and user ID |
| 404         | Offer not found              | Verify offer ID                 |
| 401         | User not authenticated       | Provide valid token             |

## Best Practices

1. **For Users**:
   - Set auto-accept price slightly above base price for faster matching
   - Save delivery details accurately for better courier matching
   - Rate deliveries promptly to help other users

2. **For Couriers**:
   - Make competitive offers considering distance and delivery type
   - Confirm arrival at pickup location
   - Use PIN for secure delivery handover
   - Maintain high ratings for better visibility

3. **For Integration**:
   - Implement real-time location updates via WebSocket
   - Monitor delivery timeouts and auto-cancel after 24 hours
   - Trigger push notifications at key status changes
   - Batch process completed deliveries for analytics

## Related Modules

- **Authentication**: User/Courier login and JWT tokens
- **Notification**: Push notifications and email alerts
- **Location**: Real-time courier location tracking
- **Payment**: Processing payment for deliveries
- **Rating**: Courier performance metrics
