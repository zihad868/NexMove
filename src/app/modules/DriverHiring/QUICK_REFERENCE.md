# Driver Hiring Service - Quick Reference

## 📋 Quick Links

- [API Endpoints](#api-endpoints)
- [Status Flow](#status-flow)
- [Pricing Formula](#pricing-formula)
- [Common Use Cases](#common-use-cases)
- [Error Codes](#error-codes)

---

## API Endpoints

### User Endpoints

| Method | Endpoint                        | Description             |
| ------ | ------------------------------- | ----------------------- |
| POST   | `/driver-hiring/create`         | Create hiring request   |
| POST   | `/driver-hiring/accept-offer`   | Accept driver's offer   |
| POST   | `/driver-hiring/complete`       | Mark hiring as complete |
| POST   | `/driver-hiring/rate`           | Rate completed hiring   |
| GET    | `/driver-hiring/history`        | View hiring history     |
| PATCH  | `/driver-hiring/:id/cancel`     | Cancel hiring           |
| PATCH  | `/driver-hiring/:id/raise-fare` | Increase offer price    |

### Driver Endpoints

| Method | Endpoint                    | Description           |
| ------ | --------------------------- | --------------------- |
| GET    | `/driver-hiring/available`  | Browse available jobs |
| POST   | `/driver-hiring/make-offer` | Submit offer          |
| PATCH  | `/driver-hiring/:id/start`  | Start hired service   |
| GET    | `/driver-hiring/active`     | View active hirings   |

### Shared Endpoints

| Method | Endpoint                      | Description         |
| ------ | ----------------------------- | ------------------- |
| GET    | `/driver-hiring/:id`          | Get hiring details  |
| GET    | `/driver-hiring/:id/tracking` | Track active hiring |

---

## Status Flow

```
┌──────────────────────────────────────────────────────────┐
│                    HIRING LIFECYCLE                       │
└──────────────────────────────────────────────────────────┘

PENDING → User creates hiring request
    ↓
    ├─→ Drivers make offers (NEGOTIATING implied)
    ↓
ACCEPTED → User accepts best offer
    ↓
IN_PROGRESS → Driver starts service at pickup time
    ↓
COMPLETED → User marks service complete
    ↓
RATED → User rates driver (optional step)

CANCELLED → Can cancel from PENDING or ACCEPTED states
```

---

## Pricing Formula

### Basic Calculation

```
Total Cost = (Days × Daily Rate) + (Hours × Daily Rate / 24)
```

### Examples

**Example 1: 4 days hiring**

```
Days: 4
Hours: 0
Daily Rate: ₦30,000

Total = (4 × 30,000) + (0 × 30,000/24)
Total = 120,000 + 0 = ₦120,000
```

**Example 2: 4 days + 6 hours**

```
Days: 4
Hours: 6
Daily Rate: ₦30,000

Total = (4 × 30,000) + (6 × 30,000/24)
Total = 120,000 + 7,500 = ₦127,500
```

**Example 3: 12 hours only**

```
Days: 0
Hours: 12
Daily Rate: ₦30,000

Total = (0 × 30,000) + (12 × 30,000/24)
Total = 0 + 15,000 = ₦15,000
```

---

## Common Use Cases

### Use Case 1: User Provides Car (Most Common)

```json
{
  "vehicleOwnership": "USER_PROVIDES",
  "userVehicle": {
    "vehicleType": "SUV",
    "carBrand": "Lexus",
    "carModel": "RX-350",
    "transmission": "Automatic",
    "licensePlate": "ABC-123-XY",
    "carImages": ["url1", "url2"]
  }
}
```

### Use Case 2: Driver Provides Vehicle

```json
{
  "vehicleOwnership": "DRIVER_PROVIDES",
  "requestedVehicleType": "SUV",
  "requestedCarBrand": "Lexus",
  "requestedCarModel": "RX-350",
  "requestedTransmission": "Automatic"
}
```

**Driver's Offer Response:**

```json
{
  "dailyRate": 35000,
  "driverProvidesVehicle": true,
  "vehicleDetails": {
    "vehicleType": "SUV",
    "carBrand": "Lexus",
    "carModel": "RX-350",
    "transmission": "Automatic",
    "licensePlate": "XYZ-456-AB",
    "carColor": "Black"
  }
}
```

### Use Case 3: Auto-Accept for Instant Matching

```json
{
  "offeredPrice": 120000,
  "autoAcceptEnabled": true,
  "autoAcceptPrice": 120000
}
```

**Result:** First driver who offers ≤ ₦120,000 gets auto-accepted

### Use Case 4: Multi-Stop Route

```json
{
  "pickupAddress": "Lekki Phase 1",
  "stops": [
    {
      "sequence": 1,
      "lat": 6.5355,
      "lng": 3.3087,
      "address": "Victoria Island"
    },
    {
      "sequence": 2,
      "lat": 6.4541,
      "lng": 3.3947,
      "address": "Ikoyi"
    },
    {
      "sequence": 3,
      "lat": 6.4281,
      "lng": 3.4219,
      "address": "Ajah"
    }
  ]
}
```

---

## Error Codes

| Code | Message                      | Solution                           |
| ---- | ---------------------------- | ---------------------------------- |
| 400  | Start date must be in future | Use future date                    |
| 400  | End date must be after start | Fix date order                     |
| 400  | Minimum duration is 1 hour   | Increase duration                  |
| 400  | Offered rate too low         | Increase daily rate (min 70% base) |
| 400  | Already made an offer        | Wait for user's decision           |
| 400  | Hiring not available         | Status changed, refresh list       |
| 400  | Already rated                | Can't rate twice                   |
| 401  | Unauthorized                 | Check auth token                   |
| 403  | Not your hiring              | Access denied                      |
| 404  | Hiring not found             | Check hiring ID                    |

---

## Request Body Templates

### Create Hiring (Minimal)

```json
{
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
  "paymentMethod": "CASH"
}
```

### Create Hiring (Full)

```json
{
  "startDateTime": "2024-02-15T09:00:00Z",
  "endDateTime": "2024-02-19T09:00:00Z",
  "pickupLat": 6.5244,
  "pickupLng": 3.3792,
  "pickupAddress": "123 Cactus St, Lekki Phase 1",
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
      "https://cloudinary.com/car-back.jpg"
    ]
  },
  "specialRequests": "Need luggage assistance",
  "offeredPrice": 130000,
  "autoAcceptEnabled": false,
  "paymentMethod": "CASH",
  "stops": [
    {
      "sequence": 1,
      "lat": 6.5355,
      "lng": 3.3087,
      "address": "Victoria Island"
    },
    { "sequence": 2, "lat": 6.4541, "lng": 3.3947, "address": "Ikoyi" }
  ]
}
```

### Make Offer

```json
{
  "hiringId": "65f1a2b3c4d5e6f7g8h9i0j1",
  "dailyRate": 32500,
  "totalPrice": 130000,
  "message": "I have 5 years experience with luxury vehicles",
  "driverProvidesVehicle": false
}
```

### Accept Offer

```json
{
  "offerId": "offer_id_here"
}
```

### Complete Hiring

```json
{
  "hiringId": "hiring_id_here"
}
```

### Rate Hiring

```json
{
  "hiringId": "hiring_id_here",
  "rating": 5,
  "feedback": "Excellent driver! Very professional.",
  "tags": ["Friendly Driver", "Smooth Ride", "Professional"]
}
```

### Cancel Hiring

```json
{
  "reason": "Plans changed, need to reschedule"
}
```

### Raise Fare

```json
{
  "newDailyRate": 35000
}
```

---

## Response Templates

### Success Response

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation completed successfully",
  "data": {
    /* result object */
  }
}
```

### Error Response

```json
{
  "success": false,
  "message": "Operation failed: Error description",
  "errorMessages": [
    {
      "path": "fieldName",
      "message": "Validation error details"
    }
  ]
}
```

### Paginated Response

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Data fetched successfully",
  "data": {
    "hirings": [
      /* array of hiring objects */
    ],
    "total": 45,
    "page": 1,
    "limit": 10
  }
}
```

---

## Authorization Headers

### User Request

```bash
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Driver Request

```bash
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Note:** The role (USER or DRIVER) is extracted from the JWT token payload.

---

## Query Parameters

### Pagination

```
?page=1&limit=10
```

**Default Values:**

- `page`: 1
- `limit`: 10

**Example:**

```
GET /api/v1/driver-hiring/available?page=2&limit=20
GET /api/v1/driver-hiring/history?page=1&limit=5
```

---

## Validation Rules

### Duration

- ✅ Start date must be in the future
- ✅ End date must be after start date
- ✅ Minimum duration: 1 hour
- ✅ Maximum duration: 30 days (configurable)

### Pricing

- ✅ Daily rate must be positive
- ✅ Offered rate must be ≥ 70% of base daily rate
- ✅ Auto-accept price must be ≥ offered price

### Rating

- ✅ Must be 1-5 stars (integer)
- ✅ Can only rate completed hirings
- ✅ Can only rate once per hiring
- ✅ Feedback is optional (max 500 characters)
- ✅ Tags are optional (array of strings)

### Vehicle Details

- ✅ Vehicle type required
- ✅ Car brand required
- ✅ Car model required
- ✅ Transmission required
- ✅ License plate optional
- ✅ Car images optional (max 5)

---

## Database Indexes

### Optimized Queries

```
DriverHiring:
- userId (for user history)
- hiredDriverId (for driver hirings)
- status (for available/active queries)
- createdAt (for chronological ordering)

DriverHiringOffer:
- hiringId (for fetching offers)
- driverId (for driver's offer history)
- status (for filtering accepted/rejected)

HiringRating:
- hiringId (unique index)
- driverId (for driver rating aggregation)
```

---

## Notification Triggers

| Event             | Recipient | Title                  | Body                                             |
| ----------------- | --------- | ---------------------- | ------------------------------------------------ |
| Offer Made        | User      | New Hiring Offer       | A driver has made an offer of ₦X/day             |
| Offer Accepted    | Driver    | Offer Accepted         | Your offer for driver hiring has been accepted!  |
| Service Started   | User      | Driver Service Started | Your driver has arrived and service has started! |
| Service Completed | Driver    | Service Completed      | The hiring service has been completed!           |
| Service Rated     | Driver    | Service Rated          | You received a X-star rating                     |
| Hiring Cancelled  | Driver    | Hiring Cancelled       | The user has cancelled the hiring                |

---

## Test Credentials

### User Account

```
Email: testuser@example.com
Password: TestUser123!
Role: USER
```

### Driver Account

```
Email: testdriver@example.com
Password: TestDriver123!
Role: DRIVER
```

---

## Rate Limiting (If Implemented)

```
General Endpoints: 100 requests/15 minutes
Create Hiring: 10 requests/hour
Make Offer: 20 requests/hour
```

---

## Useful Code Snippets

### Calculate Duration (TypeScript)

```typescript
const calculateDuration = (start: string, end: string) => {
  const startDate = new Date(start)
  const endDate = new Date(end)
  const diffMs = endDate.getTime() - startDate.getTime()

  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  const hours = Math.floor((diffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60))

  return { days, hours }
}
```

### Calculate Total Price (TypeScript)

```typescript
const calculatePrice = (days: number, hours: number, dailyRate: number) => {
  return days * dailyRate + hours * (dailyRate / 24)
}
```

### Format Date for API (JavaScript)

```javascript
const formatDateForAPI = (date) => {
  return new Date(date).toISOString()
}
```

---

## Troubleshooting

### Issue: "Start date must be in future"

**Solution:** Ensure date is at least 1 hour ahead of current time

```javascript
const startDate = new Date()
startDate.setHours(startDate.getHours() + 2) // 2 hours from now
```

### Issue: "Offered rate too low"

**Solution:** Calculate minimum acceptable rate

```javascript
const minRate = hiring.dailyRate * 0.7 // 70% of base rate
const yourOffer = Math.max(minRate, yourDesiredRate)
```

### Issue: "Already made an offer"

**Solution:** Wait for user's decision or contact support to withdraw offer

### Issue: "Hiring not available"

**Solution:** Refresh the list, status may have changed

---

## Support Contacts

- **Technical Support:** tech@example.com
- **API Issues:** api@example.com
- **Documentation:** docs@example.com

---

**Last Updated:** February 2024  
**Version:** 1.0.0
