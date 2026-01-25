# Courier Service - API Testing Examples

## cURL Commands

### 1. Create Delivery Request (User)

```bash
curl -X POST http://localhost:3000/api/v1/courier/create-request \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "deliveryType": "STANDARD",
    "vehicleType": "MOTORCYCLE",
    "paymentMethod": "CASH",
    "pickupLat": 6.5244,
    "pickupLng": 3.3792,
    "pickupAddress": "123 Pickup Street, Lagos",
    "destinationLat": 6.5522,
    "destinationLng": 3.3719,
    "destinationAddress": "456 Delivery Avenue, Lagos",
    "offeredPrice": 3500,
    "autoAcceptEnabled": false,
    "packageDescription": "Important documents",
    "estimatedWeight": "Light",
    "senderName": "John Doe",
    "senderPhone": "+2348123456789",
    "receiverName": "Jane Smith",
    "receiverPhone": "+2348123456790"
  }'
```

**Expected Response (201):**

```json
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
    "deliveryPin": "1234"
  }
}
```

### 2. Get Available Deliveries (Courier)

```bash
curl -X GET "http://localhost:3000/api/v1/courier/available-deliveries?page=1&limit=10" \
  -H "Authorization: Bearer COURIER_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response (200):**

```json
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
        "offers": []
      }
    ],
    "total": 5,
    "page": 1,
    "limit": 10
  }
}
```

### 3. Make Offer (Courier)

```bash
curl -X POST http://localhost:3000/api/v1/courier/make-offer \
  -H "Authorization: Bearer COURIER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "deliveryId": "507f1f77bcf86cd799439011",
    "offeredPrice": 3000,
    "estimatedTimeMin": 25,
    "message": "I can deliver within 25 minutes"
  }'
```

**Expected Response (201):**

```json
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
    "message": "I can deliver within 25 minutes",
    "createdAt": "2024-01-15T10:05:00Z"
  }
}
```

### 4. Accept Offer (User)

```bash
curl -X POST http://localhost:3000/api/v1/courier/accept-offer \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "offerId": "507f1f77bcf86cd799439013"
  }'
```

**Expected Response (200):**

```json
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

### 5. Get Delivery Details (Both)

```bash
curl -X GET http://localhost:3000/api/v1/courier/507f1f77bcf86cd799439011 \
  -H "Authorization: Bearer USER_OR_COURIER_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response (200):**

```json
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
      "name": "John Doe"
    },
    "courier": {
      "id": "507f1f77bcf86cd799439014",
      "name": "Ahmed Driver"
    },
    "pickupAddress": "123 Pickup Street, Lagos",
    "destinationAddress": "456 Delivery Avenue, Lagos",
    "senderName": "John Doe",
    "receiverName": "Jane Smith",
    "stops": []
  }
}
```

### 6. Start Delivery (Courier)

```bash
curl -X POST http://localhost:3000/api/v1/courier/507f1f77bcf86cd799439011/start \
  -H "Authorization: Bearer COURIER_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response (200):**

```json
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

### 7. Get Tracking (Both)

```bash
curl -X GET http://localhost:3000/api/v1/courier/507f1f77bcf86cd799439011/tracking \
  -H "Authorization: Bearer USER_OR_COURIER_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response (200):**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Delivery tracking fetched successfully",
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "status": "IN_PROGRESS",
    "currentLocation": {
      "lat": 6.53,
      "lng": 3.375
    },
    "estimatedArrival": "2024-01-15T10:35:00Z",
    "courier": {
      "name": "Ahmed Driver",
      "phone": "+2348123456789",
      "rating": 4.8
    },
    "stops": []
  }
}
```

### 8. Confirm Delivery with PIN (Courier)

```bash
curl -X POST http://localhost:3000/api/v1/courier/507f1f77bcf86cd799439011/confirm \
  -H "Authorization: Bearer COURIER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "pin": "1234"
  }'
```

**Expected Response (200):**

```json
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

### 9. Rate Delivery (User)

```bash
curl -X POST http://localhost:3000/api/v1/courier/507f1f77bcf86cd799439011/rate \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "rating": 5,
    "feedback": "Excellent service, very professional and on time"
  }'
```

**Expected Response (201):**

```json
{
  "statusCode": 201,
  "success": true,
  "message": "Delivery rated successfully",
  "data": {
    "id": "507f1f77bcf86cd799439015",
    "deliveryId": "507f1f77bcf86cd799439011",
    "userId": "507f1f77bcf86cd799439012",
    "courierId": "507f1f77bcf86cd799439014",
    "rating": 5,
    "feedback": "Excellent service, very professional and on time",
    "createdAt": "2024-01-15T10:45:00Z"
  }
}
```

### 10. Cancel Delivery (User)

```bash
curl -X PATCH http://localhost:3000/api/v1/courier/507f1f77bcf86cd799439011/cancel \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Found alternative delivery service"
  }'
```

**Expected Response (200):**

```json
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

### 11. User Delivery History (User)

```bash
curl -X GET "http://localhost:3000/api/v1/courier/history/user?page=1&limit=5" \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response (200):**

```json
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
    "limit": 5
  }
}
```

### 12. Courier Active Deliveries (Courier)

```bash
curl -X GET http://localhost:3000/api/v1/courier/active/courier \
  -H "Authorization: Bearer COURIER_TOKEN" \
  -H "Content-Type: application/json"
```

**Expected Response (200):**

```json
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
      "stops": [],
      "startedAt": "2024-01-15T10:15:00Z"
    }
  ]
}
```

## Error Response Examples

### 401 - User Not Authenticated

```json
{
  "statusCode": 401,
  "success": false,
  "message": "User not authenticated"
}
```

### 400 - Delivery Not Found

```json
{
  "statusCode": 400,
  "success": false,
  "message": "Delivery not found"
}
```

### 400 - Invalid PIN

```json
{
  "statusCode": 400,
  "success": false,
  "message": "Invalid delivery PIN"
}
```

### 403 - Unauthorized

```json
{
  "statusCode": 403,
  "success": false,
  "message": "Unauthorized to view this delivery"
}
```

## Testing Workflow

1. **Create Delivery** (as User)
   - Save the delivery ID for subsequent requests
   - Note the delivery PIN (e.g., 1234)

2. **View Available** (as Courier)
   - Should see the created delivery in PENDING status

3. **Make Offer** (as Courier)
   - Propose a price and time estimate

4. **Accept Offer** (as User)
   - Select a courier's offer
   - Delivery status changes to ACCEPTED

5. **Start Delivery** (as Courier)
   - Begin the delivery route
   - Status changes to IN_PROGRESS

6. **Confirm Delivery** (as Courier)
   - Enter the PIN to confirm delivery
   - Status changes to COMPLETED

7. **Rate Delivery** (as User)
   - Rate the courier (1-5 stars)
   - Add optional feedback

8. **View History** (as User)
   - Verify delivery appears in history with rating

## Performance Considerations

- **Index on status**: For filtering PENDING deliveries
- **Index on userId/courierId**: For fast user-specific queries
- **Index on createdAt**: For pagination and sorting
- **Geospatial index**: For location-based queries (future)
- **Batch queries**: Combine user and delivery data when possible

## Security Considerations

- **PIN Generation**: Use secure random generation (not sequential)
- **Authorization**: Verify user ownership before updating
- **Price Validation**: Ensure offers meet minimum thresholds
- **Data Privacy**: Never expose internal IDs unnecessarily
- **Rate Limiting**: Implement rate limiting on offer creation
