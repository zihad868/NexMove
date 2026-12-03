# NexMove Backend

NexMove is a comprehensive mobility, logistics, and vehicle rental backend built with Node.js and TypeScript. It provides REST APIs and real-time Socket.IO events for ride sharing, courier and freight delivery, driver hiring, vehicle and craft listings, car rental operations, messaging, notifications, and administrative management.

The service uses MongoDB through Prisma, Redis for caching and BullMQ jobs, Stripe for payments, Firebase Cloud Messaging for push notifications, Twilio for SMS, Brevo SMTP for email, Google Maps for location services, and DigitalOcean Spaces (S3-compatible) for file storage.

## Key Features

- **User and authentication:** Registration, OTP verification, JWT access/refresh authentication, profile management, password reset, and role-based authorization.
- **Ride-sharing:** Ride requests, nearby drivers, offers and counter-offers, intermediate stops, live status updates, ride ratings, cancellation, and ride completion.
- **Real-time location:** Redis-backed driver location and online status, nearby-driver queries, Socket.IO updates, and ride broadcasts.
- **Courier delivery:** Delivery requests, PIN verification, stops, offers, status tracking, driver earnings, and customer ratings.
- **Freight delivery:** Freight requests, vehicle/size selection, offers, stops, PIN delivery confirmation, SMS/email notifications, and ratings.
- **Driver hiring:** Hourly or contractual hiring requests, hiring offers, stops, tracking, payment state, and ratings.
- **Driver registration:** Multi-step registration for personal information, identity documents, licenses, vehicles, bank accounts, and artisan profiles.
- **Vehicle and car rental:** Vehicle listings, company management, rental requests, handover/return inspection, dashboard replies, earnings, and rental ratings.
- **Artisan and craft marketplace:** Artisan availability management and craft listings with image uploads.
- **Notifications and chat:** Persistent notifications, unread/read controls, real-time events, and direct user messaging.
- **Administration:** User, driver, company, vehicle, ride, payment, and platform configuration management.
- **Background processing:** BullMQ queues and workers for ride timeouts, scheduled rides, delivery PIN email/SMS, and freight PIN email/SMS.

## Technology Stack

| Area | Technology |
| --- | --- |
| Runtime | Node.js |
| Language | TypeScript |
| Web framework | Express.js |
| Database | MongoDB |
| ORM | Prisma |
| Cache/pub-sub/queues | Redis, ioredis, BullMQ |
| Real-time communication | Socket.IO |
| Authentication | JWT, bcrypt |
| Validation | Zod middleware |
| Payments | Stripe |
| Push notifications | Firebase Admin SDK |
| Email | Nodemailer/Brevo SMTP |
| SMS | Twilio |
| File uploads | Multer and DigitalOcean Spaces/S3 |
| Mapping | Google Maps API |

## API Base URL

```text
http://localhost:<PORT>/api/v1
```

The root health/welcome endpoint is:

```text
GET /
```

## API Modules

All module routes are registered under `/api/v1`.

| Module | Base path | Purpose |
| --- | --- | --- |
| Authentication | `/auth` | Login, password reset, refresh token, and related auth operations |
| Users | `/users` | Registration, OTP, profile, account, and user operations |
| Drivers | `/drivers` | Driver creation, availability, earnings, and nearby-driver operations |
| Driver registration | `/driver-registration` | Multi-step driver and artisan registration |
| Rides | `/rides` | Ride requests, offers, tracking, cancellation, completion, and ratings |
| Courier | `/courier` | Courier deliveries, offers, stops, PIN verification, and ratings |
| Freight | `/freight` | Freight deliveries, offers, stops, PIN verification, SMS/email, and ratings |
| Driver hiring | `/driver-hiring` | Hiring requests, offers, tracking, payment, and ratings |
| Notifications | `/notifications` | Notification retrieval and read-state updates |
| Locations | `/locations` | Live location, online status, and nearby-driver operations |
| Chat | `/chat` | Direct messaging and conversations |
| Artisans | `/artisan` | Artisan profiles and availability |
| Crafts | `/crafts` | Craft listings and image management |
| Vehicles | `/vehicles` | Vehicle inventory operations |
| Companies | `/companies` | Rental company registration and management |
| Car rental | `/car-rent` | Rental requests, handover, return, and ratings |
| Rental dashboard | `/car-rental-dashboard` | Customer, rental, and revenue dashboards |
| Pricing | `/admin/pricing` | Pricing configuration and quote generation |
| Admin | `/admin` | Administrative management endpoints |

API details for several modules are also included in the module documentation under `src/app/modules/`.

## Project Structure

```text
NexMove/
├── prisma/
│   └── schema.prisma                 # MongoDB Prisma models and enums
├── redis-compose.yml                 # Redis Docker Compose configuration
├── src/
│   ├── app.ts                        # Express app, middleware, CORS, and routes
│   ├── server.ts                     # HTTP server, Socket.IO, workers, and shutdown handling
│   ├── redis.ts                      # Redis/ioredis client
│   ├── socket.ts                     # Socket.IO server and real-time events
│   ├── config/
│   │   ├── index.ts                  # Environment variable configuration
│   │   └── serviceAccount.ts         # Firebase service account handling
│   ├── app/
│   │   ├── db/                       # Initial database setup
│   │   ├── helpers/                  # Socket helper utilities
│   │   ├── interface/                # Shared TypeScript interfaces
│   │   ├── middlewares/              # Auth, validation, and error middleware
│   │   ├── modules/                  # Feature-based controllers, services, and routes
│   │   │   ├── Admin/
│   │   │   ├── Artisan/
│   │   │   ├── Auth/
│   │   │   ├── CarRent/
│   │   │   ├── CarRentalDashboard/
│   │   │   ├── Chat/
│   │   │   ├── Company/
│   │   │   ├── CourierService/
│   │   │   ├── Craft/
│   │   │   ├── Driver/
│   │   │   ├── DriverHiring/
│   │   │   ├── DriverRegistration/
│   │   │   ├── FreightService/
│   │   │   ├── Location/
│   │   │   ├── Notification/
│   │   │   ├── Pricing/
│   │   │   ├── Ride/
│   │   │   ├── Upload/
│   │   │   ├── User/
│   │   │   └── Vehicle/
│   │   ├── routes/index.ts           # Mounts every feature route
│   │   └── utils/                    # Email, SMS, Stripe, upload, maps, and pricing utilities
│   ├── errors/                       # API and Prisma error handling
│   ├── helpers/                      # JWT, pagination, file and Firebase helpers
│   ├── interfaces/                   # Express, file, and pagination declarations
│   ├── queues/                       # BullMQ queue definitions
│   ├── shared/                       # Prisma, response, and async helpers
│   ├── tools/                        # Debug and inspection scripts
│   └── workers/                      # BullMQ background workers
├── .gitignore
└── README.md
```

## Prerequisites

- Node.js 18 or later
- npm or another Node.js package manager
- MongoDB database (MongoDB Atlas or a local replica set when using Prisma transactions)
- Redis 6.2 or later
- A TypeScript runtime/runner such as `tsx` or `ts-node` (restore/create the package manifest first)
- Optional credentials: Stripe, Firebase, Twilio, Brevo, Google Maps, and DigitalOcean Spaces

> **Repository snapshot note:** the current checkout does not contain `package.json`, `tsconfig.json`, or a lockfile. Restore or create the project package and TypeScript configuration before running normal npm scripts. The source imports the dependencies listed below, so they must be declared and installed.

## Installation

1. Create the missing Node.js project configuration.

   ```bash
   npm init -y
   npm install express cors cookie-parser dotenv morgan http-status zod ioredis bullmq socket.io
   npm install @prisma/client bcrypt jsonwebtoken multer firebase-admin stripe twilio nodemailer axios
   npm install -D prisma typescript tsx @types/node @types/express @types/cors @types/cookie-parser @types/morgan @types/bcrypt @types/jsonwebtoken @types/multer
   ```

   Adjust dependencies to match exact source imports and package versions. The list is representative, not a substitute for restoring the original manifest.

2. Configure environment variables.

   ```bash
   cp .env.example .env
   ```

   Because `.env.example` is not currently present in this snapshot, create `.env` manually using the environment variable table below.

3. Generate the Prisma client.

   ```bash
   npx prisma generate
   ```

4. Start Redis.

   ```bash
   docker compose -f redis-compose.yml up -d
   ```

5. Start the development server.

   ```bash
   npx tsx watch src/server.ts
   ```

A production build would normally use `tsc` and then start `dist/server.js`, but no existing build scripts or `tsconfig.json` are present in this checkout.

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | MongoDB connection string used by Prisma |
| `PORT` | Yes | HTTP server port, for example `5000` |
| `NODE_ENV` | No | `development`, `test`, or `production` |
| `JWT_SECRET` | Yes | Access-token signing secret |
| `EXPIRES_IN` | Yes | Access-token lifetime |
| `REFRESH_TOKEN_SECRET` | Yes | Refresh-token signing secret |
| `REFRESH_TOKEN_EXPIRES_IN` | Yes | Refresh-token lifetime |
| `RESET_PASS_TOKEN` | Yes | Password-reset signing secret |
| `RESET_PASS_TOKEN_EXPIRES_IN` | Yes | Password-reset lifetime |
| `RESET_PASS_LINK` | No | Frontend password-reset URL |
| `BCRYPT_SALT_ROUNDS` | Yes | bcrypt hashing cost |
| `REDIS_HOST` | No | Redis host; defaults to `localhost` |
| `REDIS_PORT` | No | Redis port; defaults to `6379` |
| `REDIS_PASSWORD` | No | Redis password |
| `STRIPE_SECRET_KEY` | For payments | Stripe API secret |
| `EMAIL` | For email | Sender email address |
| `BREVO_SMTP_HOST` | For email | SMTP relay host |
| `BREVO_SMTP_PORT` | For email | SMTP relay port |
| `BREVO_SMTP_LOGIN` | For email | SMTP username |
| `BREVO_SMTP_KEY` | For email | SMTP password/API key |
| `TWILIO_ACCOUNT_SID` | For SMS | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | For SMS | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | For SMS | Twilio sender number |
| `TWILIO_SERVICE_SID` | For SMS | Twilio verification service SID |
| `FIREBASE_SERVICE_ACCOUNT` | For push | Inline Firebase service account JSON |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | For push | Path to Firebase service account JSON |
| `GOOGLE_MAPS_API_KEY` | For maps | Google Maps API key |
| `DO_SPACES_ENDPOINT` | For uploads | DigitalOcean/S3-compatible endpoint |
| `AWS_ACCESS_KEY_ID` | For uploads | Storage access key |
| `AWS_SECRET_ACCESS_KEY` | For uploads | Storage secret key |
| `AWS_BUCKET_NAME` | For uploads | Storage bucket name |
| `AWS_REGION` | For uploads | Storage region |

Example:

```dotenv
NODE_ENV=development
PORT=5000
DATABASE_URL=mongodb+srv://<user>:<password>@<cluster>/<database>?retryWrites=true&w=majority

JWT_SECRET=replace-with-a-long-random-secret
EXPIRES_IN=1d
REFRESH_TOKEN_SECRET=replace-with-another-long-random-secret
REFRESH_TOKEN_EXPIRES_IN=30d
RESET_PASS_TOKEN=replace-with-a-reset-secret
RESET_PASS_TOKEN_EXPIRES_IN=15m
RESET_PASS_LINK=http://localhost:3000/reset-password
BCRYPT_SALT_ROUNDS=12

REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

STRIPE_SECRET_KEY=
EMAIL=
BREVO_SMTP_HOST=smtp-relay.brevo.com
BREVO_SMTP_PORT=587
BREVO_SMTP_LOGIN=
BREVO_SMTP_KEY=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
TWILIO_SERVICE_SID=
GOOGLE_MAPS_API_KEY=
FIREBASE_SERVICE_ACCOUNT_PATH=

DO_SPACES_ENDPOINT=
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_BUCKET_NAME=
AWS_REGION=
```

## Database

The Prisma schema uses MongoDB and contains models for users, drivers, registrations, rides, ride offers and stops, courier/freight deliveries, driver hiring, notifications, chat, vehicles, car rentals, companies, ratings, crafts, and pricing.

Useful commands:

```bash
npx prisma generate
npx prisma validate
npx prisma db push
npx prisma studio
```

For a production environment, review migrations and deploy them according to your Prisma/MongoDB setup before starting the application.

## Redis and Background Jobs

Redis supports caching, location data, Socket.IO coordination, and BullMQ queues. Docker Compose starts Redis on port `6379`:

```bash
docker compose -f redis-compose.yml up -d
docker compose -f redis-compose.yml logs -f redis
docker compose -f redis-compose.yml down
```

The server starts these workers:

- Ride timeout worker
- Scheduled ride worker
- Courier PIN email worker
- Freight PIN email worker
- Freight SMS worker

Queue and worker implementations are under `src/queues/` and `src/workers/`.

## Real-Time Socket.IO

The Socket.IO server attaches to the HTTP server. Clients normally connect using WebSockets or polling and identify themselves with a user/driver identity payload. The server joins role and entity-specific rooms for user notifications, driver availability, ride updates, courier/freight updates, chat events, and location broadcasts.

The configured CORS origins include local frontend ports and RideDrop dashboards. Update `src/app.ts` and `src/socket.ts` for your production frontend domains.

## Authentication and Authorization

Protected endpoints use JWT-based authentication middleware. Roles are defined in the Prisma schema and include super admin, admin, regular user, driver, car-rental, and related operator roles. Access to operations is enforced per route through role parameters passed to `auth(...)`.

Send the access token in the request header:

```http
Authorization: Bearer <access-token>
```

## Uploads

Uploaded files are handled with Multer and can be sent to DigitalOcean Spaces/S3-compatible storage. Configure the `DO_SPACES_*`/`AWS_*` variables and use the relevant upload endpoints or module upload fields. Never commit credentials or private uploads to the repository.

## Security Notes

- Keep all `.env` values and private service-account JSON out of Git.
- Rotate database, JWT, Stripe, Twilio, SMTP, storage, and Firebase credentials regularly.
- Use HTTPS in production and restrict CORS origins.
- Configure MongoDB network access and least-privilege database users.
- Add a production Redis password and private network binding.
- Replace the default seeded super-admin credentials before deployment.
- The seeded super-admin account in `src/app/db/db.ts` is initialized automatically; credentials must be reviewed and changed in production.
- Enable rate limiting and request-size limits before public deployment if they are not already handled by infrastructure.

## Module Documentation

Additional implementation guides are available in feature folders:

- [Ride documentation](src/app/modules/Ride/README.md)
- [Courier service documentation](src/app/modules/CourierService/README.md)
- [Freight service documentation](src/app/modules/FreightService/README.md)
- [Driver hiring documentation](src/app/modules/DriverHiring/README.md)
- [Driver registration documentation](src/app/modules/DriverRegistration/README.md)

## Development Notes

- Feature modules generally follow a controller → service → Prisma data-access structure.
- Shared middleware handles authentication, Zod validation, catch-and-forward async behavior, and global error responses.
- Response formatting is centralized through shared response utilities.
- Redis keys and service channels are used for online status, geospatial discovery, notifications, and queue coordination.
- Debug tools are available under `src/tools/` for Redis location data and ride availability.

## Contributing

1. Create a feature branch.
2. Keep changes organized inside the relevant feature module.
3. Update Prisma models and generate the client when data structures change.
4. Update environment documentation when new variables are introduced.
5. Run validation/build commands for the affected TypeScript files and test real-time flows.
6. Open a pull request with a clear summary and test evidence.

## License

No license file is currently included in this repository. Add a `LICENSE` file if the project is intended for open-source distribution.
