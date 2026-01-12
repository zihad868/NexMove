# Ride-Sharing System Flow

This document explains the end-to-end flow from a user requesting a ride to drop-off, including negotiation, driver acceptance, real-time updates, stops, completion/cancellation, and notifications via REST, Socket.IO, and SSE.

---

## 0) Prerequisites & Identities

- **Auth**: User/Driver auth via JWT. Token is required for protected routes.
- **Socket identify**: After connecting, clients emit `identify` with `{ userId, role: "user" | "driver" }` to join rooms:
  - User room: `user:{userId}` for notifications
  - Role room: `users` or `drivers`
  - Ride room: joined on demand via `watch-ride` → `ride:{rideId}`

---

## 1) User Requests a Ride

- **REST**: `POST /api/v1/rides`
- **Payload**: `{ userId, pickup {lat,lng,address}, destination {lat,lng,address}, stops?: [{lat,lng,address}], offeredPrice }`
- **DB**: Creates `Ride` with `status = PENDING`. Optional `RideStop[]` created with `sequence` and `PENDING`.
- **Nearby drivers**: Query Redis `drivers:live` geo set within ~7km of pickup.
- **Notifications**:
  - For each nearby driver: `RIDE_REQUESTED` via DB + Redis + Socket.IO → room `user:{driverId}`.
- **Realtime (Socket.IO)**: Drivers listening on `notification` receive ride details.

---

## 2) Drivers Discover Available Rides

- **REST**: `GET /api/v1/rides/available/:driverId`
- **Redis**: Driver location required in `driver:{driverId}` (set via location updates).
- **Logic**: Filters rides with `status in [PENDING, NEGOTIATING]` and `driverId == null`, then distance ≤ 10km.
- **Response**: List with computed `distance` and latest offer by this driver if exists.

---

## 3) Negotiation (Counter Offers)

- **Driver → User**: `POST /api/v1/rides/:rideId/offers` with `{ driverId, offeredPrice, message }`
- **DB**: Creates `RideOffer` as `PENDING`. Sets `Ride.status = NEGOTIATING`.
- **Notifications**:
  - User gets `OFFER_RECEIVED` via DB + Redis + Socket.IO `notification`.
- **Socket Events** (optional UX hints):
  - Driver emits `driver-preparing-offer` → server emits `driver-interested` to `ride:{rideId}`.

---

## 4) Accepting an Offer

- **User accepts a specific offer**: `POST /api/v1/rides/:rideId/offers/:offerId/accept` with `{ userId }`
- **DB (transaction)**:
  - Marks the selected `RideOffer.status = ACCEPTED`
  - Rejects other `PENDING` offers
  - Updates `Ride.driverId = offer.driverId`, `Ride.finalPrice = offer.offeredPrice`, `Ride.status = ACCEPTED`
- **Notifications**:
  - Driver: `OFFER_ACCEPTED` ("User accepted your offer")
  - User: `DRIVER_LOCATION_UPDATE` payload with the driver’s last known location (if available)
- **Realtime**:
  - Clients can join `watch-ride` to stream location.

### Alternative: Driver Accepts Directly

- **Driver accepts original price**: `POST /api/v1/rides/:rideId/accept` with `{ driverId }`
- **DB**: Assigns driver, sets `finalPrice = offeredPrice`, `status = ACCEPTED`, rejects other `PENDING` offers.
- **Notifications**: Driver gets `OFFER_ACCEPTED`.

---

## 5) Driver On The Way & Location Streaming

- **Driver location updates (Socket.IO)**: Emit `driver-location` `{ driverId, rideId, lat, lng }`
  - Server updates Redis `driver:{driverId}` hash + `drivers:live` geo set
  - Server broadcasts `location-update` to room `ride:{rideId}`
- **User subscribes**:
  - Emit `watch-ride` `{ rideId }` → server confirms `watching-ride`
  - Listen on `location-update`
- **Notifications**:
  - Optional flows: `DRIVER_ON_THE_WAY`, `DRIVER_ARRIVED` (from service triggers)

---

## 6) Pickup and Ride Start

- **REST**: `PATCH /api/v1/rides/:rideId/status` with `{ status: IN_PROGRESS, requesterId }`
- **DB**: Sets `Ride.startedAt = now`, `status = IN_PROGRESS`.
- **Notifications**: User gets `RIDE_STARTED` (includes `driverName`, `estimatedDuration`).
- **Realtime**: Continue streaming `location-update` during the trip.

---

## 7) Stops (Optional)

- **Socket**: Driver emits `stop-reached` `{ rideId, stopNumber, stopAddress }`
- **Server**: Emits `stop-updated` to `ride:{rideId}` with `{ stopNumber, status: "ARRIVED" }`.
- **Notifications**: Both parties receive `STOP_REACHED` (service-level notifications).

---

## 8) Drop-off and Completion

- **REST**: `PATCH /api/v1/rides/:rideId/status` with `{ status: COMPLETED, requesterId }`
- **DB**: Sets `Ride.completedAt = now`.
- **Notifications**:
  - Driver: `RIDE_COMPLETED` (earnings summary)
  - User: `RIDE_COMPLETED` (final price breakdown)
- **Socket**: Server may emit `ride-status-update` with `COMPLETED` to both rooms.

---

## 9) Cancellation (Either Side)

- **REST**: `PATCH /api/v1/rides/:rideId/status` with `{ status: CANCELLED, requesterId }`
- **DB**: Sets `Ride.cancelledAt = now`, `cancelReason`.
- **Notifications**:
  - Both parties: `RIDE_CANCELLED` with `cancelledBy` and `reason`.
- **Socket**: Server may emit `ride-status-update` with `CANCELLED`.

---

## Notifications Overview

- **Persistence**: All notifications saved in DB (`Notification`).
- **Real-time delivery**:
  - Redis pub/sub channels: `user:{id}:notifications` and `ride:{id}:location`
  - Socket.IO: emits `notification` to `user:{id}` room; `location-update` to `ride:{id}` room.
- **SSE (fallback)**: `GET /api/v1/notifications/stream` keeps HTTP connection open and streams notifications.
- **REST utilities**:
  - `GET /api/v1/notifications/user/:userId?limit=&skip=&read=`
  - `GET /api/v1/notifications/unread`
  - `PATCH /api/v1/notifications/:notificationId/read`
  - `PATCH /api/v1/notifications/read-all`

### Notification Types (examples)

- `RIDE_REQUESTED`, `OFFER_RECEIVED`, `OFFER_ACCEPTED`, `COUNTER_OFFER_ACCEPTED`, `OFFER_REJECTED`
- `DRIVER_ON_THE_WAY`, `DRIVER_ARRIVED`, `RIDE_STARTED`, `STOP_REACHED`, `RIDE_COMPLETED`, `RIDE_CANCELLED`

---

## Socket.IO Events Summary

- Client → Server:
  - `identify` `{ userId, role }`
  - `watch-ride` `{ rideId }`
  - `unwatch-ride` `{ rideId }`
  - `driver-location` `{ driverId, rideId, lat, lng }`
  - `mark-notification-read` `{ notificationId }`, `mark-all-read`
  - Optional: `driver-preparing-offer`, `offer-made`, `stop-reached`
- Server → Client:
  - `notification` (various types)
  - `location-update` `{ driverId, lat, lng, timestamp }`
  - `ride-status-update` `{ rideId, status }`
  - `watching-ride`, `location-acked`, `driver-interested`, `new-offer`, `stop-updated`

---

## Data Stores Touched

- **Prisma/MongoDB**: `Ride`, `RideOffer`, `RideStop`, `Notification`, `User`, `Driver`
- **Redis**: `driver:{driverId}` (hash), `drivers:live` (geo set), pub/sub channels.

---

## Quick Try-It Instructions

1. Start dev server:

```bash
npm run dev
```

2. Connect a Socket.IO client and identify:

```js
const socket = io("http://localhost:5000", { transports: ["websocket"] })
socket.emit("identify", { userId: "<uid>", role: "user" })
socket.on("notification", (n) => console.log("NOTIF", n))
```

3. Stream a ride’s location:

```js
socket.emit("watch-ride", { rideId: "<rid>" })
socket.on("location-update", (loc) => console.log("LOC", loc))
```

4. SSE notifications:

```js
const es = new EventSource(
  "http://localhost:5000/api/v1/notifications/stream",
  { withCredentials: true }
)
es.onmessage = (e) => console.log("SSE", JSON.parse(e.data))
```

---

## Status Transitions (Typical)

- `PENDING` → `NEGOTIATING` (upon first offer)
- `NEGOTIATING` → `ACCEPTED` (offer accepted or driver accepts original price)
- `ACCEPTED` → `IN_PROGRESS` (pickup, ride starts)
- `IN_PROGRESS` → `COMPLETED` (drop-off)
- Any → `CANCELLED` (either party)

---

## Error Handling Highlights

- Driver must update live location before searching for rides.
- Offer acceptance rejects all other `PENDING` offers.
- Authorization checks for viewing/updating ride details.
- Notifications are best-effort; failures don’t block core operations.
