# 🆕 New APIs & Features Documentation

> Updated: 2026-04-05
> Version: 2.1

---

## 📋 Table of Contents

1. [Watching-Ride Event Enhancement](#1-watching-ride-event-enhancement)
2. [Driver Performance API](#2-driver-performance-api)
3. [Driver Earnings API](#3-driver-earnings-api)

---

## 1. Watching-Ride Event Enhancement

### Overview
Enhanced `watch-ride` socket event to return complete ride details + real-time driver location instead of just a confirmation.

### Changes Made

**Before (Old):**
```javascript
socket.emit('watch-ride', { rideId: 'abc123' });

socket.on('watching-ride', (data) => {
  // Only received: { rideId: 'abc123' }
  // Had to make separate API call for ride details
});
```

**After (New - Improved):**
```javascript
socket.emit('watch-ride', { rideId: 'abc123' });

socket.on('watching-ride', (data) => {
  // Now receives complete data:
  // - Full ride details
  // - Driver info (name, phone, vehicle)
  // - Current driver location (lat, lng)
  // - User info
});
```

### Event Details

**Event Name:** `watch-ride` (emit) → `watching-ride` (listen)

**Request:**
```javascript
socket.emit('watch-ride', {
  rideId: '66f8b9876543210fedcba'
});
```

**Response:**
```json
{
  "rideId": "66f8b9876543210fedcba",
  "ride": {
    "id": "66f8b9876543210fedcba",
    "status": "ACCEPTED",
    "pickupLat": 23.8103,
    "pickupLng": 90.4125,
    "pickupAddress": "Gulshan-1, Dhaka",
    "destinationLat": 23.7461,
    "destinationLng": 90.3742,
    "destinationAddress": "Dhanmondi 27, Dhaka",
    "finalPrice": 550,
    "paymentMethod": "CASH",
    "startedAt": null,
    "completedAt": null
  },
  "driver": {
    "id": "driver002",
    "name": "Driver Ahmed",
    "phoneNumber": "+8801555666777",
    "profileImage": "https://example.com/driver2.jpg",
    "vehicleDetails": "Honda Civic 2019 - Dhaka Metro Ka 98-7654",
    "licenseNumber": "DL123456",
    "currentLocation": {
      "lat": 23.8115,
      "lng": 90.4140,
      "lastUpdated": "2024-03-15T10:22:00.000Z"
    }
  },
  "user": {
    "name": "John Doe",
    "phoneNumber": "+8801712345678",
    "profileImage": "https://example.com/user.jpg"
  }
}
```

**Error Response:**
```json
{
  "message": "Ride not found"
}
```

**Backend Implementation:**
- File: `src/socket.ts`
- Fetches ride from DB with driver & user relations
- Gets driver location from Redis (`locationTrackingService.getDriverLocation`)
- Returns comprehensive response
- Also joins user to `ride:rideId` room for location updates

**Benefits:**
✅ No additional API call needed
✅ Real-time driver location included
✅ Complete ride context in one event
✅ Better UX - instant data display

**Code Example:**
```javascript
// Client-side implementation
socket.emit('watch-ride', { rideId: currentRide.id });

socket.on('watching-ride', (data) => {
  // Update ride details
  setRideDetails(data.ride);

  // Show driver info
  setDriverInfo(data.driver);

  // Display driver on map (if assigned)
  if (data.driver?.currentLocation) {
    mapRef.current.addMarker({
      lat: data.driver.currentLocation.lat,
      lng: data.driver.currentLocation.lng,
      icon: 'driver-pin',
      label: data.driver.name
    });
  }

  // Show route
  drawRoute(data.ride.pickupLat, data.ride.pickupLng,
            data.ride.destinationLat, data.ride.destinationLng);
});
```

---

## 2. Driver Performance API

### Overview
New analytics API for drivers to view their performance statistics including deliveries, distance covered, customer ratings, and delivery times.

### Endpoint

```http
GET /api/v1/drivers/performance/stats?period=daily
```

**Authentication:** Required (Bearer Token)
**Role:** USER (drivers have USER role)

### Query Parameters

| Parameter | Type | Required | Values | Description |
|-----------|------|----------|--------|-------------|
| `period` | string | Yes | `daily` or `monthly` | Time period for stats |

- `daily` → Last 7 days (day-wise breakdown)
- `monthly` → Current month (aggregated)

### Response (period=daily)

**Status Code:** 200 OK

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver performance fetched successfully",
  "data": {
    "period": "daily",
    "startDate": "2024-03-09T00:00:00.000Z",
    "endDate": "2024-03-15T23:59:59.999Z",
    "days": [
      {
        "day": "Sunday",
        "deliveries": 0,
        "distance": 0,
        "averageRating": 0,
        "averageTime": 0
      },
      {
        "day": "Monday",
        "deliveries": 5,
        "distance": 42.5,
        "averageRating": 4.6,
        "averageTime": 22.3
      },
      {
        "day": "Tuesday",
        "deliveries": 7,
        "distance": 58.2,
        "averageRating": 4.8,
        "averageTime": 24.1
      },
      {
        "day": "Wednesday",
        "deliveries": 6,
        "distance": 51.3,
        "averageRating": 4.7,
        "averageTime": 23.5
      },
      {
        "day": "Thursday",
        "deliveries": 8,
        "distance": 67.9,
        "averageRating": 4.9,
        "averageTime": 21.8
      },
      {
        "day": "Friday",
        "deliveries": 9,
        "distance": 72.4,
        "averageRating": 4.7,
        "averageTime": 25.2
      },
      {
        "day": "Saturday",
        "deliveries": 10,
        "distance": 85.1,
        "averageRating": 4.8,
        "averageTime": 23.9
      }
    ],
    "summary": {
      "totalDeliveries": 45,
      "totalDistanceCovered": 377.4,
      "averageCustomerRating": 4.8,
      "averageDeliveryTime": 23.5
    }
  }
}
```

### Response (period=monthly)

**Status Code:** 200 OK

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver performance fetched successfully",
  "data": {
    "period": "monthly",
    "startDate": "2024-03-01T00:00:00.000Z",
    "endDate": "2024-03-31T23:59:59.999Z",
    "summary": {
      "totalDeliveries": 187,
      "totalDistanceCovered": 1542.8,
      "averageCustomerRating": 4.7,
      "averageDeliveryTime": 24.2
    }
  }
}
```

### Response Fields

| Field | Type | Unit | Description |
|-------|------|------|-------------|
| `deliveries` | number | count | Total rides/deliveries/hirings completed |
| `distance` | number | km | Distance covered (calculated via Haversine) |
| `averageRating` | number | 1-5 | Average customer rating |
| `averageTime` | number | minutes | Average delivery/ride completion time |

### Data Sources

The API aggregates data from 4 service types:

1. **Ride Service** → `rides` table (status: COMPLETED)
2. **Courier Service** → `courierDelivery` table (status: DELIVERED)
3. **Freight Service** → `freightDelivery` table (status: DELIVERED)
4. **Driver Hiring** → `driverHiring` table (status: COMPLETED)

### Calculations

**Distance:**
```javascript
// Haversine formula for distance between two coordinates
const R = 6371; // Earth's radius in km
const dLat = (lat2 - lat1) * Math.PI / 180;
const dLon = (lon2 - lon1) * Math.PI / 180;
const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
          Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
          Math.sin(dLon/2) * Math.sin(dLon/2);
const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
const distance = R * c;
```

**Average Rating:**
```javascript
// From all rating tables: rideRating, deliveryRating, freightRating, hiringRating
const allRatings = [...rideRatings, ...deliveryRatings, ...freightRatings, ...hiringRatings];
const avgRating = allRatings.reduce((a, b) => a + b, 0) / allRatings.length;
```

**Average Time:**
```javascript
// Time in minutes
const duration = (completedAt - startedAt) / (1000 * 60);
```

### Error Responses

**401 Unauthorized:**
```json
{
  "success": false,
  "statusCode": 401,
  "message": "User not authenticated"
}
```

**400 Bad Request:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid period. Use 'daily' or 'monthly'"
}
```

**404 Not Found:**
```json
{
  "success": false,
  "statusCode": 404,
  "message": "Driver not found"
}
```

### Example Usage

**Request:**
```bash
curl -X GET "http://localhost:5000/api/v1/drivers/performance/stats?period=daily" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**JavaScript/TypeScript:**
```typescript
const getPerformance = async (period: 'daily' | 'monthly') => {
  const response = await fetch(
    `http://localhost:5000/api/v1/drivers/performance/stats?period=${period}`,
    {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    }
  );

  const data = await response.json();
  return data.data;
};

// Usage
const weeklyStats = await getPerformance('daily');
console.log('This week:', weeklyStats.summary);
```

### UI Display Examples

**Day-wise Chart:**
```javascript
// For Chart.js or Recharts
const chartData = {
  labels: performanceData.days.map(d => d.day),
  datasets: [
    {
      label: 'Deliveries',
      data: performanceData.days.map(d => d.deliveries),
      backgroundColor: 'rgba(75, 192, 192, 0.6)'
    },
    {
      label: 'Distance (km)',
      data: performanceData.days.map(d => d.distance),
      backgroundColor: 'rgba(153, 102, 255, 0.6)'
    }
  ]
};
```

**Summary Cards:**
```jsx
<div className="stats-grid">
  <StatCard
    icon="📦"
    title="Total Deliveries"
    value={summary.totalDeliveries}
    subtitle="This week"
  />
  <StatCard
    icon="🚗"
    title="Distance Covered"
    value={`${summary.totalDistanceCovered} km`}
    subtitle="This week"
  />
  <StatCard
    icon="⭐"
    title="Average Rating"
    value={summary.averageCustomerRating}
    subtitle="Out of 5"
  />
  <StatCard
    icon="⏱️"
    title="Avg Delivery Time"
    value={`${summary.averageDeliveryTime} min`}
    subtitle="Per delivery"
  />
</div>
```

---

## 3. Driver Earnings API

### Overview
New financial analytics API for drivers to view their earnings, withdrawable balance, and platform fees.

### Endpoint

```http
GET /api/v1/drivers/earnings/stats?period=daily
```

**Authentication:** Required (Bearer Token)
**Role:** USER (drivers have USER role)

### Query Parameters

| Parameter | Type | Required | Values | Description |
|-----------|------|----------|--------|-------------|
| `period` | string | Yes | `daily`, `weekly`, or `monthly` | Time period for earnings |

- `daily` → Last 7 days (day-wise breakdown)
- `weekly` → Last 4 weeks (week-wise breakdown)
- `monthly` → Last 12 months (month-wise breakdown)

### Response (period=daily)

**Status Code:** 200 OK

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver earnings fetched successfully",
  "data": {
    "period": "daily",
    "startDate": "2024-03-09T00:00:00.000Z",
    "endDate": "2024-03-15T23:59:59.999Z",
    "days": [
      {
        "day": "Sunday",
        "earning": 0
      },
      {
        "day": "Monday",
        "earning": 2150
      },
      {
        "day": "Tuesday",
        "earning": 3250
      },
      {
        "day": "Wednesday",
        "earning": 2890
      },
      {
        "day": "Thursday",
        "earning": 3580
      },
      {
        "day": "Friday",
        "earning": 4120
      },
      {
        "day": "Saturday",
        "earning": 4500
      }
    ],
    "summary": {
      "totalEarnings": 20490,
      "withdrawableBalance": 18441,
      "platformFee": 2049
    }
  }
}
```

### Response Fields

| Field | Type | Unit | Description |
|-------|------|------|-------------|
| `earning` | number | BDT | Total earnings for that day/week/month |
| `totalEarnings` | number | BDT | Sum of all earnings in period |
| `withdrawableBalance` | number | BDT | Amount available for withdrawal (90%) |
| `platformFee` | number | BDT | Platform commission (10%) |

### Earnings Calculation

```javascript
// Total earnings from all completed services
totalEarnings = sum(all finalPrice from completed rides/deliveries/hirings)

// Platform takes 10% commission
platformFee = totalEarnings * 0.10

// Driver receives 90%
withdrawableBalance = totalEarnings * 0.90
```

### Example Calculation

```
Total Earnings: ৳20,490
Platform Fee (10%): ৳2,049
Withdrawable Balance (90%): ৳18,441
```

### Data Sources

Aggregates `finalPrice` from:

1. **Ride Service** → `rides` (status: COMPLETED)
2. **Courier Service** → `courierDelivery` (status: DELIVERED)
3. **Freight Service** → `freightDelivery` (status: DELIVERED)
4. **Driver Hiring** → `driverHiring` (status: COMPLETED)

### Error Responses

**401 Unauthorized:**
```json
{
  "success": false,
  "statusCode": 401,
  "message": "User not authenticated"
}
```

**400 Bad Request:**
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Invalid period. Use 'daily', 'weekly', or 'monthly'"
}
```

**404 Not Found:**
```json
{
  "success": false,
  "statusCode": 404,
  "message": "Driver not found"
}
```

### Example Usage

**Request:**
```bash
curl -X GET "http://localhost:5000/api/v1/drivers/earnings/stats?period=daily" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

**JavaScript/TypeScript:**
```typescript
const getEarnings = async (period: 'daily' | 'weekly' | 'monthly') => {
  const response = await fetch(
    `http://localhost:5000/api/v1/drivers/earnings/stats?period=${period}`,
    {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    }
  );

  const data = await response.json();
  return data.data;
};

// Usage
const weeklyEarnings = await getEarnings('daily');
console.log('Withdrawable:', weeklyEarnings.summary.withdrawableBalance);
```

### UI Display Examples

**Earnings Chart:**
```javascript
// Bar chart for daily earnings
const chartData = {
  labels: earningsData.days.map(d => d.day),
  datasets: [
    {
      label: 'Daily Earnings (৳)',
      data: earningsData.days.map(d => d.earning),
      backgroundColor: 'rgba(75, 192, 192, 0.6)',
      borderColor: 'rgba(75, 192, 192, 1)',
      borderWidth: 1
    }
  ]
};
```

**Earnings Summary Cards:**
```jsx
<div className="earnings-summary">
  <EarningsCard
    icon="💰"
    title="Total Earnings"
    amount={summary.totalEarnings}
    currency="৳"
    color="green"
  />
  <EarningsCard
    icon="💵"
    title="Withdrawable Balance"
    amount={summary.withdrawableBalance}
    currency="৳"
    color="blue"
    action={
      <Button onClick={handleWithdraw}>
        Withdraw Now
      </Button>
    }
  />
  <EarningsCard
    icon="🏢"
    title="Platform Fee"
    amount={summary.platformFee}
    currency="৳"
    color="gray"
    subtitle="10% commission"
  />
</div>
```

**Breakdown Table:**
```jsx
<table>
  <thead>
    <tr>
      <th>Day</th>
      <th>Deliveries</th>
      <th>Earnings</th>
      <th>After Fee</th>
    </tr>
  </thead>
  <tbody>
    {earningsData.days.map((day) => (
      <tr key={day.day}>
        <td>{day.day}</td>
        <td>{day.deliveries}</td>
        <td>৳{day.earning}</td>
        <td>৳{(day.earning * 0.9).toFixed(2)}</td>
      </tr>
    ))}
  </tbody>
</table>
```

---

## 📊 Backend Implementation Details

### Files Modified

1. **`src/socket.ts`**
   - Enhanced `watch-ride` event handler
   - Added ride/driver/location data fetching
   - Returns comprehensive response

2. **`src/app/modules/Driver/driver.service.ts`**
   - Added `getDriverPerformance(userId, period)`
   - Added `getDriverEarnings(userId, period)`
   - Haversine distance calculation
   - Multi-service aggregation

3. **`src/app/modules/Driver/driver.controller.ts`**
   - Added `getDriverPerformance` controller
   - Added `getDriverEarnings` controller
   - Query param validation

4. **`src/app/modules/Driver/driver.route.ts`**
   - Added `GET /performance/stats` route
   - Added `GET /earnings/stats` route
   - Protected with auth middleware

### Database Queries

**Performance Stats:**
```prisma
// Aggregates from 4 tables
- rides (status: COMPLETED)
- courierDelivery (status: DELIVERED)
- freightDelivery (status: DELIVERED)
- driverHiring (status: COMPLETED)

// Includes relations:
- rideRatings
- deliveryRatings
- freightRatings
- hiringRatings
```

**Earnings Stats:**
```prisma
// Fetches finalPrice from:
- rides.finalPrice
- courierDelivery.finalPrice
- freightDelivery.finalPrice
- driverHiring.finalPrice

// Groups by completedAt date
```

### Performance Considerations

**Optimization:**
- Date range filtering at DB level
- Indexed fields: `driverId`, `status`, `completedAt`
- Aggregation done in application layer
- No N+1 queries (uses includes)

**Caching Recommendations:**
```javascript
// Cache daily stats for 1 hour (rarely changes)
redis.setex(`driver:${driverId}:performance:daily`, 3600, JSON.stringify(stats));

// Cache monthly stats for 24 hours
redis.setex(`driver:${driverId}:performance:monthly`, 86400, JSON.stringify(stats));
```

---

## 🔐 Security & Permissions

All new APIs require:
- ✅ Valid JWT token
- ✅ `UserRole.USER` (drivers also have USER role)
- ✅ Owner-only access (userId from token)

**Authorization Flow:**
```
1. User logs in → Token issued with userId
2. Request made with Authorization header
3. auth() middleware validates token
4. Controller extracts req.user.id
5. Service fetches only own driver data
```

---

## 🧪 Testing

### Postman Collection

**Performance API:**
```json
{
  "name": "Get Driver Performance (Daily)",
  "request": {
    "method": "GET",
    "url": "{{baseUrl}}/drivers/performance/stats?period=daily",
    "header": [
      {
        "key": "Authorization",
        "value": "Bearer {{driverToken}}"
      }
    ]
  }
}
```

**Earnings API:**
```json
{
  "name": "Get Driver Earnings (Daily)",
  "request": {
    "method": "GET",
    "url": "{{baseUrl}}/drivers/earnings/stats?period=daily",
    "header": [
      {
        "key": "Authorization",
        "value": "Bearer {{driverToken}}"
      }
    ]
  }
}
```

### Test Data Requirements

For testing, ensure:
- ✅ Driver has completed rides/deliveries
- ✅ Rides have `completedAt` timestamps
- ✅ Rides have `finalPrice` set
- ✅ Some rides have ratings (optional)

**Sample Test Data:**
```sql
-- Create test completed rides
INSERT INTO rides (driverId, status, finalPrice, completedAt, ...)
VALUES
  ('driver001', 'COMPLETED', 500, NOW() - INTERVAL 1 DAY, ...),
  ('driver001', 'COMPLETED', 650, NOW() - INTERVAL 2 DAY, ...),
  ('driver001', 'COMPLETED', 800, NOW() - INTERVAL 3 DAY, ...);
```

---

## 📱 Mobile App Integration

### React Native Example

```typescript
// Performance Stats Hook
const useDriverPerformance = (period: 'daily' | 'monthly') => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { token } = useAuth();

  useEffect(() => {
    const fetchPerformance = async () => {
      try {
        const response = await fetch(
          `${API_URL}/drivers/performance/stats?period=${period}`,
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );
        const json = await response.json();
        setData(json.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchPerformance();
  }, [period, token]);

  return { data, loading };
};

// Earnings Stats Hook
const useDriverEarnings = (period: 'daily' | 'weekly' | 'monthly') => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { token } = useAuth();

  useEffect(() => {
    const fetchEarnings = async () => {
      try {
        const response = await fetch(
          `${API_URL}/drivers/earnings/stats?period=${period}`,
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );
        const json = await response.json();
        setData(json.data);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchEarnings();
  }, [period, token]);

  return { data, loading };
};

// Usage in component
const DriverAnalyticsScreen = () => {
  const { data: performance } = useDriverPerformance('daily');
  const { data: earnings } = useDriverEarnings('daily');

  return (
    <ScrollView>
      <PerformanceChart data={performance} />
      <EarningsChart data={earnings} />
      <WithdrawButton amount={earnings?.summary.withdrawableBalance} />
    </ScrollView>
  );
};
```

---

## 🎯 Future Enhancements

**Potential improvements:**

1. **Performance API:**
   - Add week-over-week comparison
   - Include peak hours analysis
   - Add service-type breakdown (ride vs courier vs freight)
   - Export to CSV/PDF

2. **Earnings API:**
   - Add payment history
   - Include withdrawal requests
   - Tax calculation (if applicable)
   - Earnings forecast based on trends

3. **Watching-Ride Event:**
   - Include estimated time of arrival (ETA)
   - Add traffic data
   - Include stop-by-stop progress for multi-stop rides

---

**Documentation Version**: 2.1
**Last Updated**: 2026-04-05
**Author**: HDPRO4 Backend Team
