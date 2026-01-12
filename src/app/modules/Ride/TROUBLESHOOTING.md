# Ride - Troubleshooting Guide

## Issue: No Nearby Rides Found

### Quick Checklist

**1. Driver Location Not Updated**

- Before checking available rides, always update driver location first
- Use Postman: `POST /api/v1/drivers/update-location`
- Body:
  ```json
  {
    "driverId": "your_driver_id",
    "location": {
      "lat": 23.8103,
      "lng": 90.4125
    }
  }
  ```
- Run: `npm run ride:debug` to verify driver is in Redis

**2. No Rides Created Yet**

- Check if any rides exist: `npm run ride:debug`
- If "ALL RIDES IN DATABASE" shows 0, create a ride first
- Use Postman: `POST /api/v1/rides` with userId, pickup, destination, offeredPrice

**3. Driver Too Far from Rides**

- Rides are only shown within **10km radius** of driver
- Check distances in debug output:
  ```
  📏 DISTANCES FROM DRIVERS TO PENDING RIDES:
    Driver driver:ID:
      Location: (23.8103, 90.4125)
      → Ride ID: 5.23km (✅ WITHIN 10KM)
  ```
- If distance > 10km, update driver location closer to ride

**4. Ride Already Has a Driver Assigned**

- Only rides with `driverId: null` are shown
- Check: `npm run ride:debug`
- "PENDING/NEGOTIATING RIDES" should include the ride

**5. Ride Not in PENDING or NEGOTIATING Status**

- Available rides must be in PENDING or NEGOTIATING status
- Once accepted, they won't show in available list
- Check status: `npm run ride:debug` under "ALL RIDES"

---

## Debug Steps

### Step 1: Run Debug Script

```bash
npm run ride:debug
```

This will show:

- ✅ All drivers in Redis with their locations
- ✅ All rides in database with status
- ✅ Pending rides waiting for drivers
- ✅ Distance calculations from each driver to each ride

### Step 2: Check Redis Directly

```bash
docker exec redis-server redis-cli ZRANGE drivers:live 0 -1 WITHSCORES
```

### Step 3: Test Endpoint Manually

```bash
curl "http://localhost:3000/api/v1/rides/available?driverId=YOUR_DRIVER_ID"
```

---

## Common Scenarios

### Scenario A: "Driver location not found"

**Problem**: Driver hasn't updated location
**Solution**:

```bash
# Update driver location first
curl -X POST http://localhost:3000/api/v1/drivers/update-location \
  -H "Content-Type: application/json" \
  -d '{
    "driverId": "your_driver_id",
    "location": {"lat": 23.8103, "lng": 90.4125}
  }'
```

### Scenario B: "No rides found" (but debug shows pending rides exist)

**Problem**: All nearby rides might be too far or already assigned
**Solution**:

1. Create a new ride closer to driver
2. Or update driver location to match existing ride

### Scenario C: Ride shows in database but not in available list

**Problem**: Ride status is not PENDING/NEGOTIATING, or driverId is set
**Solution**:

```bash
npm run ride:debug  # Check the PENDING/NEGOTIATING section
```

---

## Quick Fix Flow

1. **Terminal 1**: Start dev server

   ```bash
   npm run dev
   ```

2. **Terminal 2**: Update driver location

   ```bash
   curl -X POST http://localhost:3000/api/v1/drivers/update-location \
     -H "Content-Type: application/json" \
     -d '{
       "driverId": "696364cdd8c20f6ba7102192",
       "location": {"lat": 23.8103, "lng": 90.4125}
     }'
   ```

3. **Terminal 3**: Create a ride

   ```bash
   curl -X POST http://localhost:3000/api/v1/rides \
     -H "Content-Type: application/json" \
     -d '{
       "userId": "676bf4cdd8c20f6ba7102192",
       "pickup": {"lat": 23.8103, "lng": 90.4125, "address": "Gulshan"},
       "destination": {"lat": 23.7461, "lng": 90.3742, "address": "Motijheel"},
       "offeredPrice": 350
     }'
   ```

4. **Terminal 2**: Check available rides

   ```bash
   curl "http://localhost:3000/api/v1/rides/available?driverId=696364cdd8c20f6ba7102192"
   ```

5. **Terminal 2**: Verify with debug
   ```bash
   npm run ride:debug
   ```

---

## Expected Output

### Before Creating Ride

```
📍 DRIVERS IN REDIS:
Found 1 drivers in Redis
  driver:696364cdd8c20f6ba7102192:
    lat: '23.8103'
    lng: '90.4125'

📋 ALL RIDES IN DATABASE:
Found 0 rides total

⏳ PENDING/NEGOTIATING RIDES (without driver):
Found 0 pending rides
```

### After Creating Ride

```
📍 DRIVERS IN REDIS:
Found 1 drivers in Redis

📋 ALL RIDES IN DATABASE:
Found 1 rides total
  id: '69648cd717155ef280a4ca95'
  status: 'PENDING'

⏳ PENDING/NEGOTIATING RIDES (without driver):
Found 1 pending rides

📏 DISTANCES FROM DRIVERS TO PENDING RIDES:
  Driver driver:696364cdd8c20f6ba7102192:
    Location: (23.8103, 90.4125)
    → Ride 69648cd717155ef280a4ca95: 0.12km (✅ WITHIN 10KM)
```

Then when you call `GET /rides/available?driverId=696364cdd8c20f6ba7102192`, you should see the ride in the response.

---

## Still Stuck?

Check the dev server console for error messages:

- Look for "allPendingRides found: X"
- Check "distance ===> X.XX"
- If distance > 10, update driver location or move pickup closer

Or run `npm run ride:debug` with all three preconditions met:

- ✅ Driver has updated location in Redis
- ✅ At least 1 ride exists in database
- ✅ Ride is in PENDING status with driverId = null
