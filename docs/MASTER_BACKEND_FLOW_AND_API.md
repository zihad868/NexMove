# HDPRO4 Backend - Complete API & Flow Documentation

> **সম্পূর্ণ বাংলায় ব্যাখ্যা সহ** - Complete Bangla explanation included

## Table of Contents
1. [System Overview](#system-overview)
2. [Technology Stack](#technology-stack)
3. [Database Schema](#database-schema)
4. [Authentication System](#authentication-system)
5. [REST API Endpoints](#rest-api-endpoints)
6. [Socket.IO Events](#socketio-events)
7. [Complete User Journey](#complete-user-journey)
8. [Complete Driver Journey](#complete-driver-journey)
9. [Ride Lifecycle & Flow](#ride-lifecycle--flow)
10. [Location Tracking System](#location-tracking-system)
11. [Notification System](#notification-system)
12. [Pricing System](#pricing-system)
13. [Background Jobs & Queue System](#background-jobs--queue-system)
14. [Redis Data Structure](#redis-data-structure)

---

## System Overview

**HDPRO4 Backend** হলো একটি ride-sharing/ride-hailing platform এর backend API যেখানে:
- **Users** ride request করতে পারে
- **Drivers** nearby ride খুঁজে পায় এবং accept করতে পারে
- Real-time location tracking
- Price negotiation system
- FCM-based push notifications
- Auto-accept functionality
- Ride timeout mechanism

### Base API URL
```
http://localhost:5000/api/v1
```

### Server Entry Points
- **Server**: `src/server.ts`
- **App Config**: `src/app.ts`
- **Socket Server**: `src/socket.ts`

---

## 2) High-Level Architecture

Core components:
- API layer: module routes -> controllers -> services
- Data layer: Prisma models in `prisma/schema.prisma`
- Realtime layer: `src/socket.ts` + Redis-backed location state
- Notification layer: FCM via `firebase-admin` + `Notifications` collection
- Queue layer: ride timeout queue + worker (`src/queues/rideQueue.ts`, `src/workers/rideTimeoutWorker.ts`)

Important storage responsibilities:
- MongoDB: Users, Drivers, Rides, Offers, Stops, Notifications, Pricing config
- Redis:
  - Driver live coordinates (`drivers:live`)
  - Driver hash state (`driver:{driverId}`)
  - Pub/sub channels for ride-location events

---

## 3) Authentication and Authorization

Auth middleware:
- `src/app/middlewares/auth.ts`

Behavior:
- Reads token from `Authorization` header as raw token string
- Verifies JWT
- Loads user from DB and blocks if status is `BLOCKED`
- Optionally enforces allowed roles

Roles in system:
- `USER`
- `DRIVER`
- `ADMIN`
- `SUPER_ADMIN`

---

## 4) Complete API Catalog

## 4.1 Auth Module (`/auth`)

Public:
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/forgot-password`
- `POST /api/v1/auth/reset-password`
- `POST /api/v1/auth/verify-forgot-password`
- `POST /api/v1/auth/send-otp`

Protected:
- `GET /api/v1/auth/profile` (any authenticated user)
- `PUT /api/v1/auth/change-password` (any authenticated user)

Core features:
- JWT login
- OTP send/verify (for registration/forgot password flows)
- Password reset lifecycle
- Profile fetch/change-password

---

## 4.2 User Module (`/users`)

Public:
- `POST /api/v1/users/register`
- `POST /api/v1/users/verify-otp`

Protected:
- `GET /api/v1/users` (ADMIN, SUPER_ADMIN)
- `PUT /api/v1/users/profile` (authenticated user)
- `PUT /api/v1/users/:id` (ADMIN, SUPER_ADMIN)

Core features:
- User registration (with OTP verification)
- User listing with pagination
- Profile update
- Admin role/status update capability

---

## 4.3 Driver Module (`/drivers`)

Endpoints:
- `POST /api/v1/drivers/create` (currently no auth guard)
- `GET /api/v1/drivers` (ADMIN, SUPER_ADMIN)
- `POST /api/v1/drivers/update-location` (DRIVER)
- `GET /api/v1/drivers/nearby` (USER)

Core features:
- Driver profile creation (user + driver transactional create)
- Driver location updates to Redis
- Nearby driver search (Redis GEO + DB enrichment)

---

## 4.4 Ride Module (`/rides`)

Endpoints:
- `POST /api/v1/rides` (USER) -> create ride request
- `GET /api/v1/rides/available` (DRIVER) -> available nearby rides
- `GET /api/v1/rides/user` (USER) -> user ride history/list
- `GET /api/v1/rides/driver` (DRIVER) -> driver ride history/list
- `POST /api/v1/rides/:id/counter-offer` (DRIVER)
- `POST /api/v1/rides/:id/accept-offer` (USER)
- `POST /api/v1/rides/:id/accept` (DRIVER)
- `PATCH /api/v1/rides/:id/start` (DRIVER)
- `PATCH /api/v1/rides/:id/complete` (DRIVER)
- `PATCH /api/v1/rides/:id/reject` (DRIVER)
- `PATCH /api/v1/rides/:id/cancel` (USER)
- `PATCH /api/v1/rides/:id/auto-accept` (USER)
- `PATCH /api/v1/rides/:id/status` (ADMIN, SUPER_ADMIN)
- `GET /api/v1/rides/:id` (USER, DRIVER, ADMIN, SUPER_ADMIN)

Core features:
- Ride creation with pickup, destination, optional stops
- Auto base fare computation from pricing engine
- Offer negotiation lifecycle (counter offers)
- Direct accept by driver
- Status transitions (`PENDING -> NEGOTIATING -> ACCEPTED -> IN_PROGRESS -> COMPLETED/CANCELLED`)
- Auto-accept preference on ride
- Driver targeting based on Redis geo-radius and availability status
- FCM notifications at key lifecycle points

---

## 4.5 Location Module (`/locations`)

Endpoints:
- `POST /api/v1/locations/update` (DRIVER)
- `GET /api/v1/locations/driver/:driverId` (public)
- `GET /api/v1/locations/driver/:driverId/status` (public)
- `GET /api/v1/locations/nearby` (USER)
- `POST /api/v1/locations/online` (DRIVER)
- `POST /api/v1/locations/offline` (DRIVER)

Core features:
- Driver online/offline state handling
- Live location storage and retrieval
- Nearby driver search via Redis geospatial index
- Ride-specific location publish support

---

## 4.6 Notification Module (`/notifications`)

Endpoints:
- `GET /api/v1/notifications/` (USER, DRIVER)
- `POST /api/v1/notifications/send` (USER, DRIVER)
- `POST /api/v1/notifications/send-multiple` (USER, DRIVER)
- `POST /api/v1/notifications/send-broadcast` (USER, DRIVER)

Core features:
- Single-user push notification
- Multicast push notification
- Broadcast push workflow
- Notification persistence in MongoDB

---

## 4.7 Pricing Module (`/admin/pricing`)

Endpoints:
- `GET /api/v1/admin/pricing/` (public)
- `GET /api/v1/admin/pricing/quote` (public)
- `PATCH /api/v1/admin/pricing/` (ADMIN, SUPER_ADMIN)

Core features:
- Dynamic pricing configuration with Redis cache
- Base fare quote from coordinates (+ optional stops)
- Formula-based fare computation

---

## 4.8 Upload Module

Defined endpoint:
- `POST /multiple/images` in `src/app/modules/Upload/upload.route.ts`

Current status:
- Route exists, but **not mounted** in `src/app/routes/index.ts`
- So this endpoint is currently not reachable under `/api/v1`

Feature:
- Multi-image upload via Multer memory storage + DigitalOcean Spaces upload

---

## 5) Socket.IO Events (Actual Code in `src/socket.ts`)

## 5.1 Events Client Emits to Server

- `identify`
  - payload: `{ userId, role: "user" | "driver" }`
  - effect: joins rooms `user:{userId}` and `{role}s`

- `driver-go-online`
  - payload: `{ driverId, lat, lng }`
  - effect: set location and status to `ONLINE_AVAILABLE`

- `driver-go-offline`
  - payload: `{ driverId }`
  - effect: set status `OFFLINE` unless driver is currently `IN_RIDE`

- `driver-location`
  - payload: `{ driverId, rideId, lat, lng }`
  - effect: updates Redis location and broadcasts to `ride:{rideId}` room

- `watch-ride`
  - payload: `{ rideId }`
  - effect: joins `ride:{rideId}` room

- `unwatch-ride`
  - payload: `{ rideId }`
  - effect: leaves `ride:{rideId}` room

- `ride-status-changed`
  - payload: `{ rideId, status, userId, driverId }`
  - effect: emits status updates to user/driver personal rooms

- `driver-closing-app`
  - payload: `{ driverId }`
  - effect: best-effort graceful offline handling

---

## 5.2 Events Server Emits to Client

- `driver-online-success`
- `driver-offline-success`
- `location-update`
- `location-acked`
- `watching-ride`
- `ride-status-update`
- `notification`
- `error`

---

## 6) Background Workers and Async Flows

Ride timeout job:
- Queue: `ride-timeout`
- Producer: ride creation in `RideServices.createRide`
- Delay: 10 minutes
- Worker: `src/workers/rideTimeoutWorker.ts`
- Behavior: if ride still `PENDING`/`NEGOTIATING`, mark `CANCELLED` and notify user

Disconnect resilience for drivers:
- On socket disconnect:
  - If `ONLINE_AVAILABLE` -> immediate offline
  - If `IN_RIDE` -> 5-minute grace period before forced offline check

---

## 7) End-to-End Flow Map

## 7.1 User Registration/Login Flow
1. User registers (`/users/register`)
2. OTP sent (`AuthServices.sendOtp`)
3. User verifies OTP (`/users/verify-otp`) -> account marked verified + JWT issued
4. User logs in (`/auth/login`) and receives JWT

## 7.2 Driver Onboarding Flow
1. Create driver (`/drivers/create`) creates User (role DRIVER) + Driver profile in transaction
2. OTP sent for verification
3. Driver logs in
4. Driver publishes live status/location (API or socket event)

## 7.3 Ride Request to Completion (Main Business Flow)
1. User creates ride (`POST /rides`)
2. System computes base price from pricing config
3. System finds nearby drivers from Redis GEO within 7 km
4. Only `ONLINE_AVAILABLE` drivers considered
5. Notifications sent to eligible drivers
6. Timeout job scheduled (10 minutes)
7. Driver may:
   - accept directly, or
   - send counter offer
8. User accepts offer (or direct accept path)
9. Timeout job removed
10. Driver status set `IN_RIDE`
11. Ride starts (`IN_PROGRESS`) -> user notified
12. Ride completes (`COMPLETED`) or cancels (`CANCELLED`) -> both parties notified
13. Driver status set back to `ONLINE_AVAILABLE` on complete/cancel

## 7.4 Realtime Tracking Flow
1. Driver emits `driver-location` repeatedly
2. Backend updates Redis hash + GEO index
3. Backend emits `location-update` to `ride:{rideId}` room
4. Rider app in `watch-ride` room receives live map updates

---

## 8) Data Model Summary (Prisma)

Key models:
- `User`
- `Driver`
- `Otp`
- `Ride`
- `RideOffer`
- `RideStop`
- `Notifications`
- `PricingConfig`

Key enums:
- `UserRole`
- `UserStatus`
- `RideStatus`
- `OfferStatus`
- `StopStatus`
- `PaymentMethod`

---

## 9) Important Gaps and Mismatches (Must Know)

1. Upload route not mounted
- `UploadRoutes` exists but is not attached in main router.

2. Duplicate route registration
- `/notifications` is mounted twice in `src/app/routes/index.ts`.

3. Notification list endpoint mismatch
- Route is `GET /notifications/` but controller reads `req.params.userId`.
- This likely returns wrong/empty data unless adjusted.

4. Ride status shortcut endpoints rely on request body
- Endpoints `/rides/:id/start`, `/complete`, `/reject`, `/cancel` all call generic status handler.
- Handler expects `req.body.status`; route itself does not set status automatically.

5. Auth header format strictness
- Middleware verifies raw header token; `Bearer <token>` parsing is not implemented.

6. Socket documentation in repo is partially stale/contradictory
- Some docs claim Socket.IO removed in favor of FCM.
- Actual code still has active Socket.IO server and event handlers.

7. Security concern in repository
- Firebase service account credentials appear hardcoded in `src/config/serviceAccount.ts`.
- This should be moved to environment variables/secrets manager immediately.

---

## 10) Operational Commands

From `package.json`:
- `npm run dev` -> run development server
- `npm run build` -> TypeScript build
- `npm run geo:inspect` -> inspect Redis geo entries
- `npm run ride:debug` -> debug ride/driver data
- `npm run ride:test` -> test available-rides logic

---

## 11) Recommended Next Step Document Split (Optional)

If you want this to become team-ready handbook, split this into:
- API reference (request/response samples)
- Socket contract spec (frontend integration exact payloads)
- State machine diagram for ride lifecycle
- Ops playbook (Redis/BullMQ/FCM troubleshooting)
