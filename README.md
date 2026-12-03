# NexMove 🚀

**NexMove** is a multi-service mobility and logistics backend platform. It provides REST APIs and real-time Socket.IO services for ride sharing, courier delivery, freight services, driver hiring, car rental, chat, and notifications.

## 🌐 Project Overview

```mermaid
flowchart LR
    C[Mobile / Web App]

    C -->|REST API| A[Express.js Server]
    C <-->|Real-time Events| S[Socket.IO]

    A --> P[Prisma ORM]
    P --> M[(MongoDB)]

    A --> R[(Redis)]
    R --> Q[BullMQ Workers]

    A --> ST[Stripe]
    A --> FM[Firebase]
    A --> EM[Email - Brevo]
    A --> SM[SMS - Twilio]
    A --> MP[Google Maps]
    A --> UP[DigitalOcean Spaces]
```

## ✨ Main Features

```mermaid
mindmap
  root((NexMove))
    Ride
      Ride Request
      Offers
      Live Tracking
      Ratings
    Logistics
      Courier
      Freight
      Driver Hiring
    Rental
      Vehicles
      Companies
      Car Rental
      Dashboard
    Platform
      Authentication
      Notifications
      Chat
      Admin
    Automation
      Redis
      BullMQ
      Workers
```

- Ride-sharing and live location tracking
- Courier and freight delivery management
- Driver registration and hiring
- Vehicle listing and car rental system
- Real-time notifications and chat
- Payment, SMS, email, push notifications, and file upload
- Admin dashboard and pricing management

## 🏗️ Technology

| Layer | Technology |
|---|---|
| Backend | Node.js, TypeScript, Express.js |
| Database | MongoDB, Prisma |
| Cache/Queue | Redis, BullMQ, ioredis |
| Real-time | Socket.IO |
| Authentication | JWT, bcrypt |
| Services | Stripe, Firebase, Twilio, Brevo, Google Maps |
| Storage | DigitalOcean Spaces / S3 |

## 📁 Project Structure

```text
NexMove/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── app.ts
│   ├── server.ts
│   ├── socket.ts
│   ├── redis.ts
│   ├── config/
│   ├── app/
│   │   ├── middlewares/
│   │   ├── modules/
│   │   ├── routes/
│   │   └── utils/
│   ├── helpers/
│   ├── errors/
│   ├── queues/
│   ├── shared/
│   ├── tools/
│   └── workers/
├── redis-compose.yml
└── README.md
```

## ⚙️ Quick Start

```bash
# Start Redis
docker compose -f redis-compose.yml up -d

# Install dependencies
npm install

# Generate Prisma client
npx prisma generate

# Start server
npx tsx watch src/server.ts
```

Create a `.env` file with your MongoDB, Redis, JWT, Stripe, Firebase, email, SMS, Google Maps, and storage credentials.

## 🔗 API

```text
Base URL: http://localhost:<PORT>/api/v1
```

Main modules:

- `/auth` — Authentication
- `/users` — User management
- `/rides` — Ride services
- `/courier` — Courier delivery
- `/freight` — Freight delivery
- `/driver-hiring` — Driver hiring
- `/driver-registration` — Driver registration
- `/chat` — Messaging
- `/notifications` — Notifications
- `/vehicles` — Vehicles
- `/car-rent` — Car rental
- `/admin` — Administration

## 📱 Real-Time Flow

```mermaid
sequenceDiagram
    participant U as User
    participant A as API Server
    participant R as Redis
    participant D as Driver

    U->>A: Request ride
    A->>R: Publish request
    R-->>D: Notify nearby driver
    D->>A: Send offer
    A-->>U: Show offer
    U->>A: Accept offer
    A-->>D: Ride confirmed
    D-->>U: Live location updates
```

## License

Add a license file before distributing the project publicly.
