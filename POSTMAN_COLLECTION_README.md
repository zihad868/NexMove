# HDPRO4 Complete API Collection - Documentation

## Overview
This is a comprehensive Postman collection for the HDPRO4 Backend API, containing **106 endpoints** across **14 modules**.

## File Details
- **File Name:** `HDPRO4_Complete_API_Collection.json`
- **File Size:** 127 KB
- **Lines:** 3,880
- **Format:** Postman Collection v2.1.0

## Collection Structure

### 1. Authentication (8 endpoints)
- Login User
- Logout User
- Get My Profile
- Change Password
- Forgot Password
- Verify Forgot Password OTP
- Reset Password
- Send OTP

### 2. User Management (5 endpoints)
- Register User
- Verify OTP and Complete Registration
- Get All Users (Admin)
- Update My Profile
- Update User by ID (Admin)

### 3. Driver Management (7 endpoints)
- Create Driver
- Get All Drivers (Admin)
- Update Driver Location
- Find Nearby Drivers
- Get Driver Performance Stats
- Get Driver Earnings Stats
- Get Driver by ID

### 4. Driver Registration - Multi-step KYC (11 endpoints)
- Initialize Registration
- Get My Registration
- Step 1: Personal Information
- Step 2: Document Verification
- Step 3: Driver License
- Step 4: Vehicle Information
- Step 5: Vehicle Documents
- Submit Registration for Approval
- Get Registration Details
- Approve Registration (Admin)
- Reject Registration (Admin)

### 5. Ride Management (17 endpoints) - WITH NEW FEATURES
- Create Ride Request
- Get Available Rides (Driver)
- Get My Rides (User)
- Get My Rides (Driver)
- **Driver Makes Counter-Offer** ⭐ NEW
- **User Accepts Counter-Offer** ⭐ NEW
- Driver Accepts at Original Price
- **User Makes Counter-Offer to All Drivers** ⭐ NEW
- **User Selects Driver from Multiple Offers** ⭐ NEW
- Toggle Auto-Accept
- Start Ride (Driver)
- Complete Ride (Driver)
- Cancel Ride (User)
- Reject Ride (Driver)
- Rate Driver After Ride
- Get Ride by ID
- Update Ride Status (Admin)

### 6. Chat & Messaging (3 endpoints)
- Send Message (REST Fallback)
- Get My Conversations
- Get Conversation with User

### 7. Notifications (4 endpoints)
- Get My Notifications
- Send Single Notification
- Send Notification to Multiple Users
- Send Broadcast Notification

### 8. Location Tracking (6 endpoints)
- Update Driver Location
- Get Driver Location
- Get Driver Online Status
- Find Nearby Drivers
- Set Driver Online
- Set Driver Offline

### 9. Courier Service - Delivery (12 endpoints)
- Create Delivery Request
- Get Available Deliveries (Courier)
- Courier Makes Offer
- User Accepts Courier Offer
- Get Delivery Details
- Start Delivery (Courier)
- Confirm Delivery with PIN
- Rate Delivery
- Get Delivery Tracking
- Cancel Delivery
- Get User Delivery History
- Get Courier Active Deliveries

### 10. Freight Service - Cargo/Truck (12 endpoints)
- Create Freight Request
- Get Available Freight (Driver)
- Driver Makes Freight Offer
- User Accepts Freight Offer
- Get Freight Details
- Start Freight Delivery
- Confirm Freight Delivery with PIN
- Rate Freight Delivery
- Cancel Freight Request
- Get Freight Tracking
- Get User Freight History
- Get Driver Active Freight

### 11. Driver Hiring Service (13 endpoints)
- Create Driver Hiring Request
- Get Available Hirings (Driver)
- Driver Makes Hiring Offer
- User Accepts Hiring Offer
- Start Hiring (Driver)
- Complete Hiring (User)
- Rate Hired Driver
- Cancel Hiring
- Raise Fare (User)
- Get Hiring Details
- Get Hiring Tracking
- Get User Hiring History
- Get Driver Active Hirings

### 12. File Upload (1 endpoint)
- Upload Multiple Images

### 13. Pricing Configuration (3 endpoints)
- Get Pricing Configuration
- Get Base Price Quote
- Update Pricing Configuration (Admin)

### 14. WebSocket Events - Socket.IO (1 endpoint)
- Socket Connection Info (Documentation)

## Environment Variables
The collection includes 11 pre-configured environment variables:

| Variable | Description |
|----------|-------------|
| `BASE_URL` | API base URL (default: http://localhost:5000/api/v1) |
| `USER_TOKEN` | User authentication token (auto-captured) |
| `DRIVER_TOKEN` | Driver authentication token |
| `ADMIN_TOKEN` | Admin authentication token |
| `RIDE_ID` | Current ride ID (auto-captured) |
| `DRIVER_ID` | Current driver ID (auto-captured) |
| `USER_ID` | Current user ID (auto-captured) |
| `REGISTRATION_ID` | Driver registration ID (auto-captured) |
| `DELIVERY_ID` | Delivery/courier ID (auto-captured) |
| `FREIGHT_ID` | Freight request ID (auto-captured) |
| `HIRING_ID` | Driver hiring ID (auto-captured) |

## Key Features

### 1. **Auto-Capture Scripts**
- Login endpoint automatically captures `USER_TOKEN`
- Create endpoints automatically capture IDs for easy testing

### 2. **Complete Request Examples**
- All endpoints include realistic request body examples
- Query parameters documented with descriptions
- Headers pre-configured for authentication

### 3. **Response Examples**
- Success responses included for key endpoints
- Shows expected data structure
- Helps understand API behavior

### 4. **NEW Ride Flow Features**
- Multiple drivers can accept/make counter-offers
- User can select from multiple drivers
- User can make counter-offers to increase price
- Auto-accept functionality
- Full offer management system

### 5. **WebSocket Documentation**
- Complete Socket.IO event documentation
- Client events (emit)
- Server events (on)
- Connection examples
- Real-time features documented

## How to Use

### 1. Import into Postman
1. Open Postman
2. Click "Import" button
3. Select `HDPRO4_Complete_API_Collection.json`
4. Collection will be imported with all folders and requests

### 2. Configure Environment
1. Go to "Environments" in Postman
2. Create a new environment (e.g., "HDPRO4 Local")
3. Set `BASE_URL` to your server URL:
   - Local: `http://localhost:5000/api/v1`
   - Production: `https://your-domain.com/api/v1`

### 3. Test the API
1. Start with **Authentication > Login User**
2. Token will be auto-captured to `USER_TOKEN`
3. Use other endpoints with automatic authentication
4. Check "Tests" tab to see auto-capture scripts

### 4. Test Complete Flows

#### **Ride Booking Flow:**
1. User: Create Ride Request
2. Driver: Get Available Rides
3. Driver: Make Counter-Offer (or Accept at original price)
4. User: Accept Counter-Offer (or Select Driver)
5. Driver: Start Ride
6. Driver: Complete Ride
7. User: Rate Driver

#### **Courier Delivery Flow:**
1. User: Create Delivery Request
2. Courier: Get Available Deliveries
3. Courier: Make Offer
4. User: Accept Offer
5. Courier: Start Delivery
6. Courier: Confirm with PIN
7. User: Rate Delivery

#### **Driver Registration Flow:**
1. User: Register account
2. User: Verify OTP
3. Driver: Initialize Registration
4. Driver: Complete all 5 steps
5. Driver: Submit for approval
6. Admin: Approve Registration

## WebSocket (Socket.IO) Testing

For real-time features, use Socket.IO client:

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:5000', {
  auth: { token: 'your-jwt-token' }
});

// Identify user
socket.emit('identify', { userId: 'user123', role: 'USER' });

// Listen for notifications
socket.on('notification', (data) => {
  console.log('Notification:', data);
});

// Track ride in real-time
socket.emit('watch-ride', { rideId: 'ride123', driverId: 'driver123' });
socket.on('driver-location-update', (location) => {
  console.log('Driver location:', location);
});
```

## Notes

### Authentication
- Most endpoints require `Authorization: Bearer {token}` header
- Tokens are auto-captured from login responses
- Use appropriate token for each role (USER, DRIVER, ADMIN)

### Roles
- **USER**: Regular users (passengers/customers)
- **DRIVER**: Same as USER role (drivers use USER role)
- **ADMIN**: Administrative users
- **SUPER_ADMIN**: Super administrative users

### Request/Response Format
All responses follow this structure:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation successful",
  "data": { /* response data */ }
}
```

## Support
For issues or questions:
- Check endpoint descriptions in Postman
- Review response examples
- Consult WebSocket documentation for real-time features

---

**Last Updated:** April 6, 2026
**API Version:** v1
**Collection Version:** 1.0.0
