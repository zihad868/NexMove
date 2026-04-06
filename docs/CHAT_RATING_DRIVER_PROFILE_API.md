# New Features API Documentation

## Table of Contents
1. [Chat / Messaging](#1-chat--messaging)
2. [Ride Rating](#2-ride-rating)
3. [Driver Public Profile](#3-driver-public-profile)
4. [Email OTP on Registration](#4-email-otp-on-registration)

---

## 1. Chat / Messaging

Driver offer দেওয়ার পর user এবং driver একে অপরের সাথে message করতে পারবে।

---

### 1.1 Send Message (REST)

**POST** `/api/v1/chat/send`

**Headers:**
```
Authorization: Bearer <token>
Content-Type: application/json
```

**Request Body:**
```json
{
  "receiverId": "64f1a2b3c4d5e6f7a8b9c0d1",
  "content": "Hello, I am on my way!",
  "rideId": "64f1a2b3c4d5e6f7a8b9c0d2"
}
```

> Context field গুলো থেকে **যেকোনো একটা** পাঠাতে হবে:
> `rideId` | `hiringId` | `deliveryId` | `freightId`

**Response `201`:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Message sent",
  "data": {
    "id": "64f1a2b3c4d5e6f7a8b9c0d3",
    "senderId": "64f1a2b3c4d5e6f7a8b9c0d4",
    "receiverId": "64f1a2b3c4d5e6f7a8b9c0d1",
    "content": "Hello, I am on my way!",
    "rideId": "64f1a2b3c4d5e6f7a8b9c0d2",
    "hiringId": null,
    "deliveryId": null,
    "freightId": null,
    "read": false,
    "createdAt": "2026-03-17T10:00:00.000Z",
    "sender": {
      "id": "64f1a2b3c4d5e6f7a8b9c0d4",
      "name": "John Driver",
      "profileImage": "https://example.com/photo.jpg"
    }
  }
}
```

---

### 1.2 Get Conversation History

**GET** `/api/v1/chat/conversation/:otherUserId?rideId=...`

**Headers:**
```
Authorization: Bearer <token>
```

**Query Params:**

| Param | Required | Description |
|-------|----------|-------------|
| `rideId` | One of these | Ride context |
| `hiringId` | One of these | Hiring context |
| `deliveryId` | One of these | Delivery context |
| `freightId` | One of these | Freight context |
| `page` | No | Page number (default: 1) |
| `limit` | No | Messages per page (default: 30) |

**Example:**
```
GET /api/v1/chat/conversation/64f1a2b3c4d5e6f7a8b9c0d1?rideId=64f1a2b3c4d5e6f7a8b9c0d2
```

**Response `200`:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Conversation fetched",
  "data": {
    "messages": [
      {
        "id": "64f1a2b3c4d5e6f7a8b9c0d3",
        "senderId": "64f1a2b3c4d5e6f7a8b9c0d4",
        "receiverId": "64f1a2b3c4d5e6f7a8b9c0d1",
        "content": "I have received your offer",
        "rideId": "64f1a2b3c4d5e6f7a8b9c0d2",
        "read": true,
        "createdAt": "2026-03-17T09:55:00.000Z",
        "sender": {
          "id": "64f1a2b3c4d5e6f7a8b9c0d4",
          "name": "Rahim User",
          "profileImage": null
        }
      },
      {
        "id": "64f1a2b3c4d5e6f7a8b9c0d5",
        "senderId": "64f1a2b3c4d5e6f7a8b9c0d1",
        "receiverId": "64f1a2b3c4d5e6f7a8b9c0d4",
        "content": "Hello, I am on my way!",
        "rideId": "64f1a2b3c4d5e6f7a8b9c0d2",
        "read": false,
        "createdAt": "2026-03-17T10:00:00.000Z",
        "sender": {
          "id": "64f1a2b3c4d5e6f7a8b9c0d1",
          "name": "John Driver",
          "profileImage": "https://example.com/photo.jpg"
        }
      }
    ],
    "total": 2,
    "page": 1,
    "limit": 30
  }
}
```

---

### 1.3 Get All Conversations (Inbox)

**GET** `/api/v1/chat/conversations`

**Headers:**
```
Authorization: Bearer <token>
```

**Response `200`:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Conversations fetched",
  "data": [
    {
      "otherUser": {
        "id": "64f1a2b3c4d5e6f7a8b9c0d1",
        "name": "John Driver",
        "profileImage": "https://example.com/photo.jpg"
      },
      "lastMessage": {
        "id": "64f1a2b3c4d5e6f7a8b9c0d5",
        "content": "Hello, I am on my way!",
        "createdAt": "2026-03-17T10:00:00.000Z",
        "read": false
      },
      "contextId": "64f1a2b3c4d5e6f7a8b9c0d2",
      "contextType": "ride",
      "unreadCount": 1
    },
    {
      "otherUser": {
        "id": "64f1a2b3c4d5e6f7a8b9c0d9",
        "name": "Karim Driver",
        "profileImage": null
      },
      "lastMessage": {
        "id": "64f1a2b3c4d5e6f7a8b9c0d8",
        "content": "My daily rate is ₦25,000",
        "createdAt": "2026-03-16T14:30:00.000Z",
        "read": true
      },
      "contextId": "64f1a2b3c4d5e6f7a8b9c0d7",
      "contextType": "hiring",
      "unreadCount": 0
    }
  ]
}
```

---

### 1.4 Socket Events (Real-Time Chat)

Socket connect করার পর `identify` event দিয়ে নিজেকে register করতে হবে।

#### Step 1 — Identify (connect করার পরপরই)
```json
// Emit:
"identify"
{
  "userId": "64f1a2b3c4d5e6f7a8b9c0d4",
  "role": "user"
}
```

#### Step 2 — Join Chat Room
```json
// Emit:
"join-chat"
{
  "userId": "64f1a2b3c4d5e6f7a8b9c0d4",
  "otherUserId": "64f1a2b3c4d5e6f7a8b9c0d1",
  "rideId": "64f1a2b3c4d5e6f7a8b9c0d2"
}

// Receive (confirmation):
"chat-joined"
{
  "roomId": "chat:64f1a2b3c4d5e6f7a8b9c0d2",
  "contextId": "64f1a2b3c4d5e6f7a8b9c0d2"
}
```

#### Step 3 — Send Message
```json
// Emit:
"send-message"
{
  "senderId": "64f1a2b3c4d5e6f7a8b9c0d4",
  "receiverId": "64f1a2b3c4d5e6f7a8b9c0d1",
  "content": "Are you near my location?",
  "rideId": "64f1a2b3c4d5e6f7a8b9c0d2"
}

// Sender receives (confirmation):
"message-sent"
{
  "message": { ...message object }
}

// Receiver receives (real-time):
"chat-message"
{
  "message": { ...message object }
}
```

#### Step 4 — Mark Messages as Read
```json
// Emit:
"mark-read"
{
  "userId": "64f1a2b3c4d5e6f7a8b9c0d4",
  "otherUserId": "64f1a2b3c4d5e6f7a8b9c0d1",
  "rideId": "64f1a2b3c4d5e6f7a8b9c0d2"
}

// Receive:
"messages-marked-read"
{
  "success": true
}
```

> **Note:** `rideId | hiringId | deliveryId | freightId` — যে context এ chat সেটা পাঠাতে হবে।

---

## 2. Ride Rating

Ride `COMPLETED` হওয়ার পর user driver কে rate করতে পারবে।

**POST** `/api/v1/rides/:id/rate`

**Headers:**
```
Authorization: Bearer <token>
Content-Type: application/json
```

**URL Param:**

| Param | Description |
|-------|-------------|
| `id` | Ride ID |

**Request Body:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `rating` | number | Yes | 1 to 5 stars |
| `comment` | string | No | Review text |
| `tags` | string[] | No | Predefined tags |

**Available Tags:**
```
"Friendly Driver" | "Smooth Ride" | "On Time" | "Clean Car"
```

**Request Example:**
```json
{
  "rating": 5,
  "comment": "Excellent driver, very punctual!",
  "tags": ["On Time", "Friendly Driver"]
}
```

**Response `201`:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Driver rated successfully",
  "data": {
    "id": "64f1a2b3c4d5e6f7a8b9c0d6",
    "rideId": "64f1a2b3c4d5e6f7a8b9c0d2",
    "userId": "64f1a2b3c4d5e6f7a8b9c0d4",
    "driverId": "64f1a2b3c4d5e6f7a8b9c0d1",
    "rating": 5,
    "comment": "Excellent driver, very punctual!",
    "tags": ["On Time", "Friendly Driver"],
    "createdAt": "2026-03-17T11:00:00.000Z",
    "updatedAt": "2026-03-17T11:00:00.000Z"
  }
}
```

**Error Responses:**

```json
// Ride not completed yet
{
  "success": false,
  "statusCode": 400,
  "message": "Ride must be completed before rating"
}

// Already rated
{
  "success": false,
  "statusCode": 400,
  "message": "You have already rated this ride"
}

// Not the passenger
{
  "success": false,
  "statusCode": 403,
  "message": "Only the passenger can rate this ride"
}
```

---

## 3. Driver Public Profile

User যেকোনো driver এর full profile দেখতে পারবে — ratings, stats, vehicle info সহ।

**GET** `/api/v1/drivers/:id`

**Headers:**
```
Authorization: Bearer <token>
```

**URL Param:**

| Param | Description |
|-------|-------------|
| `id` | Driver ID (Driver table, not User ID) |

**Response `200`:**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver found",
  "data": {
    "id": "64f1a2b3c4d5e6f7a8b9c0d1",
    "userId": "64f1a2b3c4d5e6f7a8b9c0d9",
    "name": "John Driver",
    "email": "john@example.com",
    "phoneNumber": "+2348012345678",
    "profileImage": "https://example.com/photo.jpg",
    "licenseNumber": "LIC-12345",
    "vehicleDetails": "Toyota Camry 2020",
    "isAvailable": true,
    "isVerified": true,
    "memberSince": "2025-01-15T00:00:00.000Z",
    "registration": {
      "status": "APPROVED",
      "role": "RIDE_SERVICE",
      "vehicle": {
        "carBrand": "Toyota",
        "carModel": "Camry",
        "licensePlateNumber": "LAG-234-XY",
        "carColor": "Black",
        "vehiclePhotos": [
          "https://example.com/car1.jpg",
          "https://example.com/car2.jpg"
        ]
      }
    },
    "stats": {
      "totalRides": 124,
      "totalRatings": 98,
      "averageRating": 4.7
    },
    "recentReviews": [
      {
        "type": "ride",
        "rating": 5,
        "comment": "Amazing driver!",
        "tags": ["On Time", "Smooth Ride"],
        "createdAt": "2026-03-17T11:00:00.000Z"
      },
      {
        "type": "hiring",
        "rating": 4,
        "comment": "Very professional",
        "tags": ["Friendly Driver"],
        "createdAt": "2026-03-15T09:00:00.000Z"
      }
    ]
  }
}
```

**Error Response:**
```json
{
  "success": false,
  "statusCode": 404,
  "message": "Driver not found"
}
```

---

## 4. Email OTP on Registration

Driver account create করার সময় automatically email এ OTP/verification code যাবে।

**POST** `/api/v1/drivers/create`

**Request Body:**
```json
{
  "UserData": {
    "name": "John Driver",
    "email": "john@example.com",
    "password": "SecurePass123",
    "phoneNumber": "+2348012345678"
  },
  "DriverData": {
    "licenseNumber": "LIC-12345",
    "vehicleDetails": "Toyota Camry 2020"
  }
}
```

**Response `201`:**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Driver created successfully",
  "data": {
    "id": "64f1a2b3c4d5e6f7a8b9c0d1",
    "userId": "64f1a2b3c4d5e6f7a8b9c0d9",
    "name": "John Driver",
    "email": "john@example.com",
    "licenseNumber": "LIC-12345",
    "vehicleDetails": "Toyota Camry 2020",
    "isAvailable": true,
    "isVerified": false,
    "createdAt": "2026-03-17T08:00:00.000Z"
  }
}
```

> Account create হওয়ার সাথে সাথে `john@example.com` এ OTP code email এ যাবে। সেই OTP দিয়ে account verify করতে হবে (`POST /api/v1/auth/verify-otp`)।

---

## Quick Reference

| Feature | Method | Endpoint | Auth |
|---------|--------|----------|------|
| Send Message | POST | `/api/v1/chat/send` | Required |
| Get Conversation | GET | `/api/v1/chat/conversation/:otherUserId` | Required |
| Get Inbox | GET | `/api/v1/chat/conversations` | Required |
| Rate Driver (Ride) | POST | `/api/v1/rides/:id/rate` | Required |
| Driver Profile | GET | `/api/v1/drivers/:id` | Required |
| Create Driver | POST | `/api/v1/drivers/create` | Public |

### Socket Events Summary

| Event (Emit) | Event (Receive) | Description |
|-------------|----------------|-------------|
| `join-chat` | `chat-joined` | Join a chat room |
| `send-message` | `message-sent` + `chat-message` | Send & receive message |
| `mark-read` | `messages-marked-read` | Mark as read |
