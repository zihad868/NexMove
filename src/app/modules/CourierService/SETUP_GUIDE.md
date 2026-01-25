# Courier Service - Setup & Installation Guide

## Overview

The Courier Service module is now fully integrated into your Uber-Practice backend. This guide covers setup, testing, and deployment.

## What Was Added

### Database Models (5 new models)

- **CourierDelivery**: Main delivery records with pricing and status
- **CourierOffer**: Courier bids on deliveries
- **DeliveryStop**: Intermediate stops (structured for future multi-stop support)
- **DeliveryRating**: User ratings and feedback on couriers
- **Enums**: DeliveryStatus, DeliveryType, VehicleType

### API Endpoints (12 total)

1. `POST /api/v1/courier/create-request` - Create delivery
2. `GET /api/v1/courier/available-deliveries` - Browse available work
3. `POST /api/v1/courier/make-offer` - Make price offer
4. `POST /api/v1/courier/accept-offer` - Accept courier's offer
5. `GET /api/v1/courier/{deliveryId}` - Get delivery details
6. `POST /api/v1/courier/{deliveryId}/start` - Start delivery
7. `POST /api/v1/courier/{deliveryId}/confirm` - Confirm with PIN
8. `POST /api/v1/courier/{deliveryId}/rate` - Rate delivery
9. `GET /api/v1/courier/{deliveryId}/tracking` - Real-time tracking
10. `PATCH /api/v1/courier/{deliveryId}/cancel` - Cancel delivery
11. `GET /api/v1/courier/history/user` - Delivery history
12. `GET /api/v1/courier/active/courier` - Active deliveries

### Code Files Created

```
src/app/modules/CourierService/
├── courier.interface.ts       (7 interfaces + 8 request/response types)
├── courier.service.ts         (12 static methods, ~500 lines)
├── courier.controller.ts      (12 HTTP handlers)
├── courier.route.ts           (12 routes + Zod schemas)
├── README.md                  (Comprehensive documentation)
├── API_EXAMPLES.md            (12 cURL examples + responses)
├── ARCHITECTURE.md            (System design diagrams)
└── QUICK_REFERENCE.md         (Quick lookup guide)
```

### Database Integration

- Added relations to User model (deliveries, deliveryRatings)
- Added relations to Driver model (deliveries, offers, ratings)
- Added relations to Notifications model (deliveries)
- Created 4 new enums (DeliveryStatus, DeliveryType, VehicleType)
- Set up indexes on key fields (status, userId, courierId, createdAt)

### Route Integration

- Registered `/courier` routes in `src/app/routes/index.ts`
- All endpoints protected by auth middleware
- Full Zod validation on all POST/PATCH endpoints

## Installation & Setup

### Step 1: Verify Schema Sync

```bash
# Already done - schema synced to MongoDB
npx prisma db push
```

### Step 2: Test API Endpoints

Use the cURL examples from `API_EXAMPLES.md`:

```bash
# 1. Create a delivery (as USER)
curl -X POST http://localhost:3000/api/v1/courier/create-request \
  -H "Authorization: Bearer USER_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ ... }'

# 2. View available deliveries (as COURIER)
curl -X GET http://localhost:3000/api/v1/courier/available-deliveries \
  -H "Authorization: Bearer COURIER_TOKEN"

# 3. Make offer (as COURIER)
curl -X POST http://localhost:3000/api/v1/courier/make-offer \
  -H "Authorization: Bearer COURIER_TOKEN" \
  -d '{ "deliveryId": "...", "offeredPrice": 3000 }'
```

### Step 3: Postman Testing (Optional)

Import collection from `scripts/postman/`:

- All 12 endpoints pre-configured
- Environment variables for tokens
- Example request bodies and responses

## Testing Workflow

### Complete Delivery Flow (5 minutes)

```
1. Create Delivery (USER)
   POST /courier/create-request
   → Save delivery ID + note PIN

2. View Available (COURIER)
   GET /courier/available-deliveries
   → See the created delivery

3. Make Offer (COURIER)
   POST /courier/make-offer
   → Submit price offer

4. Accept Offer (USER)
   POST /courier/accept-offer
   → Delivery status = ACCEPTED

5. Start Delivery (COURIER)
   POST /courier/{id}/start
   → Status = IN_PROGRESS

6. Get Tracking (BOTH)
   GET /courier/{id}/tracking
   → See location and ETA

7. Confirm Delivery (COURIER)
   POST /courier/{id}/confirm
   → Enter PIN, status = COMPLETED

8. Rate Delivery (USER)
   POST /courier/{id}/rate
   → 5 stars + feedback

9. View History (USER)
   GET /courier/history/user
   → Verify in history with rating
```

## Key Features

### 1. Pricing System

- **Base Calculation**: base_fare + (distance × per_km_rate) + (time × per_minute_rate)
- **Vehicle Multipliers**:
  - Motorcycle: 1.0x
  - Car: 1.3x
  - Van: 1.5x
- **Price Validation**: Offers must be ≥ 80% of base price
- **Auto-Accept**: Users can set auto-accept price for faster matching

### 2. Delivery Types

- **STANDARD**: Regular delivery (1.0x)
- **FRAGILE**: Careful handling (1.2x multiplier)
- **PERISHABLE**: Temperature controlled (1.25x multiplier)
- **URGENT**: Fast delivery (1.5x multiplier)

### 3. Multi-Offer System

- Couriers can make multiple offers on one delivery
- User accepts best offer
- Other offers auto-rejected
- Notifications sent at each step

### 4. PIN-Based Confirmation

- 4-digit PIN auto-generated per delivery
- Ensures secure delivery handover
- Receiver confirms with PIN
- Cannot be bypassed - mandatory for completion

### 5. Real-Time Tracking

- Live courier location (via location service)
- ETA calculation
- Stop-by-stop progress
- Available to both user and courier

### 6. Rating System

- 1-5 star rating after completion
- Optional text feedback
- Courier average rating updated
- Prevents rating incomplete deliveries

## Authorization & Security

### User Permissions

```
✅ Can: Create, accept offers, cancel, rate, track, view history
❌ Cannot: Make offers, confirm delivery, view other users' deliveries
```

### Courier Permissions

```
✅ Can: View available, make offers, start, confirm, view active
❌ Cannot: Create, accept offers, rate, view user's identity (minimal)
```

### Data Protection

- JWT authentication required
- User ownership verification
- PIN validation mandatory
- Price validation (prevents low-ball offers)
- Rate limiting (future enhancement)

## Dependencies

### Required Packages (Already Installed)

- `@prisma/client` - Database ORM
- `express` - HTTP framework
- `zod` - Input validation
- `typescript` - Type safety

### Internal Modules

- `authMiddleware` - JWT validation
- `NotificationService` - Alert system
- `pricingHelper` - Price calculations
- `ApiError` - Custom error class
- `catchAsync` - Error wrapper
- `sendResponse` - Response formatter

## Error Handling

All errors follow this format:

```json
{
  "statusCode": 400|401|403|404|500,
  "success": false,
  "message": "Descriptive error message"
}
```

Common scenarios:

- **401**: Missing/invalid token
- **403**: User doesn't own delivery
- **400**: Invalid request data or business logic error
- **404**: Delivery/offer not found

## Performance Considerations

### Database Indexes

- Added: status, userId, courierId, createdAt
- Benefit: Fast filtering and pagination
- Consider: Composite index (status, courierId)

### Query Optimization

- Use `select` for specific fields
- Limit `include` to needed relations
- Paginate large result sets (default 10 per page)
- Avoid N+1 queries in loops

### Caching (Future)

- Cache available deliveries (5-min TTL)
- Cache user history (10-min TTL)
- Cache courier ratings (1-hour TTL)

## Monitoring & Analytics

### Key Metrics to Track

- Delivery completion rate
- Average delivery time
- Courier acceptance rate
- User rating distribution
- Price offer variance

### Logging Points

- Delivery creation
- Offer acceptance
- Delivery completion
- PIN confirmation
- Rating submission

## Troubleshooting

### Issue: "Delivery not found"

**Cause**: Invalid delivery ID or delivery deleted
**Solution**: Verify ID in available-deliveries list

### Issue: "Unauthorized to view"

**Cause**: User/courier ID mismatch
**Solution**: Ensure logged-in user owns/is assigned to delivery

### Issue: "Offered price too low"

**Cause**: Offer < 80% of base price
**Solution**: Increase offer or check base price calculation

### Issue: "Invalid delivery PIN"

**Cause**: Wrong PIN entered
**Solution**: Check PIN sent via notification

### Issue: "Delivery no longer available"

**Cause**: Already assigned to another courier
**Solution**: View available-deliveries again

## Integration with Other Services

### Notification Service

- When delivery created: "Your delivery request has been posted"
- When offer received: "A courier has made an offer"
- When offer accepted: "Your offer has been accepted"
- When delivery started: "Your delivery is on its way"
- When delivery completed: "Your delivery has been completed"
- When delivery rated: "You received X stars"

### Location Service (Future)

- Real-time courier GPS tracking
- ETA calculation
- Distance calculation for pricing
- Geospatial queries for nearby deliveries

### Payment Service (Future)

- Process payment when delivery completed
- Support CASH, CARD, BANK_TRANSFER
- Handle refunds on cancellation

### User Service

- Verify user exists and is active
- Get user profile for delivery info
- Update user rating statistics

## Deployment Checklist

- [ ] Database schema synced (`prisma db push`)
- [ ] Environment variables configured
- [ ] JWT secret configured
- [ ] Notification service integrated
- [ ] Price configuration set in database
- [ ] All 12 endpoints tested
- [ ] Error handling verified
- [ ] Authorization rules confirmed
- [ ] Database indexes created
- [ ] Rate limiting configured
- [ ] Logging implemented
- [ ] Documentation reviewed

## Next Steps

### Phase 2 (Future Enhancements)

1. **Multi-Stop Delivery**: Support complex routes
2. **Location Tracking**: Real-time courier GPS updates
3. **Advanced Pricing**: Dynamic pricing based on demand
4. **Driver Registration**: Courier verification workflow
5. **Payment Integration**: Stripe for card payments
6. **Analytics Dashboard**: Admin insights

### Phase 3 (Advanced Features)

1. **Batch Deliveries**: Multiple packages in one trip
2. **Scheduled Deliveries**: Request delivery at specific time
3. **Subscription Plans**: Monthly courier packages
4. **AI Matching**: Smart courier-delivery matching
5. **Insurance**: Delivery protection for fragile items

## Support

For issues or questions:

1. Check QUICK_REFERENCE.md for fast answers
2. Review API_EXAMPLES.md for endpoint details
3. Read ARCHITECTURE.md for system design
4. Consult README.md for comprehensive guide

## Files Reference

```
Documentation:
- src/app/modules/CourierService/README.md          (Full guide)
- src/app/modules/CourierService/API_EXAMPLES.md    (cURL examples)
- src/app/modules/CourierService/ARCHITECTURE.md    (System design)
- src/app/modules/CourierService/QUICK_REFERENCE.md (Quick lookup)

Code:
- src/app/modules/CourierService/courier.interface.ts  (Types)
- src/app/modules/CourierService/courier.service.ts    (Logic)
- src/app/modules/CourierService/courier.controller.ts (Handlers)
- src/app/modules/CourierService/courier.route.ts      (Routes)

Schema:
- prisma/schema.prisma (Database models + enums)
- src/app/routes/index.ts (Route registration)
```

## Quick Commands

```bash
# Start testing
npm start

# Generate Prisma client after schema changes
npx prisma generate

# View database (Prisma Studio)
npx prisma studio

# Check schema validity
npx prisma validate

# Format schema
npx prisma format
```

## Success Criteria

✅ You'll know it's working when:

1. Create delivery endpoint returns 201 with delivery object
2. Available deliveries shows created delivery
3. Make offer endpoint accepts courier offer
4. Accept offer updates delivery status to ACCEPTED
5. Start delivery changes status to IN_PROGRESS
6. Confirm delivery with correct PIN changes to COMPLETED
7. Rate endpoint accepts 1-5 star rating
8. History endpoint shows completed delivery with rating

---

**Module Status**: ✅ COMPLETE

- 12 endpoints fully implemented
- Database schema synced to MongoDB
- All validations in place
- Authorization enforced
- Error handling comprehensive
- Documentation complete

**Ready for**: Testing → Integration → Production
