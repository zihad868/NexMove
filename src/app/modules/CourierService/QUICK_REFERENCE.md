# Courier Service - Quick Reference

## Quick Start

### File Structure

```
src/app/modules/CourierService/
├── courier.interface.ts      # TypeScript interfaces/DTOs
├── courier.service.ts        # Business logic (static methods)
├── courier.controller.ts     # HTTP handlers
├── courier.route.ts          # Express routes
├── README.md                 # Full documentation
├── API_EXAMPLES.md           # cURL examples
├── ARCHITECTURE.md           # System design
└── QUICK_REFERENCE.md        # This file
```

## 12 Core Endpoints

| #   | Method | Endpoint                         | User Role | Description               |
| --- | ------ | -------------------------------- | --------- | ------------------------- |
| 1   | POST   | `/courier/create-request`        | USER      | Create delivery request   |
| 2   | GET    | `/courier/available-deliveries`  | COURIER   | View available deliveries |
| 3   | POST   | `/courier/make-offer`            | COURIER   | Make price offer          |
| 4   | POST   | `/courier/accept-offer`          | USER      | Accept courier's offer    |
| 5   | GET    | `/courier/{deliveryId}`          | BOTH      | Get delivery details      |
| 6   | POST   | `/courier/{deliveryId}/start`    | COURIER   | Start delivery route      |
| 7   | POST   | `/courier/{deliveryId}/confirm`  | COURIER   | Confirm with PIN          |
| 8   | POST   | `/courier/{deliveryId}/rate`     | USER      | Rate delivery             |
| 9   | GET    | `/courier/{deliveryId}/tracking` | BOTH      | Real-time tracking        |
| 10  | PATCH  | `/courier/{deliveryId}/cancel`   | USER      | Cancel delivery           |
| 11  | GET    | `/courier/history/user`          | USER      | Delivery history          |
| 12  | GET    | `/courier/active/courier`        | COURIER   | Active deliveries         |

## Status Values

### Delivery Statuses

- **PENDING**: Awaiting offers (couriers can bid)
- **ACCEPTED**: Offer accepted, awaiting start
- **IN_PROGRESS**: Courier on route
- **COMPLETED**: Delivered successfully
- **CANCELLED**: Cancelled by user

### Offer Statuses

- **PENDING**: Awaiting user response
- **ACCEPTED**: User accepted this offer
- **REJECTED**: User rejected or other offer accepted

## Delivery Types & Surcharges

- **STANDARD**: 1.0x (default)
- **FRAGILE**: 1.2x (premium handling)
- **PERISHABLE**: 1.25x (temperature controlled)
- **URGENT**: 1.5x (fast delivery)

## Vehicle Types & Multipliers

- **MOTORCYCLE**: 1.0x base price
- **CAR**: 1.3x base price
- **VAN**: 1.5x base price

## Key Methods

### CourierService Class (12 static methods)

```typescript
// Delivery Creation & Retrieval
static createDelivery(payload)              // Create new delivery
static getDeliveryDetails(id, userId)       // Get full details
static getDeliveryTracking(id, userId)      // Real-time tracking

// Offer Management
static makeOffer(payload)                   // Courier makes offer
static acceptOffer(payload)                 // User accepts offer

// Delivery Lifecycle
static startDelivery(id, courierId)         // Begin delivery
static confirmDelivery(payload)             // Confirm with PIN
static cancelDelivery(id, userId, reason)   // Cancel delivery

// Ratings & Feedback
static rateDelivery(payload, userId)        // Rate completed delivery

// Discovery & History
static getAvailableDeliveries(id, page)     // Courier finds work
static getUserDeliveryHistory(id, page)     // User's past deliveries
static getCourierActiveDeliveries(id)       // Courier's active jobs

// Helpers (private)
static getVehicleMultiplier(type)           // Price multiplier
static generateDeliveryPin()                // Generate 4-digit PIN
```

## Database Schema Summary

```prisma
// Main Delivery Record
model CourierDelivery {
  id, userId, courierId
  deliveryType, vehicleType, status, paymentMethod
  pickup/destination coordinates & addresses
  basePriceGenerated, offeredPrice, finalPrice
  package info, sender/receiver details, PIN
  timestamps (startedAt, completedAt, cancelledAt)
}

// Courier Bids
model CourierOffer {
  id, deliveryId, courierId
  offeredPrice, estimatedTimeMin, status
}

// Intermediate Stops (future)
model DeliveryStop {
  id, deliveryId, sequence
  coordinates, address, status (PENDING/ARRIVED/SKIPPED)
}

// User Feedback
model DeliveryRating {
  id, deliveryId, userId, courierId
  rating (1-5), feedback, timestamps
}
```

## Common Workflows

### User Creating & Completing Delivery

```
1. POST /create-request          → Creates PENDING delivery
2. Wait for couriers to bid      → GET /available-deliveries
3. POST /accept-offer            → Status: ACCEPTED
4. Wait for delivery             → GET /tracking
5. Courier confirms with PIN     → POST /confirm
6. POST /rate                    → Status: COMPLETED + rating
```

### Courier Finding & Completing Work

```
1. GET /available-deliveries     → Browse PENDING deliveries
2. POST /make-offer              → Submit price offer
3. Wait for acceptance           → Offer status: PENDING
4. POST /start                   → Status: IN_PROGRESS
5. POST /confirm (with PIN)      → Status: COMPLETED
6. View rating in GET /active or history
```

## Error Responses

```json
// 401 - Not Authenticated
{
  "statusCode": 401,
  "success": false,
  "message": "User not authenticated"
}

// 403 - Not Authorized
{
  "statusCode": 403,
  "success": false,
  "message": "Unauthorized to view this delivery"
}

// 400 - Delivery Not Found
{
  "statusCode": 400,
  "success": false,
  "message": "Delivery not found"
}

// 400 - Invalid PIN
{
  "statusCode": 400,
  "success": false,
  "message": "Invalid delivery PIN"
}

// 400 - Already Offered
{
  "statusCode": 400,
  "success": false,
  "message": "You have already made an offer on this delivery"
}
```

## Authorization Rules

### User Can:

- ✅ Create deliveries
- ✅ View own deliveries
- ✅ Accept offers
- ✅ Cancel deliveries
- ✅ View tracking
- ✅ Rate deliveries
- ✅ View delivery history
- ❌ Make offers
- ❌ Confirm delivery

### Courier Can:

- ✅ View available deliveries
- ✅ Make offers on deliveries
- ✅ View assigned deliveries
- ✅ Start delivery
- ✅ Confirm delivery with PIN
- ✅ View active deliveries
- ❌ Create delivery requests
- ❌ Accept offers (user does)
- ❌ Rate deliveries

## Integration Dependencies

- **Prisma**: ORM and database client
- **Zod**: Input validation schemas
- **Express**: HTTP framework
- **NotificationService**: Send alerts to users/couriers
- **pricingHelper**: Calculate delivery prices
- **authMiddleware**: Validate JWT tokens
- **catchAsync**: Wrap controllers for error handling
- **sendResponse**: Format HTTP responses

## Validation Rules

| Field            | Rule                                  |
| ---------------- | ------------------------------------- |
| offeredPrice     | Must be ≥ 80% of basePriceGenerated   |
| rating           | Must be between 1 and 5               |
| pin              | Must be exactly 4 digits              |
| estimatedTimeMin | Must be positive integer              |
| deliveryType     | STANDARD\|FRAGILE\|PERISHABLE\|URGENT |
| vehicleType      | MOTORCYCLE\|CAR\|VAN                  |
| paymentMethod    | CASH\|CARD\|BANK_TRANSFER             |

## Pricing Example

```
Scenario: Lagos → 8km away, motorcycle

1. Base calculation:
   - base_fare: ₦50
   - distance: 8km × ₦10/km = ₦80
   - time: 16min × ₦2/min = ₦32
   - subtotal = ₦50 + ₦80 + ₦32 = ₦162

2. Vehicle multiplier (motorcycle): ₦162 × 1.0 = ₦162

3. Final base price: ₦162
   - User can offer: ₦180, ₦200, etc.
   - Cannot offer: ₦120 (below 80% minimum)

4. After accepting courier offer:
   - finalPrice set = ₦180
```

## Performance Notes

- **Indexes**: Added on status, userId, courierId, createdAt
- **Query optimization**: Select specific fields, use include wisely
- **Pagination**: Use page/limit for large result sets
- **Location**: Via separate location service (future integration)
- **Caching**: Not implemented yet (future optimization)

## Postman Collection

Import the collection from:
`scripts/postman/courier-service.postman_collection.json`

Contains all 12 endpoints pre-configured with:

- Proper headers
- Example request bodies
- Expected response formats

## Testing Checklist

- [ ] Create delivery request
- [ ] List available deliveries
- [ ] Make multiple offers on same delivery
- [ ] Accept one offer (others auto-reject)
- [ ] Start delivery
- [ ] Get real-time tracking
- [ ] Confirm with correct PIN
- [ ] Confirm with wrong PIN (should fail)
- [ ] Rate delivery
- [ ] View delivery history
- [ ] View courier active deliveries
- [ ] Cancel pending delivery
- [ ] Cancel accepted delivery

## Future Enhancements

1. **Location Tracking**
   - Real-time courier GPS updates
   - ETA calculation
   - Geospatial queries

2. **Multiple Stops**
   - Complex multi-stop routes
   - Stop sequence optimization
   - Batch deliveries

3. **Advanced Pricing**
   - Dynamic pricing based on demand
   - Surge pricing during peak hours
   - Volume discounts

4. **Analytics**
   - Courier performance metrics
   - Delivery completion rates
   - Average delivery times

5. **Customer Support**
   - Delivery issue reporting
   - Dispute resolution
   - Refund processing

6. **Promotions**
   - Referral bonuses
   - First-delivery discounts
   - Loyalty rewards

## Useful Commands

### Get All Pending Deliveries (Direct DB)

```javascript
const pending = await prisma.courierDelivery.findMany({
  where: { status: "PENDING" },
})
```

### Get Courier's Average Rating

```javascript
const ratings = await prisma.deliveryRating.aggregate({
  where: { courierId: "courier_id" },
  _avg: { rating: true },
  _count: true,
})
```

### Find Deliveries Near Location (Future)

```javascript
// Requires geospatial indexes and queries
const nearbyDeliveries = await prisma.$queryRaw`
  SELECT * FROM CourierDeliveries
  WHERE distance_sphere(point(pickupLng, pickupLat), point(?, ?)) < 5000
`
```

## Support & Troubleshooting

**Q: Why can't I see available deliveries?**
A: Filter is status='PENDING' and courierId=null. Delivered or accepted deliveries won't show.

**Q: Why is my offer not being created?**
A: Check that:

- Delivery status is PENDING
- Offered price is ≥ 80% of base price
- You haven't already offered on this delivery

**Q: How do I get the correct PIN to confirm?**
A: PIN is generated when delivery is created and sent to receiver via notification.

**Q: Can I modify a delivery after creating it?**
A: Currently no - create a new one and cancel the old one.

**Q: What happens if courier doesn't start delivery?**
A: No timeout implemented yet - future enhancement.
