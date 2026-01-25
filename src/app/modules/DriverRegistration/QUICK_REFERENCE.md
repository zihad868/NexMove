# 📦 Driver Registration System - Quick Reference

## 🎯 What Was Created

A complete driver registration system supporting multi-step form collection with support for multiple driver roles (currently built for RIDE_SERVICE).

### Files Created/Modified

| File                                                                  | Purpose                         |
| --------------------------------------------------------------------- | ------------------------------- |
| `prisma/schema.prisma`                                                | 6 new models + 4 new enums      |
| `src/app/modules/DriverRegistration/driverRegistration.interface.ts`  | TypeScript interfaces           |
| `src/app/modules/DriverRegistration/driverRegistration.service.ts`    | Business logic (11 methods)     |
| `src/app/modules/DriverRegistration/driverRegistration.controller.ts` | Request handlers (11 endpoints) |
| `src/app/modules/DriverRegistration/driverRegistration.route.ts`      | Express routes                  |
| `src/app/routes/index.ts`                                             | Route integration               |
| `src/app/modules/DriverRegistration/README.md`                        | Detailed documentation          |
| `src/app/modules/DriverRegistration/API_EXAMPLES.md`                  | cURL examples & responses       |
| `src/app/modules/DriverRegistration/ARCHITECTURE.md`                  | System design diagrams          |
| `DRIVER_REGISTRATION_SETUP.md`                                        | Setup summary                   |
| `DRIVER_REGISTRATION_CHECKLIST.md`                                    | Implementation checklist        |

---

## 🗄️ Database Models

### Primary Models

```
DriverRegistration (parent)
├── DriverPersonalInfo
├── DriverDocumentVerification
├── DriverLicense
├── VehicleInformation
└── VehicleDocuments
```

### Enums

- `DriverRegistrationRole`: RIDE_SERVICE, COURIER_SERVICE, DRIVER, FREIGHT_SERVICE, ARTISAN
- `RegistrationStatus`: PENDING, APPROVED, REJECTED
- `RegistrationStep`: PERSONAL_INFO → COMPLETED
- `DocumentType`: NIN, PASSPORT, ID_CARD

---

## 📡 API Endpoints (11 Total)

| #   | Method | Endpoint                     | Purpose            | Auth                |
| --- | ------ | ---------------------------- | ------------------ | ------------------- |
| 1   | POST   | `/initialize`                | Start registration | USER, DRIVER        |
| 2   | POST   | `/:id/personal-info`         | Save personal info | USER, DRIVER        |
| 3   | POST   | `/:id/document-verification` | Save ID documents  | USER, DRIVER        |
| 4   | POST   | `/:id/driver-license`        | Save license       | USER, DRIVER        |
| 5   | POST   | `/:id/vehicle-information`   | Save vehicle info  | USER, DRIVER        |
| 6   | POST   | `/:id/vehicle-documents`     | Save vehicle docs  | USER, DRIVER        |
| 7   | POST   | `/:id/submit`                | Submit for review  | USER, DRIVER        |
| 8   | GET    | `/:id`                       | View registration  | USER, DRIVER, ADMIN |
| 9   | GET    | `/my-registration`           | Own registration   | USER, DRIVER        |
| 10  | PATCH  | `/:id/approve`               | Approve            | ADMIN               |
| 11  | PATCH  | `/:id/reject`                | Reject             | ADMIN               |

**Base URL**: `/api/v1/driver-registration`

---

## 🔄 Registration Flow (5 Steps)

```
1️⃣  PERSONAL_INFO
    ├─ First name, last name, DOB
    ├─ Age validation (≥18)
    └─ Address fields

2️⃣  DOCUMENT_VERIFICATION
    ├─ Document type choice (NIN/Passport/ID)
    ├─ Document-specific fields
    └─ Privacy policy acceptance

3️⃣  DRIVER_LICENSE
    ├─ License number
    ├─ Expiry date (validation: not expired)
    └─ 2 photos (license + selfie)

4️⃣  VEHICLE_INFORMATION
    ├─ Car brand & model
    ├─ License plate
    └─ Car color

5️⃣  VEHICLE_DOCUMENTS
    ├─ Vehicle registration (required)
    └─ Roadworthiness cert (optional)
```

---

## 💾 Data Stored Per Step

### Step 1: Personal Info

```json
{
  "firstName": "John",
  "middleName": "Peter",
  "lastName": "Doe",
  "dateOfBirth": "1990-05-15",
  "nationality": "Nigeria",
  "fullAddress": "123 Main St",
  "city": "Lagos",
  "postalCode": "100001",
  "country": "Nigeria"
}
```

### Step 2: Document Verification

```json
{
  "issuingCountry": "Nigeria",
  "documentType": "NIN",
  "nin": "12345678901",
  "passportPhotoUrl": null,
  "idCardFrontUrl": null,
  "idCardBackUrl": null,
  "privacyPolicyAccepted": true
}
```

### Step 3: Driver's License

```json
{
  "licenseNumber": "XY123456",
  "expiryDate": "2028-06-02",
  "licensePhotoUrl": "https://...",
  "selfiePhotoUrl": "https://..."
}
```

### Step 4: Vehicle Info

```json
{
  "carBrand": "Ford",
  "carModel": "Fusion",
  "licensePlateNumber": "ABC123XY",
  "carColor": "Black"
}
```

### Step 5: Vehicle Documents

```json
{
  "vehicleRegistrationUrl": "https://...",
  "roadworthinessCertUrl": "https://..."
}
```

---

## 🔍 Validations Implemented

✅ **Personal Info**

- Age ≥ 18 years
- All required fields present

✅ **Document Verification**

- Document type specific fields required
- Privacy policy accepted
- Valid image URLs

✅ **Driver's License**

- License not expired
- Both photos provided
- License number provided

✅ **Vehicle Information**

- All fields required

✅ **Vehicle Documents**

- Vehicle registration URL required
- Roadworthiness optional

---

## 📞 Quick Start

### 1. Apply Database Changes

```bash
npx prisma db push
npx prisma generate
```

### 2. Start Registration

```bash
curl -X POST http://localhost:3000/api/v1/driver-registration/initialize \
  -H "Authorization: Bearer JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"registrationRole": "RIDE_SERVICE"}'
```

### 3. Complete Each Step

```bash
# Save personal info
curl -X POST http://localhost:3000/api/v1/driver-registration/{regId}/personal-info \
  -H "Authorization: Bearer JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{...personal info...}'

# Repeat for each step
```

### 4. Submit for Approval

```bash
curl -X POST http://localhost:3000/api/v1/driver-registration/{regId}/submit \
  -H "Authorization: Bearer JWT_TOKEN"
```

### 5. Admin Approves

```bash
curl -X PATCH http://localhost:3000/api/v1/driver-registration/{regId}/approve \
  -H "Authorization: Bearer ADMIN_TOKEN"
```

---

## 🛡️ Security Features

✅ JWT authentication on all endpoints  
✅ Role-based authorization (USER, DRIVER, ADMIN, SUPER_ADMIN)  
✅ Age validation (≥18)  
✅ Document expiry validation  
✅ Request validation on all inputs  
✅ Error handling with appropriate status codes  
✅ Separation of concerns (controller → service → database)

---

## ⚠️ Current Limitations

❌ No file upload implemented (image URLs stored as strings)  
❌ No email notifications  
❌ No SMS notifications  
❌ No image validation (type, size, dimensions)  
❌ No OCR/document scanning  
❌ No background check integration  
❌ Single role (RIDE_SERVICE) - others not implemented yet

---

## 🚀 Next Priority Tasks

### Phase 1: File Upload (Required before production)

1. Choose storage service (Firebase, S3, Cloudinary)
2. Implement multipart file upload handling
3. Add image validation (size, type, dimensions)
4. Generate secure URLs for document storage

### Phase 2: Notifications

1. Setup email service
2. Send approval/rejection emails
3. Add SMS notifications (optional)
4. In-app push notifications

### Phase 3: Admin Dashboard

1. List pending registrations
2. Bulk approve/reject
3. View driver documents
4. Add notes/comments
5. Export data

### Phase 4: Additional Roles

1. COURIER_SERVICE registration
2. FREIGHT_SERVICE registration
3. ARTISAN registration
4. DRIVER role simplification

---

## 📚 Documentation Files

| File                               | Description                           |
| ---------------------------------- | ------------------------------------- |
| `README.md`                        | Complete system documentation         |
| `API_EXAMPLES.md`                  | cURL examples for all endpoints       |
| `ARCHITECTURE.md`                  | System design & flow diagrams         |
| `DRIVER_REGISTRATION_SETUP.md`     | Setup & implementation summary        |
| `DRIVER_REGISTRATION_CHECKLIST.md` | Implementation checklist & next steps |

---

## 🧪 Testing Endpoints

### Create Test Registration

```bash
REG_ID=$(curl -s -X POST http://localhost:3000/api/v1/driver-registration/initialize \
  -H "Authorization: Bearer $JWT" \
  -H "Content-Type: application/json" \
  -d '{"registrationRole":"RIDE_SERVICE"}' | jq -r '.data.id')

echo "Registration ID: $REG_ID"
```

### Get Registration Details

```bash
curl http://localhost:3000/api/v1/driver-registration/$REG_ID \
  -H "Authorization: Bearer $JWT"
```

### Submit for Review

```bash
curl -X POST http://localhost:3000/api/v1/driver-registration/$REG_ID/submit \
  -H "Authorization: Bearer $JWT"
```

---

## 🔧 Configuration

### Environment Variables Needed

```env
DATABASE_URL=mongodb://...
JWT_SECRET=your_secret_key
# Add when implementing file uploads:
FIREBASE_PROJECT_ID=...
FIREBASE_PRIVATE_KEY=...
# Or for AWS S3:
AWS_S3_BUCKET=...
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

---

## 📊 Database Schema Summary

```sql
-- Main registration tracking
DriverRegistrations
  - id (PK)
  - driverId (FK, unique)
  - registrationRole (enum)
  - status (enum: PENDING, APPROVED, REJECTED)
  - currentStep (enum)
  - rejectionReason (nullable)

-- Step 1: Personal details
DriverPersonalInfo (1:1 with DriverRegistration)
  - firstName, lastName, dateOfBirth
  - address, city, country, postalCode

-- Step 2: Document verification
DriverDocumentVerification (1:1 with DriverRegistration)
  - documentType (NIN, PASSPORT, ID_CARD)
  - nin, passportPhotoUrl, idCardFront/BackUrl
  - privacyPolicyAccepted

-- Step 3: License details
DriverLicenses (1:1 with DriverRegistration)
  - licenseNumber, expiryDate
  - licensePhotoUrl, selfiePhotoUrl

-- Step 4: Vehicle details
VehicleInformation (1:1 with DriverRegistration)
  - carBrand, carModel, licensePlateNumber, carColor

-- Step 5: Vehicle documents
VehicleDocuments (1:1 with DriverRegistration)
  - vehicleRegistrationUrl
  - roadworthinessCertUrl (optional)
```

---

## 📈 Key Metrics to Track

- Registration completion rate
- Average time to complete registration
- Approval rate
- Rejection rate (by reason)
- Time from submission to approval
- Drop-off point analysis (which step users abandon)
- Document type distribution (NIN vs Passport vs ID)

---

## 🎓 Learn More

- Full API docs: See [README.md](README.md)
- cURL examples: See [API_EXAMPLES.md](API_EXAMPLES.md)
- System architecture: See [ARCHITECTURE.md](ARCHITECTURE.md)
- Implementation plan: See [DRIVER_REGISTRATION_CHECKLIST.md](DRIVER_REGISTRATION_CHECKLIST.md)

---

**Status**: ✅ Ready for Development  
**Created**: 2026-01-25  
**Version**: 1.0
