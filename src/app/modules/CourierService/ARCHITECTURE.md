# Courier Service - Architecture Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    COURIER SERVICE MODULE                    │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                      ROUTE LAYER                             │
│              (courier.route.ts - Express Routes)             │
└────────────────┬────────────────────────────────────────────┘
                 │
         ┌───────┴────────┬─────────────┬──────────────┐
         │                │             │              │
    ┌────┴─────┐   ┌─────┴───┐   ┌────┴────┐   ┌─────┴────┐
    │  POST     │   │  GET    │   │  PATCH  │   │  Other   │
    │  Endpoints│   │Endpoints│   │Endpoints│   │ Endpoints│
    └────┬─────┘   └─────┬───┘   └────┬────┘   └─────┬────┘
         │               │             │              │
┌────────┴──────────┬────┴─────────┬──┴──────────┬───┴────────┐
│                   │              │             │            │
┌──────────────────────────────────────────────────────────────┐
│               VALIDATION LAYER (Zod Schemas)                  │
│  - createDeliverySchema                                       │
│  - makeOfferSchema                                            │
│  - confirmDeliverySchema                                      │
│  - rateDeliverySchema                                         │
└────────────┬──────────────────────────────────────────────────┘
             │
┌────────────┴──────────────────────────────────────────────────┐
│            CONTROLLER LAYER (courier.controller.ts)           │
│                                                                │
│  ┌──────────────────────────────────────────────────────┐    │
│  │ CourierController Methods:                           │    │
│  │ - createDelivery()                                   │    │
│  │ - getAvailableDeliveries()                           │    │
│  │ - makeOffer()                                        │    │
│  │ - acceptOffer()                                      │    │
│  │ - getDeliveryDetails()                               │    │
│  │ - confirmDelivery()                                  │    │
│  │ - rateDelivery()                                     │    │
│  │ - getDeliveryTracking()                              │    │
│  │ - cancelDelivery()                                   │    │
│  │ - startDelivery()                                    │    │
│  │ - getUserDeliveryHistory()                           │    │
│  │ - getCourierActiveDeliveries()                       │    │
│  └──────────────────────────────────────────────────────┘    │
└────────────┬──────────────────────────────────────────────────┘
             │
┌────────────┴──────────────────────────────────────────────────┐
│             SERVICE LAYER (courier.service.ts)                │
│                                                                │
│  ┌──────────────────────────────────────────────────────┐    │
│  │ CourierService Methods:                              │    │
│  │ - createDelivery()                                   │    │
│  │ - getAvailableDeliveries()                           │    │
│  │ - makeOffer()                                        │    │
│  │ - acceptOffer()                                      │    │
│  │ - getDeliveryDetails()                               │    │
│  │ - confirmDelivery()                                  │    │
│  │ - rateDelivery()                                     │    │
│  │ - getDeliveryTracking()                              │    │
│  │ - cancelDelivery()                                   │    │
│  │ - startDelivery()                                    │    │
│  │ - getUserDeliveryHistory()                           │    │
│  │ - getCourierActiveDeliveries()                       │    │
│  └──────────────────────────────────────────────────────┘    │
│                                                                │
│  Business Logic:                                              │
│  - Price calculation with vehicle multipliers                │
│  - Authorization checks                                       │
│  - Status validation                                          │
│  - PIN generation (4-digit)                                   │
│  - Offer validation                                           │
│  - Notification triggers                                      │
└────────────┬──────────────────────────────────────────────────┘
             │
             ├─────────────────────────────────────────────┐
             │                                             │
    ┌────────┴──────────────┐             ┌───────────────┴─────┐
    │   PRISMA CLIENT       │             │ SERVICES/HELPERS    │
    │   (Database Access)   │             │                     │
    │                       │             │ - PricingHelper     │
    │ Models:               │             │ - NotificationSvc   │
    │ - CourierDelivery     │             │ - AuthMiddleware    │
    │ - CourierOffer        │             │ - ErrorHandler      │
    │ - DeliveryStop        │             └─────────────────────┘
    │ - DeliveryRating      │
    │ - User (relations)    │
    │ - Driver (relations)  │
    └───────┬────────────────┘
            │
    ┌───────┴────────────────┐
    │   MONGODB COLLECTIONS  │
    │                        │
    │ - CourierDeliveries    │
    │ - CourierOffers        │
    │ - DeliveryStops        │
    │ - DeliveryRatings      │
    └────────────────────────┘
```

## Data Flow - Complete Delivery Lifecycle

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. USER CREATES DELIVERY REQUEST                                │
│    POST /api/v1/courier/create-request                          │
│    Creates CourierDelivery with status: PENDING                 │
│    PIN auto-generated, no courier assigned yet                  │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────┴──────────────────────────────────────┐
│ 2. COURIER VIEWS AVAILABLE DELIVERIES                           │
│    GET /api/v1/courier/available-deliveries                     │
│    Filters: status=PENDING, courierId=null                      │
│    Returns list of available opportunities                      │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────┴──────────────────────────────────────┐
│ 3. COURIER MAKES OFFERS                                         │
│    POST /api/v1/courier/make-offer                              │
│    Creates CourierOffer with status: PENDING                    │
│    Can have multiple offers per delivery                        │
│    Notification sent to user                                    │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────┴──────────────────────────────────────┐
│ 4. USER ACCEPTS BEST OFFER                                      │
│    POST /api/v1/courier/accept-offer                            │
│    Updates CourierDelivery.status = ACCEPTED                    │
│    Assigns courier to delivery                                  │
│    Sets finalPrice                                              │
│    Other offers auto-rejected                                   │
│    Notification sent to accepted courier                        │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────┴──────────────────────────────────────┐
│ 5. COURIER STARTS DELIVERY                                      │
│    POST /api/v1/courier/{deliveryId}/start                      │
│    Updates CourierDelivery.status = IN_PROGRESS                 │
│    Sets startedAt timestamp                                     │
│    Notification sent to user                                    │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────┴──────────────────────────────────────┐
│ 6. REAL-TIME TRACKING                                           │
│    GET /api/v1/courier/{deliveryId}/tracking                    │
│    Courier location updated via location service                │
│    ETA calculated based on distance and stops                   │
│    Available for both user and courier                          │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────┴──────────────────────────────────────┐
│ 7. COURIER CONFIRMS DELIVERY WITH PIN                           │
│    POST /api/v1/courier/{deliveryId}/confirm                    │
│    Validates 4-digit PIN                                        │
│    Updates CourierDelivery.status = COMPLETED                   │
│    Sets completedAt timestamp                                   │
│    Notification sent to user                                    │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────┴──────────────────────────────────────┐
│ 8. USER RATES DELIVERY                                          │
│    POST /api/v1/courier/{deliveryId}/rate                       │
│    Creates DeliveryRating (1-5 stars)                           │
│    Optional feedback text                                       │
│    Updates courier average rating                               │
│    Notification sent to courier                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Key Components

### 1. Route Layer (courier.route.ts)

- Express route definitions
- Zod validation schemas
- Auth middleware integration
- 11 endpoints mapped to controllers

### 2. Controller Layer (courier.controller.ts)

- HTTP request/response handling
- Input validation delegation
- Error handling with catchAsync
- Response formatting with sendResponse

### 3. Service Layer (courier.service.ts)

- Core business logic
- Database operations via Prisma
- Authorization verification
- Notification triggers
- Price calculations
- Helper functions

### 4. Database Models (Prisma Schema)

- **CourierDelivery**: Main delivery record
- **CourierOffer**: Courier bids on deliveries
- **DeliveryStop**: Intermediate stops (future use)
- **DeliveryRating**: User feedback on couriers
- Relationships with User and Driver models

### 5. Interfaces (courier.interface.ts)

- TypeScript type definitions
- Request/Response DTOs
- Ensures type safety

## Price Calculation Flow

```
User Creates Delivery
      │
      ↓
Calculate Distance (pickup to destination)
      │
      ↓
Apply Base Pricing Formula:
  base_price = base_fare + (distance_km × per_km_rate) + (time_min × per_minute_rate)
      │
      ↓
Apply Vehicle Type Multiplier:
  - MOTORCYCLE: 1.0x
  - CAR: 1.3x
  - VAN: 1.5x
      │
      ↓
Final Base Price = base_price × vehicle_multiplier
      │
      ↓
User Can:
  - Accept base price OR
  - Set custom offered price
      │
      ↓
Couriers View Offers
      │
      ↓
User Accepts Best Offer → finalPrice Set
```

## Authorization Flow

```
Routes Layer
      │
      ├─→ authMiddleware()
      │   ├─ Validates JWT token
      │   ├─ Extracts user info
      │   └─ Sets req.user context
      │
Service Layer
      │
      ├─→ userId/courierId Verification
      │   ├─ Check user owns delivery
      │   ├─ Check courier is assigned
      │   └─ Prevent unauthorized access
      │
      └─→ Status Validation
          ├─ Delivery must be PENDING for offers
          ├─ Delivery must be ACCEPTED to start
          └─ Delivery must be IN_PROGRESS to confirm
```

## Status State Machine

```
Delivery Status States:
└── PENDING
    ├─→ ACCEPTED (offer accepted)
    │   ├─→ IN_PROGRESS (courier starts)
    │   │   └─→ COMPLETED (delivered + PIN confirmed)
    │   └─→ CANCELLED (user cancels)
    └─→ CANCELLED (user cancels while PENDING)

Offer Status States:
└── PENDING (awaiting user response)
    ├─→ ACCEPTED (user accepts)
    └─→ REJECTED (other offer accepted or user rejects)
```

## Integration Points

### 1. Notification Service

```javascript
// When delivery created
await NotificationService.sendNotification({
  receiverId: userId,
  title: "Delivery Created",
  body: "Your delivery request has been posted",
})

// When offer received
await NotificationService.sendNotification({
  receiverId: userId,
  title: "New Delivery Offer",
  body: `Courier offered ₦${price}`,
})

// When offer accepted
await NotificationService.sendNotification({
  receiverId: courierId,
  title: "Offer Accepted",
  body: "Your offer has been accepted!",
})
```

### 2. Location Service (Future)

```javascript
// Track courier real-time location
locationService.updateCourierLocation(courierId, lat, lng)

// Calculate ETA based on current position
const eta = locationService.calculateETA(
  courierLat,
  courierLng,
  destinationLat,
  destinationLng,
)
```

### 3. Payment Service (Future)

```javascript
// Process payment when delivery completed
await paymentService.processDeliveryPayment({
  deliveryId,
  amount: finalPrice,
  paymentMethod,
  userId,
  courierId,
})
```

### 4. Rating Service (Future)

```javascript
// Update courier rating statistics
await ratingService.updateCourierRating(courierId, rating, deliveryId)
```

## Performance Optimizations

### 1. Database Indexing Strategy

```prisma
// Add indexes to schema.prisma
model CourierDelivery {
  @@index([status])           // Fast filtering by status
  @@index([userId])           // User deliveries lookup
  @@index([courierId])        // Courier deliveries lookup
  @@index([createdAt])        // Pagination
  @@index([status, courierId]) // Complex queries
}
```

### 2. Query Optimization

- Use `include` strategically to avoid N+1
- Select only needed fields in projections
- Batch queries when possible
- Use pagination for large result sets

### 3. Caching Strategy (Future)

- Cache available deliveries (5-min TTL)
- Cache user delivery history (10-min TTL)
- Cache courier ratings (1-hour TTL)
- Invalidate on relevant updates

## Security Measures

1. **Authorization**
   - User can only cancel own deliveries
   - Courier can only confirm own deliveries
   - PIN verification prevents unauthorized delivery

2. **Data Validation**
   - Offered price must be >= 80% of base price
   - PIN is exactly 4 digits
   - Rating between 1-5
   - Cannot rate unfinished deliveries

3. **Injection Prevention**
   - Prisma prevents SQL injection
   - Zod schema validation on all inputs
   - Strict type checking with TypeScript

## Error Handling Strategy

```
Controller Layer
      │
      ├─→ catchAsync wrapper
      │   └─ Catches all thrown errors
      │
Service Layer
      │
      ├─→ Throws ApiError with specific codes
      │   ├─ 400: Invalid request data
      │   ├─ 401: Authentication required
      │   ├─ 403: Authorization failed
      │   ├─ 404: Resource not found
      │   └─ 500: Server error
      │
Error Handler Middleware
      │
      └─→ Formats error response
          └─ Returns JSON with statusCode and message
```

## Scalability Considerations

1. **Database Sharding** (Future)
   - Shard by userId for distributed storage
   - Geospatial sharding for location-based queries

2. **Caching Layer** (Future)
   - Redis for available deliveries cache
   - Courier location updates via Redis

3. **Message Queue** (Future)
   - BullMQ for async notifications
   - Delayed delivery cancellation jobs

4. **Microservices** (Future)
   - Separate payment service
   - Separate notification service
   - Separate location tracking service

## Related Services Integration

- **Authentication**: Validates user/courier tokens
- **Authorization**: Checks role-based permissions
- **Notification**: Sends real-time alerts
- **Location**: Tracks courier position
- **Payment**: Processes delivery payments
- **User Management**: User profile and preferences
- **Driver Registration**: Courier verification status
