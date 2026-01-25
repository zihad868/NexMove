# 🚚 Freight Service - Quick Reference

## 📦 Enums

### FreightVehicleSize

```typescript
SMALL_TRUCK // 2x multiplier
VAN // 2.5x multiplier
BOX_TRUCK // 3x multiplier
```

### FreightStatus

```typescript
PENDING // Awaiting driver offers
NEGOTIATING // (Reserved for future)
ACCEPTED // Driver assigned
IN_PROGRESS // Delivery started
COMPLETED // Delivery confirmed
CANCELLED // Request cancelled
```

---

## 🎯 Core Interfaces

### ICreateFreightRequest

```typescript
{
  userId: string
  vehicleSize: FreightVehicleSize
  paymentMethod: PaymentMethod
  pickupLat: number
  pickupLng: number
  pickupAddress?: string
  destinationLat: number
  destinationLng: number
  destinationAddress?: string
  offeredPrice?: number
  autoAcceptEnabled?: boolean
  autoAcceptPrice?: number
  cargoDescription?: string
  cargoPhotos?: string[]
  loadersRequired?: number
  specialInstructions?: string
  scheduledAt?: Date | string
}
```

### IMakeFreightOfferRequest

```typescript
{
  freightId: string
  driverId: string
  offeredPrice: number
  estimatedTimeMin?: number
  message?: string
}
```

---

## 🔗 API Routes

### User Routes

| Method | Endpoint                       | Description            |
| ------ | ------------------------------ | ---------------------- |
| POST   | `/freight/create-request`      | Create freight request |
| POST   | `/freight/accept-offer`        | Accept driver offer    |
| GET    | `/freight/:freightId`          | Get freight details    |
| POST   | `/freight/:freightId/rate`     | Rate completed freight |
| PATCH  | `/freight/:freightId/cancel`   | Cancel freight         |
| GET    | `/freight/:freightId/tracking` | Track freight          |
| GET    | `/freight/history/user`        | Get user history       |

### Driver Routes

| Method | Endpoint                      | Description            |
| ------ | ----------------------------- | ---------------------- |
| GET    | `/freight/available`          | View available freight |
| POST   | `/freight/make-offer`         | Make offer on freight  |
| POST   | `/freight/:freightId/start`   | Start freight delivery |
| POST   | `/freight/:freightId/confirm` | Confirm with PIN       |
| GET    | `/freight/active/driver`      | Get active freight     |

---

## 💰 Pricing Logic

```typescript
basePrice = calculateDistancePrice(pickup, destination)
vehicleMultiplier = {
  SMALL_TRUCK: 2.0,
  VAN: 2.5,
  BOX_TRUCK: 3.0,
}
adjustedPrice = basePrice * vehicleMultiplier
```

---

## 🔄 Status Flow

```
PENDING → ACCEPTED → IN_PROGRESS → COMPLETED
   ↓                     ↓
CANCELLED           CANCELLED
```

---

## 📝 Quick Code Snippets

### Create Freight (User)

```typescript
const freight = await FreightService.createFreight({
  userId: "user_id",
  vehicleSize: "VAN",
  paymentMethod: "CASH",
  pickupLat: 9.082,
  pickupLng: 8.6753,
  destinationLat: 9.1234,
  destinationLng: 8.7654,
  cargoDescription: "Furniture",
  loadersRequired: 2,
})
```

### Make Offer (Driver)

```typescript
const offer = await FreightService.makeOffer({
  freightId: "freight_id",
  driverId: "driver_id",
  offeredPrice: 14500,
  estimatedTimeMin: 120,
})
```

### Confirm Delivery (Driver)

```typescript
const completed = await FreightService.confirmDelivery({
  freightId: "freight_id",
  driverId: "driver_id",
  pin: "5555",
})
```

---

## 🔍 Database Queries

### Find Available Freight

```typescript
const freight = await prisma.freightDelivery.findMany({
  where: {
    status: "PENDING",
    driverId: null,
  },
  orderBy: { createdAt: "desc" },
})
```

### Find User's Freight History

```typescript
const history = await prisma.freightDelivery.findMany({
  where: { userId },
  include: {
    driver: true,
    rating: true,
  },
  orderBy: { createdAt: "desc" },
})
```

---

## ⚡ Key Features

- ✅ Multi-vehicle support (3 types)
- ✅ Offer/bidding system
- ✅ PIN-based confirmation
- ✅ Cargo photo uploads
- ✅ Loaders specification
- ✅ Scheduled pickups
- ✅ Real-time tracking
- ✅ Multi-stop support
- ✅ Rating with tags
- ✅ Push notifications

---

## 🚧 TODO

- [ ] Wallet integration (driver payout)
- [ ] Admin commission allocation
- [ ] Photo proof of delivery
- [ ] Electronic signature
- [ ] In-app chat
- [ ] Cargo insurance

---

**Quick Tip**: Always validate PIN before marking as COMPLETED!
