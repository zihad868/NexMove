# Ride Real-Time & REST Cheat Sheet

Quick map of what happens when a ride is created, and what drivers/users should listen to or emit.

> ⚠️ Socket.IO has been removed. Use FCM push + REST/polling for real-time delivery. The content below is deprecated and kept only for historical reference.

## Socket Events

Scoping: after `identify` the socket joins `user:{id}` (private) and `{role}s` (broadcast). `ride:request` is emitted to `user:{driverId}` only, so each driver receives only their targeted requests.

### Driver – listen

- `ride:request` → { rideId, pickup, destination, offeredPrice, basePriceGenerated, paymentMethod, user: { id, name, phoneNumber? } }
- `ride:offer:accepted` → { rideId, finalPrice }
- `ride:cancelled` → { rideId, reason? }
- `ride:status:update` → { rideId, status, driverId?, userId? }
- `notification` → persisted notifications (types: RIDE_REQUESTED, OFFER_RECEIVED, OFFER_ACCEPTED, RIDE_STARTED, RIDE_COMPLETED, RIDE_CANCELLED, etc.)

### Driver – emit

- `driver:counter-offer` → { rideId, offeredPrice, message? }
- `driver:accept-ride` → { rideId }
- `driver:start-ride` → { rideId }
- `driver:complete-ride` → { rideId }
- `driver:reject-ride` → { rideId, reason? }
- `driver:location:update` → { lat, lng, status? }

### User – listen

- `ride:offer` → { rideId, offerId, price, driver: { id, name, phoneNumber? } }
- `ride:accepted` → { rideId, driver: { id, name, phoneNumber? }, finalPrice }
- `ride:status:update` → { rideId, status, driverLocation? }
- `ride:driver-location` (if streamed) → { rideId, lat, lng }
- `notification` → persisted notifications (same types as above)

### User – emit (optional, if using sockets for offer acceptance)

- `user:accept-offer` → { rideId, offerId }

## REST Endpoints

### User

- `POST /rides` – create ride (pickup/destination/stops, offeredPrice?, paymentMethod: CASH|CARD|BANK_TRANSFER)
- `GET /rides/user` – list user rides
- `POST /rides/:id/accept-offer` – accept driver counter-offer
- `PATCH /rides/:id/cancel` – cancel ride
- `GET /admin/pricing/quote` – get base price estimate

### Driver

- `GET /rides/available` – list nearby rides
- `POST /rides/:id/accept` – accept at original price
- `POST /rides/:id/counter-offer` – send counter-offer
- `PATCH /rides/:id/start` – mark ride started
- `PATCH /rides/:id/complete` – mark ride completed
- `PATCH /rides/:id/reject` – reject ride
- `GET /rides/driver` – list driver rides
- `POST /locations/update` – update location (feeds Redis GEO)
- `POST /locations/online` / `POST /locations/offline` – go online/offline

### Admin

- `PATCH /rides/:id/status` – override status
- `GET /admin/pricing` – get pricing config
- `PATCH /admin/pricing` – update pricing config

## Lifecycle Summary

1. User creates ride (REST). Server computes base price, stores ride, finds nearby drivers from Redis GEO, emits `ride:request` to them, and stores notifications.
2. Driver responds (accept or counter-offer). User is notified via `ride:offer` or `ride:accepted` plus status update.
3. User may accept counter-offer (REST or socket), notifying driver via `ride:offer:accepted` and status update.
4. Driver starts/completes; user sees `ride:status:update` and optional location stream.
5. Any cancellation emits `ride:cancelled` and status updates to both.
