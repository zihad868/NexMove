# Testing Criteria for Uber-Practice Ride-Sharing System

> ⚠️ Socket.IO real-time tests are deprecated. Notifications now use FCM push + persisted inbox. Update any socket-specific steps to the new delivery model.

## Table of Contents

1. [Unit Testing](#unit-testing)
2. [Integration Testing](#integration-testing)
3. [End-to-End Testing](#end-to-end-testing)
4. [Performance Testing](#performance-testing)
5. [Security Testing](#security-testing)
6. [Socket.IO Real-Time Testing](#socketio-real-time-testing)
7. [Redis Data Consistency Testing](#redis-data-consistency-testing)

---

## Unit Testing

### Authentication Module

#### User Registration

- [ ] Should successfully create a new user with valid credentials
- [ ] Should hash password before storing
- [ ] Should fail with duplicate email
- [ ] Should fail with invalid email format
- [ ] Should fail with password shorter than minimum length
- [ ] Should fail without required fields (name, email, password)

#### User Login

- [ ] Should return JWT token with valid credentials
- [ ] Should fail with incorrect password
- [ ] Should fail with non-existent email
- [ ] Should fail with empty credentials

#### Driver Registration

- [ ] Should create driver profile with valid data
- [ ] Should require licenseNumber and vehicleDetails
- [ ] Should set user role to DRIVER
- [ ] Should create both User and Driver records in transaction

### Ride Service

#### Create Ride

- [ ] Should create ride with valid pickup and destination
- [ ] Should create ride with multiple stops
- [ ] Should fail if user doesn't exist
- [ ] Should fail if offeredPrice is 0 or negative
- [ ] Should find nearby drivers within 7km radius
- [ ] **Should only notify drivers with status ONLINE_AVAILABLE**
- [ ] **Should not notify drivers with status IN_RIDE**
- [ ] **Should not notify drivers with status OFFLINE**
- [ ] Should return count of notified drivers
- [ ] Should create RideStop records for each stop

#### Get Available Rides for Driver

- [ ] Should return rides within driver's radius
- [ ] Should only return PENDING and NEGOTIATING rides
- [ ] Should exclude rides that already have a driver assigned
- [ ] Should calculate distance from driver's location
- [ ] Should fail if driver location not found in Redis
- [ ] Should include driver's last offer if exists

#### Make Counter Offer

- [ ] Should create offer with valid data
- [ ] Should fail if ride doesn't exist
- [ ] Should fail if ride is already ACCEPTED or IN_PROGRESS
- [ ] Should fail if ride assigned to another driver
- [ ] Should fail if driver doesn't exist
- [ ] Should update ride status to NEGOTIATING
- [ ] Should notify user about new offer
- [ ] Should allow same driver to make multiple offers

#### Accept Counter Offer

- [ ] Should assign driver to ride
- [ ] Should set finalPrice to offer's price
- [ ] Should update ride status to ACCEPTED
- [ ] **Should set driver status to IN_RIDE**
- [ ] Should mark accepted offer as ACCEPTED
- [ ] Should reject all other pending offers
- [ ] Should notify driver of acceptance
- [ ] Should fail if user doesn't own the ride
- [ ] Should fail if offer is not PENDING

#### Accept Ride Directly

- [ ] Should assign driver without negotiation
- [ ] Should set finalPrice to ride's offeredPrice
- [ ] Should update status to ACCEPTED
- [ ] **Should set driver status to IN_RIDE**
- [ ] Should reject all pending offers
- [ ] Should fail if ride already has a different driver
- [ ] Should fail if ride is not PENDING or NEGOTIATING

#### Update Ride Status

- [ ] Should update status from ACCEPTED to IN_PROGRESS
- [ ] Should set startedAt when starting ride
- [ ] Should notify user when ride starts
- [ ] Should update status from IN_PROGRESS to COMPLETED
- [ ] Should set completedAt when completing ride
- [ ] **Should set driver status to ONLINE_AVAILABLE on completion**
- [ ] Should notify both parties on completion
- [ ] Should handle CANCELLED status
- [ ] **Should set driver status to ONLINE_AVAILABLE on cancellation**
- [ ] Should fail if requester is not user or driver
- [ ] Should calculate ride duration correctly

### Location Tracking Service

#### Update Driver Location

- [ ] Should store location in Redis hash
- [ ] Should add driver to geo-spatial index
- [ ] Should update lastUpdated timestamp
- [ ] Should set isOnline to true
- [ ] Should broadcast location if rideId provided
- [ ] Should set TTL for location data

#### Get Driver Location

- [ ] Should return location if exists
- [ ] Should return null if location not found
- [ ] Should parse lat/lng as floats
- [ ] Should include isOnline status

#### Get Nearby Drivers

- [ ] Should find drivers within specified radius
- [ ] Should return drivers sorted by distance
- [ ] Should respect limit parameter
- [ ] Should include distance and coordinates

#### Driver Status Management

- [ ] **Should set driver status to ONLINE_AVAILABLE, IN_RIDE, or OFFLINE**
- [ ] **Should get current driver status**
- [ ] **Should correctly identify if driver is available**
- [ ] **Should default to OFFLINE if no status set**

### Notification Service

#### Send Notification

- [ ] Should create notification in database
- [ ] Should publish to Redis channel
- [ ] Should emit via Socket.IO
- [ ] Should store in recent notifications list
- [ ] Should not fail main operation if notification fails

#### Notify Nearby Drivers

- [ ] Should send notifications to all provided driver IDs
- [ ] Should include ride details in notification
- [ ] Should use RIDE_REQUESTED notification type

#### Notify Offer Events

- [ ] Should notify user when driver makes offer
- [ ] Should notify driver when offer accepted
- [ ] Should notify user when offer rejected
- [ ] Should include relevant details in each notification

---

## Integration Testing

### Complete Ride Flow - User Accepts Counter Offer

#### Setup

- Create test user and driver accounts
- Set driver location and status to ONLINE_AVAILABLE

#### Test Flow

1. **User creates ride**
   - [ ] Ride created with status PENDING
   - [ ] Driver receives notification
   - [ ] Ride appears in driver's available rides list

2. **Driver makes counter offer**
   - [ ] Offer created with status PENDING
   - [ ] Ride status changes to NEGOTIATING
   - [ ] User receives notification

3. **User accepts offer**
   - [ ] Ride status changes to ACCEPTED
   - [ ] Driver assigned to ride
   - [ ] Final price set
   - [ ] **Driver status changes to IN_RIDE**
   - [ ] Other offers rejected
   - [ ] Both parties notified

4. **Driver starts ride**
   - [ ] Status changes to IN_PROGRESS
   - [ ] startedAt timestamp set
   - [ ] User notified

5. **Driver completes ride**
   - [ ] Status changes to COMPLETED
   - [ ] completedAt timestamp set
   - [ ] **Driver status changes to ONLINE_AVAILABLE**
   - [ ] Both parties notified
   - [ ] Duration calculated

### Complete Ride Flow - Driver Accepts Original Price

#### Test Flow

1. **User creates ride with price**
   - [ ] Driver receives notification

2. **Driver accepts without negotiation**
   - [ ] Ride status changes to ACCEPTED
   - [ ] **Driver status changes to IN_RIDE**
   - [ ] Final price equals offered price

3. **Continue to completion**
   - [ ] Same as above flow

### Multi-Stop Ride Flow

1. **User creates ride with 3 stops**
   - [ ] All stops created in correct sequence
   - [ ] Stops have PENDING status

2. **Driver reaches each stop**
   - [ ] Stop status updates to REACHED
   - [ ] Both parties notified
   - [ ] Next stop remains PENDING

3. **Ride completes**
   - [ ] All stops marked as COMPLETED
   - [ ] Final destination reached

### Ride Cancellation Flow

#### User Cancels Before Driver Accepts

- [ ] Ride status changes to CANCELLED
- [ ] All pending offers rejected
- [ ] Driver not assigned, status unchanged

#### User Cancels After Driver Accepts

- [ ] Ride status changes to CANCELLED
- [ ] **Driver status returns to ONLINE_AVAILABLE**
- [ ] Driver notified

#### Driver Cancels

- [ ] Ride status changes to CANCELLED
- [ ] **Driver status returns to ONLINE_AVAILABLE**
- [ ] User notified
- [ ] Driver unassigned from ride

### Driver Availability During Active Ride

1. **Driver accepts ride**
   - [ ] Driver status set to IN_RIDE

2. **Another user creates ride nearby**
   - [ ] **Driver with IN_RIDE status NOT notified**
   - [ ] **Driver does NOT appear in available rides**

3. **Driver completes first ride**
   - [ ] Driver status returns to ONLINE_AVAILABLE

4. **New ride created**
   - [ ] **Driver now receives notification**

---

## End-to-End Testing

### User Journey - Successful Ride

1. **Setup Phase**
   - [ ] User registers and logs in
   - [ ] Driver registers and logs in
   - [ ] Driver updates location (status set to ONLINE_AVAILABLE)
   - [ ] Both connect to Socket.IO and identify

2. **Request Phase**
   - [ ] User creates ride via API
   - [ ] Driver receives real-time notification via socket
   - [ ] Driver fetches available rides via API

3. **Negotiation Phase**
   - [ ] Driver makes counter offer via API
   - [ ] User receives notification via socket
   - [ ] User accepts offer via API
   - [ ] Driver receives acceptance notification
   - [ ] **Verify driver status is IN_RIDE**

4. **Tracking Phase**
   - [ ] User subscribes to ride location updates
   - [ ] Driver emits location updates via socket
   - [ ] User receives real-time location updates
   - [ ] ETA calculated and updated

5. **Ride Execution Phase**
   - [ ] Driver updates status to IN_PROGRESS
   - [ ] Driver emits location updates during ride
   - [ ] If stops exist, driver marks each stop as reached
   - [ ] User receives all status updates

6. **Completion Phase**
   - [ ] Driver marks ride as COMPLETED
   - [ ] Both parties receive completion notification
   - [ ] **Verify driver status returns to ONLINE_AVAILABLE**
   - [ ] Payment processed (if integrated)

### Multiple Concurrent Rides

1. **Setup**
   - [ ] 3 users, 2 drivers online
   - [ ] All connected via Socket.IO

2. **Scenario**
   - [ ] User 1 creates ride → Driver 1 accepts → Status: IN_RIDE
   - [ ] User 2 creates ride → Only Driver 2 notified (Driver 1 busy)
   - [ ] Driver 2 accepts → Status: IN_RIDE
   - [ ] User 3 creates ride → No drivers available
   - [ ] Driver 1 completes ride → Status: ONLINE_AVAILABLE
   - [ ] User 3's ride now visible to Driver 1

---

## Performance Testing

### Load Testing

#### Concurrent Ride Requests

- [ ] 100 concurrent users create rides
- [ ] System finds nearby drivers < 500ms per request
- [ ] Notifications delivered < 1s
- [ ] No duplicate notifications sent

#### High-Frequency Location Updates

- [ ] 50 drivers emit location every 5 seconds
- [ ] Redis geo-spatial queries respond < 100ms
- [ ] Location broadcasts delivered < 500ms
- [ ] No location data loss

#### Driver Status Filtering Performance

- [ ] **Test with 1000 drivers in Redis**
- [ ] **Filter to available drivers < 200ms**
- [ ] **Status checks execute in parallel efficiently**

### Stress Testing

#### Redis Under Load

- [ ] 1000 simultaneous geo-spatial queries
- [ ] 500 drivers updating location simultaneously
- [ ] 100 rides being created per second
- [ ] System remains responsive

#### Database Under Load

- [ ] 1000 concurrent ride creations
- [ ] 500 offer acceptances (with transactions)
- [ ] 200 status updates simultaneously
- [ ] No deadlocks or race conditions

### Scalability Testing

#### Horizontal Scaling

- [ ] Multiple server instances with Redis adapter
- [ ] Socket.IO events broadcast across instances
- [ ] Session persistence maintained
- [ ] Load balanced evenly

---

## Security Testing

### Authentication & Authorization

#### JWT Token Security

- [ ] Token expires after set duration
- [ ] Invalid tokens rejected
- [ ] Expired tokens rejected
- [ ] Token required for protected routes

#### Role-Based Access Control

- [ ] Drivers can only access driver-specific endpoints
- [ ] Users can only modify their own rides
- [ ] Drivers can only accept rides, not create them
- [ ] Admin routes protected (if exists)

### Input Validation

#### Ride Creation

- [ ] SQL injection attempts blocked
- [ ] XSS attempts sanitized
- [ ] Invalid coordinates rejected
- [ ] Negative prices rejected

#### Location Updates

- [ ] Invalid lat/lng ranges rejected (lat: -90 to 90, lng: -180 to 180)
- [ ] Non-numeric values rejected
- [ ] Missing required fields rejected

### Data Privacy

#### Sensitive Information

- [ ] Passwords never returned in API responses
- [ ] JWT tokens not logged
- [ ] User phone numbers only visible to matched driver/user
- [ ] Location history properly scoped

---

## Socket.IO Real-Time Testing

### Connection Management

#### Initial Connection

- [ ] Client connects successfully
- [ ] Identify event properly registers user
- [ ] User joins correct rooms (user:{id}, role-based)
- [ ] Multiple connections for same user handled

#### Disconnection Handling

- [ ] Client disconnects gracefully
- [ ] Location updates stop when driver disconnects
- [ ] Reconnection properly restores state
- [ ] Rooms cleaned up after disconnect

### Event Delivery

#### Notification Events

- [ ] RIDE_REQUESTED delivered to all nearby available drivers
- [ ] OFFER_RECEIVED delivered only to ride owner
- [ ] OFFER_ACCEPTED delivered to correct driver
- [ ] RIDE_COMPLETED delivered to both parties

#### Location Update Events

- [ ] driver-location event stores in Redis
- [ ] location-update broadcast to ride room
- [ ] Only users watching ride receive updates
- [ ] Invalid location data triggers error event

#### Error Handling

- [ ] Invalid event data returns error event
- [ ] Missing required fields returns error event
- [ ] Unauthorized actions return error event

### Room Management

#### User-Specific Rooms

- [ ] user:{userId} room properly created
- [ ] Only target user receives private notifications
- [ ] Multiple sessions for same user all receive events

#### Ride-Specific Rooms

- [ ] ride:{rideId} room created on watch-ride event
- [ ] All watchers receive location updates
- [ ] User removed from room on unwatch-ride
- [ ] Room cleaned up when ride completes

---

## Redis Data Consistency Testing

### Geo-Spatial Data

#### Driver Location Accuracy

- [ ] Location stored correctly in drivers:live
- [ ] Geo-radius queries return correct drivers
- [ ] Distance calculations accurate within margin
- [ ] Outdated locations cleaned up (TTL)

#### Data Persistence

- [ ] Location survives application restart
- [ ] TTL properly set and enforced
- [ ] Expired keys removed from geo-spatial index

### Driver Status Consistency

#### Status Transitions

- [ ] **Status properly set on ride acceptance**
- [ ] **Status restored on ride completion**
- [ ] **Status restored on ride cancellation**
- [ ] **Status survives location updates during ride**

#### Edge Cases

- [ ] **App crash during ride doesn't leave driver in IN_RIDE**
- [ ] **Multiple rapid status changes handled correctly**
- [ ] **Status query returns correct value immediately after set**

### Hash Data Integrity

#### Driver Hash Structure

- [ ] All required fields present (lat, lng, lastUpdated, isOnline, status)
- [ ] Data types correct (lat/lng as strings, isOnline as "true"/"false")
- [ ] Concurrent updates don't corrupt data
- [ ] Hash deleted properly when needed

### Notification Cache

#### Recent Notifications List

- [ ] Newest notifications at list head
- [ ] List trimmed to 100 items
- [ ] TTL set to 24 hours
- [ ] Expired notifications cleaned up

---

## Test Data Requirements

### Minimum Test Dataset

#### Users

- [ ] 5 regular users (different locations)
- [ ] 5 drivers (various locations, vehicle types)
- [ ] 1 user with multiple completed rides
- [ ] 1 driver with completed rides

#### Rides

- [ ] 2 PENDING rides
- [ ] 2 ACCEPTED rides with different drivers
- [ ] 2 IN_PROGRESS rides
- [ ] 5 COMPLETED rides with various outcomes
- [ ] 2 CANCELLED rides
- [ ] 3 rides with multiple stops

#### Locations

- [ ] Test coordinates covering 10km radius
- [ ] Edge cases (exactly at boundary, just outside)
- [ ] Urban area (high driver density)
- [ ] Suburban area (low driver density)

---

## Test Environment Setup

### Prerequisites

- [ ] PostgreSQL database with test schema
- [ ] Redis server with isolated test database (e.g., db 1)
- [ ] Socket.IO test client library
- [ ] Mocked payment gateway (if integrated)

### Configuration

- [ ] Test environment variables (.env.test)
- [ ] Shorter JWT expiration for faster testing
- [ ] Lower geo-radius for predictable results
- [ ] Disabled email/SMS in test mode

### Cleanup

- [ ] Database cleared before each test suite
- [ ] Redis flushed between test suites
- [ ] Test files uploaded to storage cleaned up
- [ ] Socket connections properly closed

---

## Continuous Integration

### Pre-Commit Checks

- [ ] Linting passes (ESLint)
- [ ] Type checking passes (TypeScript)
- [ ] Unit tests pass
- [ ] Code coverage > 70%

### CI Pipeline

- [ ] Install dependencies
- [ ] Run linter
- [ ] Run type checker
- [ ] Run unit tests
- [ ] Run integration tests
- [ ] Generate coverage report
- [ ] Build Docker image (if applicable)

### Deployment Checks

- [ ] All tests pass on staging
- [ ] Performance benchmarks met
- [ ] No security vulnerabilities (npm audit)
- [ ] Database migrations run successfully

---

## Manual Testing Checklist

### Critical User Flows

- [ ] User can register, login, and create ride
- [ ] Driver receives ride notification in real-time
- [ ] Negotiation flow works end-to-end
- [ ] Location tracking updates smoothly
- [ ] Ride completion processes correctly
- [ ] **Driver cannot receive new rides while in active ride**

### Mobile/Browser Compatibility

- [ ] Socket.IO works on mobile browsers
- [ ] Location permissions handled correctly
- [ ] Real-time updates work on poor connection
- [ ] Notifications displayed properly

### Error Scenarios

- [ ] No nearby drivers found
- [ ] Driver cancels after accepting
- [ ] User cancels during ride
- [ ] Network disconnection during critical operation
- [ ] Redis/Database temporarily unavailable

---

## Success Criteria

A test suite is considered complete and passing when:

1. **Code Coverage**: Minimum 70% overall, 80% for critical paths
2. **Performance**: All API endpoints respond < 1s under normal load
3. **Reliability**: Zero data inconsistencies in 1000 test runs
4. **Real-Time**: Socket events delivered < 1s 99% of the time
5. **Driver Status**: 100% accuracy in filtering available vs busy drivers
6. **Security**: Zero critical vulnerabilities, all inputs validated
7. **Scalability**: System handles 10x expected load without degradation

---

## Future Testing Enhancements

- [ ] Automated E2E tests with Cypress or Playwright
- [ ] Visual regression testing for notifications
- [ ] Chaos engineering (random service failures)
- [ ] Penetration testing for security
- [ ] A/B testing framework for features
- [ ] Load testing with realistic traffic patterns
- [ ] Mobile app integration testing
- [ ] Webhook reliability testing (payment, SMS, etc.)
