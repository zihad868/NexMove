# 🚚 Freight Service API Examples

Complete cURL examples for all Freight Service endpoints.

---

## 🔐 Setup

```bash
# Set your JWT token
export JWT="your_jwt_token_here"
```

---

## 👤 USER ENDPOINTS

### 1. Create Freight Request

```bash
curl -X POST http://localhost:3000/api/v1/freight/create-request \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "vehicleSize": "VAN",
    "paymentMethod": "CASH",
    "pickupLat": 9.082,
    "pickupLng": 8.6753,
    "pickupAddress": "123 Industrial Area, Abuja",
    "destinationLat": 9.1234,
    "destinationLng": 8.7654,
    "destinationAddress": "456 Warehouse District, Abuja",
    "cargoDescription": "Office furniture and equipment",
    "cargoPhotos": [
      "https://example.com/photo1.jpg",
      "https://example.com/photo2.jpg"
    ],
    "loadersRequired": 2,
    "specialInstructions": "Fragile items - handle with care",
    "offeredPrice": 15000
  }'
```

**Response:**

```json
{
  "statusCode": 201,
  "success": true,
  "message": "Freight request created successfully",
  "data": {
    "id": "67957c6f5e8b3a2d4c1f9e8a",
    "userId": "67894abc1234567890abcdef",
    "vehicleSize": "VAN",
    "status": "PENDING",
    "pickupLat": 9.082,
    "pickupLng": 8.6753,
    "destinationLat": 9.1234,
    "destinationLng": 8.7654,
    "basePriceGenerated": 15000,
    "offeredPrice": 15000,
    "deliveryPin": "5738",
    "cargoDescription": "Office furniture and equipment",
    "loadersRequired": 2,
    "createdAt": "2025-01-25T10:30:00Z"
  }
}
```

---

### 2. Create Scheduled Freight

```bash
curl -X POST http://localhost:3000/api/v1/freight/create-request \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "vehicleSize": "BOX_TRUCK",
    "paymentMethod": "CARD",
    "pickupLat": 9.082,
    "pickupLng": 8.6753,
    "destinationLat": 9.1234,
    "destinationLng": 8.7654,
    "cargoDescription": "Heavy machinery parts",
    "loadersRequired": 3,
    "scheduledAt": "2025-01-26T08:00:00Z"
  }'
```

---

### 3. Get Freight Details

```bash
# Save freight ID from creation response
export FREIGHT_ID="67957c6f5e8b3a2d4c1f9e8a"

curl -X GET http://localhost:3000/api/v1/freight/$FREIGHT_ID \
  -H "Authorization: Bearer $JWT"
```

**Response:**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Freight details fetched successfully",
  "data": {
    "id": "67957c6f5e8b3a2d4c1f9e8a",
    "status": "PENDING",
    "vehicleSize": "VAN",
    "pickupAddress": "123 Industrial Area, Abuja",
    "destinationAddress": "456 Warehouse District, Abuja",
    "finalPrice": null,
    "deliveryPin": "5738",
    "user": {
      "id": "67894abc1234567890abcdef",
      "name": "John Doe",
      "profileImage": "https://example.com/john.jpg"
    },
    "offers": [
      {
        "id": "offer_1",
        "offeredPrice": 14500,
        "estimatedTimeMin": 90,
        "status": "PENDING",
        "createdAt": "2025-01-25T10:35:00Z"
      },
      {
        "id": "offer_2",
        "offeredPrice": 14000,
        "estimatedTimeMin": 120,
        "status": "PENDING",
        "createdAt": "2025-01-25T10:40:00Z"
      }
    ]
  }
}
```

---

### 4. Accept Driver Offer

```bash
export OFFER_ID="offer_1"

curl -X POST http://localhost:3000/api/v1/freight/accept-offer \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "offerId": "'$OFFER_ID'"
  }'
```

**Response:**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Offer accepted successfully",
  "data": {
    "id": "67957c6f5e8b3a2d4c1f9e8a",
    "status": "ACCEPTED",
    "driverId": "67890def1234567890fedcba",
    "finalPrice": 14500,
    "acceptedAt": "2025-01-25T10:45:00Z"
  }
}
```

---

### 5. Track Freight

```bash
curl -X GET http://localhost:3000/api/v1/freight/$FREIGHT_ID/tracking \
  -H "Authorization: Bearer $JWT"
```

**Response:**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Tracking data fetched successfully",
  "data": {
    "id": "67957c6f5e8b3a2d4c1f9e8a",
    "status": "IN_PROGRESS",
    "currentLocation": {
      "lat": 9.082,
      "lng": 8.6753
    },
    "estimatedArrival": "2025-01-25T12:15:00Z",
    "driver": {
      "name": "Mike Johnson",
      "phone": "+2348012345678"
    },
    "stops": []
  }
}
```

---

### 6. Rate Freight

```bash
curl -X POST http://localhost:3000/api/v1/freight/$FREIGHT_ID/rate \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "rating": 5,
    "feedback": "Excellent service! Driver was very professional and careful with cargo.",
    "tags": ["Professional", "On Time", "Careful Handling"]
  }'
```

**Response:**

```json
{
  "statusCode": 201,
  "success": true,
  "message": "Freight rated successfully",
  "data": {
    "id": "rating_id",
    "freightId": "67957c6f5e8b3a2d4c1f9e8a",
    "rating": 5,
    "feedback": "Excellent service! Driver was very professional and careful with cargo.",
    "tags": ["Professional", "On Time", "Careful Handling"],
    "createdAt": "2025-01-25T12:30:00Z"
  }
}
```

---

### 7. Cancel Freight

```bash
curl -X PATCH http://localhost:3000/api/v1/freight/$FREIGHT_ID/cancel \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "reason": "Plans changed, no longer need delivery"
  }'
```

**Response:**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Freight cancelled successfully",
  "data": {
    "id": "67957c6f5e8b3a2d4c1f9e8a",
    "status": "CANCELLED",
    "cancelReason": "Plans changed, no longer need delivery",
    "cancelledAt": "2025-01-25T11:00:00Z"
  }
}
```

---

### 8. Get User Freight History

```bash
curl -X GET http://localhost:3000/api/v1/freight/history/user \
  -H "Authorization: Bearer $JWT"
```

**Response:**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Freight history fetched successfully",
  "data": [
    {
      "id": "67957c6f5e8b3a2d4c1f9e8a",
      "vehicleSize": "VAN",
      "status": "COMPLETED",
      "pickupAddress": "123 Industrial Area",
      "destinationAddress": "456 Warehouse District",
      "finalPrice": 14500,
      "completedAt": "2025-01-25T12:00:00Z",
      "driver": {
        "name": "Mike Johnson"
      },
      "rating": {
        "rating": 5,
        "feedback": "Excellent service!"
      }
    }
  ]
}
```

---

## 🚚 DRIVER ENDPOINTS

### 1. Get Available Freight

```bash
curl -X GET "http://localhost:3000/api/v1/freight/available?page=1&limit=10" \
  -H "Authorization: Bearer $JWT"
```

**Response:**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Available freight fetched successfully",
  "data": {
    "freightRequests": [
      {
        "id": "67957c6f5e8b3a2d4c1f9e8a",
        "vehicleSize": "VAN",
        "pickupLat": 9.082,
        "pickupLng": 8.6753,
        "destinationLat": 9.1234,
        "destinationLng": 8.7654,
        "basePriceGenerated": 15000,
        "offeredPrice": 15000,
        "cargoDescription": "Office furniture",
        "loadersRequired": 2,
        "createdAt": "2025-01-25T10:30:00Z",
        "offers": []
      }
    ],
    "total": 5,
    "page": 1,
    "limit": 10
  }
}
```

---

### 2. Make Offer

```bash
curl -X POST http://localhost:3000/api/v1/freight/make-offer \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "freightId": "'$FREIGHT_ID'",
    "offeredPrice": 14500,
    "estimatedTimeMin": 90,
    "message": "I have a van and 3 years experience moving furniture"
  }'
```

**Response:**

```json
{
  "statusCode": 201,
  "success": true,
  "message": "Offer made successfully",
  "data": {
    "id": "offer_id",
    "freightId": "67957c6f5e8b3a2d4c1f9e8a",
    "driverId": "driver_id",
    "offeredPrice": 14500,
    "estimatedTimeMin": 90,
    "message": "I have a van and 3 years experience moving furniture",
    "status": "PENDING",
    "createdAt": "2025-01-25T10:35:00Z"
  }
}
```

---

### 3. Start Freight

```bash
curl -X POST http://localhost:3000/api/v1/freight/$FREIGHT_ID/start \
  -H "Authorization: Bearer $JWT"
```

**Response:**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Freight started successfully",
  "data": {
    "id": "67957c6f5e8b3a2d4c1f9e8a",
    "status": "IN_PROGRESS",
    "startedAt": "2025-01-25T11:00:00Z"
  }
}
```

---

### 4. Confirm Delivery with PIN

```bash
curl -X POST http://localhost:3000/api/v1/freight/$FREIGHT_ID/confirm \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "pin": "5738"
  }'
```

**Response:**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Freight confirmed successfully",
  "data": {
    "id": "67957c6f5e8b3a2d4c1f9e8a",
    "status": "COMPLETED",
    "completedAt": "2025-01-25T12:00:00Z"
  }
}
```

---

### 5. Get Active Freight

```bash
curl -X GET http://localhost:3000/api/v1/freight/active/driver \
  -H "Authorization: Bearer $JWT"
```

**Response:**

```json
{
  "statusCode": 200,
  "success": true,
  "message": "Active freight fetched successfully",
  "data": [
    {
      "id": "67957c6f5e8b3a2d4c1f9e8a",
      "status": "IN_PROGRESS",
      "vehicleSize": "VAN",
      "pickupAddress": "123 Industrial Area",
      "destinationAddress": "456 Warehouse District",
      "finalPrice": 14500,
      "user": {
        "name": "John Doe",
        "phoneNumber": "+2348098765432",
        "profileImage": "https://example.com/john.jpg"
      },
      "startedAt": "2025-01-25T11:00:00Z"
    }
  ]
}
```

---

## 🧪 Test Scenarios

### Complete Flow Test

```bash
# 1. User creates freight request
FREIGHT_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/freight/create-request \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "vehicleSize": "VAN",
    "paymentMethod": "CASH",
    "pickupLat": 9.082,
    "pickupLng": 8.6753,
    "destinationLat": 9.1234,
    "destinationLng": 8.7654,
    "cargoDescription": "Test cargo"
  }')

FREIGHT_ID=$(echo $FREIGHT_RESPONSE | jq -r '.data.id')
PIN=$(echo $FREIGHT_RESPONSE | jq -r '.data.deliveryPin')

echo "Freight ID: $FREIGHT_ID"
echo "PIN: $PIN"

# 2. Driver makes offer (use driver JWT)
OFFER_RESPONSE=$(curl -s -X POST http://localhost:3000/api/v1/freight/make-offer \
  -H "Authorization: Bearer $DRIVER_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "freightId": "'$FREIGHT_ID'",
    "offeredPrice": 12000
  }')

OFFER_ID=$(echo $OFFER_RESPONSE | jq -r '.data.id')
echo "Offer ID: $OFFER_ID"

# 3. User accepts offer
curl -X POST http://localhost:3000/api/v1/freight/accept-offer \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{"offerId": "'$OFFER_ID'"}'

# 4. Driver starts freight
curl -X POST http://localhost:3000/api/v1/freight/$FREIGHT_ID/start \
  -H "Authorization: Bearer $DRIVER_JWT"

# 5. Driver confirms with PIN
curl -X POST http://localhost:3000/api/v1/freight/$FREIGHT_ID/confirm \
  -H "Authorization: Bearer $DRIVER_JWT" \
  -H "Content-Type: application/json" \
  -d '{"pin": "'$PIN'"}'

# 6. User rates freight
curl -X POST http://localhost:3000/api/v1/freight/$FREIGHT_ID/rate \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "rating": 5,
    "feedback": "Great service!",
    "tags": ["Professional", "On Time"]
  }'
```

---

## 📊 Error Examples

### Invalid PIN

```bash
curl -X POST http://localhost:3000/api/v1/freight/$FREIGHT_ID/confirm \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{"pin": "9999"}'

# Response: 400 Bad Request
# {"statusCode": 400, "success": false, "message": "Invalid delivery PIN"}
```

### Offer Too Low

```bash
curl -X POST http://localhost:3000/api/v1/freight/make-offer \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "freightId": "'$FREIGHT_ID'",
    "offeredPrice": 5000
  }'

# Response: 400 Bad Request
# {"statusCode": 400, "success": false, "message": "Offered price is too low"}
```

---

**Tip**: Save freight ID and PIN from creation response for testing complete flow!
