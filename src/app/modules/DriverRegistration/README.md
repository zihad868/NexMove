# Driver Registration System - Ride Service

## Overview

Complete driver registration system supporting multi-step registration flow for ride service drivers with document verification, driver's license validation, and vehicle information collection.

## Database Schema

### Core Models

#### DriverRegistration

Main registration record tracking the entire registration process.

```prisma
- id: String (Primary Key)
- driverId: String (Foreign Key, unique)
- registrationRole: DriverRegistrationRole (RIDE_SERVICE, COURIER_SERVICE, etc.)
- status: RegistrationStatus (PENDING, APPROVED, REJECTED)
- currentStep: RegistrationStep (tracks progress)
- rejectionReason: String (optional, for rejected registrations)
- relations: personalInfo, documentVerification, driverLicense, vehicleInformation, vehicleDocuments
```

#### DriverPersonalInfo

Personal details of the driver.

```prisma
- id: String (Primary Key)
- registrationId: String (Foreign Key, unique)
- firstName: String
- middleName: String (optional)
- lastName: String
- dateOfBirth: DateTime
- nationality: String (default: "Nigeria")
- fullAddress: String
- city: String
- postalCode: String
- country: String (default: "Nigeria")
```

#### DriverDocumentVerification

Identity verification document details.

```prisma
- id: String (Primary Key)
- registrationId: String (Foreign Key, unique)
- issuingCountry: String (default: "Nigeria")
- documentType: DocumentType (NIN, PASSPORT, ID_CARD)
- nin: String (optional, for NIN document type)
- passportPhotoUrl: String (optional, for PASSPORT document type)
- idCardFrontUrl: String (optional, for ID_CARD document type)
- idCardBackUrl: String (optional, for ID_CARD document type)
- privacyPolicyAccepted: Boolean
```

#### DriverLicense

Driver's license information.

```prisma
- id: String (Primary Key)
- registrationId: String (Foreign Key, unique)
- licenseNumber: String
- expiryDate: DateTime
- licensePhotoUrl: String
- selfiePhotoUrl: String (selfie with license)
```

#### VehicleInformation

Vehicle details.

```prisma
- id: String (Primary Key)
- registrationId: String (Foreign Key, unique)
- carBrand: String
- carModel: String
- licensePlateNumber: String
- carColor: String
```

#### VehicleDocuments

Vehicle registration and compliance documents.

```prisma
- id: String (Primary Key)
- registrationId: String (Foreign Key, unique)
- vehicleRegistrationUrl: String
- roadworthinessCertUrl: String (optional)
```

## Enums

### DriverRegistrationRole

```
- RIDE_SERVICE
- COURIER_SERVICE
- DRIVER
- FREIGHT_SERVICE
- ARTISAN
```

### RegistrationStatus

```
- PENDING (awaiting admin review)
- APPROVED (registration approved)
- REJECTED (registration rejected)
```

### RegistrationStep

```
- PERSONAL_INFO
- DOCUMENT_VERIFICATION
- DRIVER_LICENSE
- VEHICLE_INFORMATION
- VEHICLE_DOCUMENTS
- COMPLETED
```

### DocumentType

```
- NIN (National Identity Number)
- PASSPORT
- ID_CARD
```

## API Endpoints

### 1. Initialize Registration

**POST** `/api/v1/driver-registration/initialize`

Initializes a new driver registration process.

**Request Body:**

```json
{
  "registrationRole": "RIDE_SERVICE"
}
```

**Response:**

```json
{
  "id": "reg_123",
  "driverId": "driver_123",
  "registrationRole": "RIDE_SERVICE",
  "status": "PENDING",
  "currentStep": "PERSONAL_INFO",
  "createdAt": "2026-01-25T10:00:00Z",
  "updatedAt": "2026-01-25T10:00:00Z"
}
```

---

### 2. Save Personal Information

**POST** `/api/v1/driver-registration/:registrationId/personal-info`

Saves driver's personal information and advances to next step.

**Request Body:**

```json
{
  "firstName": "John",
  "middleName": "Peter",
  "lastName": "Doe",
  "dateOfBirth": "1990-05-15",
  "nationality": "Nigeria",
  "fullAddress": "123 Main Street, Apt 4B",
  "city": "Lagos",
  "postalCode": "100001",
  "country": "Nigeria"
}
```

**Validations:**

- All required fields must be provided
- Driver must be at least 18 years old
- Valid address format required

**Response:**

```json
{
  "id": "info_123",
  "registrationId": "reg_123",
  "firstName": "John",
  "middleName": "Peter",
  "lastName": "Doe",
  "dateOfBirth": "1990-05-15T00:00:00Z",
  "nationality": "Nigeria",
  "fullAddress": "123 Main Street, Apt 4B",
  "city": "Lagos",
  "postalCode": "100001",
  "country": "Nigeria",
  "createdAt": "2026-01-25T10:05:00Z",
  "updatedAt": "2026-01-25T10:05:00Z"
}
```

---

### 3. Save Document Verification

**POST** `/api/v1/driver-registration/:registrationId/document-verification`

Saves document verification details. Document type specific:

- **NIN**: Requires `nin` field
- **PASSPORT**: Requires `passportPhotoUrl`
- **ID_CARD**: Requires both `idCardFrontUrl` and `idCardBackUrl`

**Request Body Example (NIN):**

```json
{
  "issuingCountry": "Nigeria",
  "documentType": "NIN",
  "nin": "12345678901",
  "privacyPolicyAccepted": true
}
```

**Request Body Example (Passport):**

```json
{
  "issuingCountry": "Nigeria",
  "documentType": "PASSPORT",
  "passportPhotoUrl": "https://example.com/passport.jpg",
  "privacyPolicyAccepted": true
}
```

**Request Body Example (ID Card):**

```json
{
  "issuingCountry": "Nigeria",
  "documentType": "ID_CARD",
  "idCardFrontUrl": "https://example.com/id-front.jpg",
  "idCardBackUrl": "https://example.com/id-back.jpg",
  "privacyPolicyAccepted": true
}
```

**Validations:**

- Privacy policy must be accepted
- Document type specific fields must be provided
- Valid image URLs required

---

### 4. Save Driver's License

**POST** `/api/v1/driver-registration/:registrationId/driver-license`

Saves driver's license information.

**Request Body:**

```json
{
  "licenseNumber": "XY123456",
  "expiryDate": "2028-06-02",
  "licensePhotoUrl": "https://example.com/license.jpg",
  "selfiePhotoUrl": "https://example.com/selfie-with-license.jpg"
}
```

**Validations:**

- License must not be expired
- Both photo URLs must be valid
- License number must be provided

**Response:**

```json
{
  "id": "license_123",
  "registrationId": "reg_123",
  "licenseNumber": "XY123456",
  "expiryDate": "2028-06-02T00:00:00Z",
  "licensePhotoUrl": "https://example.com/license.jpg",
  "selfiePhotoUrl": "https://example.com/selfie-with-license.jpg",
  "createdAt": "2026-01-25T10:15:00Z",
  "updatedAt": "2026-01-25T10:15:00Z"
}
```

---

### 5. Save Vehicle Information

**POST** `/api/v1/driver-registration/:registrationId/vehicle-information`

Saves vehicle details.

**Request Body:**

```json
{
  "carBrand": "Ford",
  "carModel": "Fusion",
  "licensePlateNumber": "ABC123XY",
  "carColor": "Black"
}
```

**Response:**

```json
{
  "id": "vehicle_123",
  "registrationId": "reg_123",
  "carBrand": "Ford",
  "carModel": "Fusion",
  "licensePlateNumber": "ABC123XY",
  "carColor": "Black",
  "createdAt": "2026-01-25T10:20:00Z",
  "updatedAt": "2026-01-25T10:20:00Z"
}
```

---

### 6. Save Vehicle Documents

**POST** `/api/v1/driver-registration/:registrationId/vehicle-documents`

Saves vehicle registration and roadworthiness certificate. This is the final step.

**Request Body:**

```json
{
  "vehicleRegistrationUrl": "https://example.com/vehicle-reg.jpg",
  "roadworthinessCertUrl": "https://example.com/roadworthiness.jpg"
}
```

**Validations:**

- Vehicle registration URL is required
- Roadworthiness certificate is optional

**Response:**

```json
{
  "id": "docs_123",
  "registrationId": "reg_123",
  "vehicleRegistrationUrl": "https://example.com/vehicle-reg.jpg",
  "roadworthinessCertUrl": "https://example.com/roadworthiness.jpg",
  "createdAt": "2026-01-25T10:25:00Z",
  "updatedAt": "2026-01-25T10:25:00Z"
}
```

---

### 7. Get Registration Details

**GET** `/api/v1/driver-registration/:registrationId`

Retrieves complete registration details including all steps.

**Response:**

```json
{
  "id": "reg_123",
  "driverId": "driver_123",
  "registrationRole": "RIDE_SERVICE",
  "status": "PENDING",
  "currentStep": "COMPLETED",
  "personalInfo": {...},
  "documentVerification": {...},
  "driverLicense": {...},
  "vehicleInformation": {...},
  "vehicleDocuments": {...},
  "rejectionReason": null,
  "createdAt": "2026-01-25T10:00:00Z",
  "updatedAt": "2026-01-25T10:25:00Z"
}
```

---

### 8. Get My Registration

**GET** `/api/v1/driver-registration/my-registration`

Retrieves the authenticated driver's registration.

**Auth:** Required (USER, DRIVER)

---

### 9. Submit Registration for Approval

**POST** `/api/v1/driver-registration/:registrationId/submit`

Submits completed registration for admin review. All steps must be completed.

**Validations:**

- Personal information required
- Document verification required
- Driver license required
- Vehicle information required
- Vehicle documents required

---

### 10. Approve Registration (Admin Only)

**PATCH** `/api/v1/driver-registration/:registrationId/approve`

Approves a submitted registration and marks driver as verified.

**Auth:** Required (ADMIN, SUPER_ADMIN)

**Effects:**

- Registration status changes to APPROVED
- Driver `isVerified` flag set to true
- Driver becomes eligible to accept rides

---

### 11. Reject Registration (Admin Only)

**PATCH** `/api/v1/driver-registration/:registrationId/reject`

Rejects a registration with specified reason.

**Auth:** Required (ADMIN, SUPER_ADMIN)

**Request Body:**

```json
{
  "rejectionReason": "License has expired. Please renew and resubmit."
}
```

---

## Registration Flow

1. **User initiates registration** → POST `/initialize`
   - Creates DriverRegistration record
   - Status: PENDING
   - CurrentStep: PERSONAL_INFO

2. **User completes each step** → POST `/:registrationId/{step}`
   - Data is saved to respective models
   - CurrentStep advances automatically
   - Validations applied per step

3. **User completes all steps** → CurrentStep: COMPLETED

4. **User submits for review** → POST `/submit`
   - All steps must be complete
   - Awaits admin review

5. **Admin reviews** → GET `/:registrationId`
   - Reviews all submitted information

6. **Admin approves or rejects**
   - Approve: PATCH `/approve` → Status: APPROVED, Driver.isVerified = true
   - Reject: PATCH `/reject` → Status: REJECTED, User can resubmit

## File Structure

```
src/app/modules/DriverRegistration/
├── driverRegistration.interface.ts    # TypeScript interfaces
├── driverRegistration.service.ts      # Business logic
├── driverRegistration.controller.ts   # Route handlers
└── driverRegistration.route.ts        # Express routes
```

## Next Steps

1. **Run migrations:**

   ```bash
   npx prisma db push
   npx prisma generate
   ```

2. **Image Upload Integration:**
   - Integrate with Firebase Storage or AWS S3
   - Update controllers to handle multipart file uploads
   - Validate image dimensions and file sizes

3. **Validation Schemas:**
   - Add Zod/Joi schemas for input validation
   - Document validation rules

4. **Email Notifications:**
   - Send approval/rejection emails to drivers
   - Include reason in rejection emails

5. **Additional Roles:**
   - Extend for COURIER_SERVICE, FREIGHT_SERVICE, ARTISAN roles
   - May require different document types and vehicles

## Security Considerations

- File uploads should be validated (size, type, dimensions)
- Only authenticated drivers can access their own registration
- Admin endpoints require ADMIN or SUPER_ADMIN role
- Sensitive information (NIN, license numbers) should be encrypted
- Document URLs should be secured with access tokens if possible
