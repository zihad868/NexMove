curl --location 'http://localhost:3000/api/v1/driver-registration/initialize' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
"registrationRole": "RIDE_SERVICE"
}'

````

Response:
```json
{
  "statusCode": 201,
  "message": "Registration initialized successfully",
  "data": {
    "id": "reg_abc123",
    "driverId": "driver_xyz789",
    "registrationRole": "RIDE_SERVICE",
    "status": "PENDING",
    "currentStep": "PERSONAL_INFO",
    "personalInfo": null,
    "documentVerification": null,
    "driverLicense": null,
    "vehicleInformation": null,
    "vehicleDocuments": null,
    "rejectionReason": null,
    "createdAt": "2026-01-25T10:00:00Z",
    "updatedAt": "2026-01-25T10:00:00Z"
  }
}
````

---

## 2. Save Personal Information

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/reg_abc123/personal-info' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
  "firstName": "John",
  "middleName": "Peter",
  "lastName": "Doe",
  "dateOfBirth": "1990-05-15",
  "nationality": "Nigeria",
  "fullAddress": "123 Main Street, Apartment 4B",
  "city": "Lagos",
  "postalCode": "100001",
  "country": "Nigeria"
}'
```

Response:

```json
{
  "statusCode": 200,
  "message": "Personal information saved successfully",
  "data": {
    "id": "info_123",
    "registrationId": "reg_abc123",
    "firstName": "John",
    "middleName": "Peter",
    "lastName": "Doe",
    "dateOfBirth": "1990-05-15T00:00:00Z",
    "nationality": "Nigeria",
    "fullAddress": "123 Main Street, Apartment 4B",
    "city": "Lagos",
    "postalCode": "100001",
    "country": "Nigeria",
    "createdAt": "2026-01-25T10:05:00Z",
    "updatedAt": "2026-01-25T10:05:00Z"
  }
}
```

---

## 3. Save Document Verification (NIN)

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/reg_abc123/document-verification' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
  "issuingCountry": "Nigeria",
  "documentType": "NIN",
  "nin": "12345678901",
  "privacyPolicyAccepted": true
}'
```

Response:

```json
{
  "statusCode": 200,
  "message": "Document verification saved successfully",
  "data": {
    "id": "doc_456",
    "registrationId": "reg_abc123",
    "issuingCountry": "Nigeria",
    "documentType": "NIN",
    "nin": "12345678901",
    "passportPhotoUrl": null,
    "idCardFrontUrl": null,
    "idCardBackUrl": null,
    "privacyPolicyAccepted": true,
    "createdAt": "2026-01-25T10:10:00Z",
    "updatedAt": "2026-01-25T10:10:00Z"
  }
}
```

---

## 4. Save Document Verification (Passport)

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/reg_abc123/document-verification' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
  "issuingCountry": "Nigeria",
  "documentType": "PASSPORT",
  "passportPhotoUrl": "https://storage.example.com/passport_12345.jpg",
  "privacyPolicyAccepted": true
}'
```

---

## 5. Save Document Verification (ID Card)

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/reg_abc123/document-verification' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
  "issuingCountry": "Nigeria",
  "documentType": "ID_CARD",
  "idCardFrontUrl": "https://storage.example.com/id_front_12345.jpg",
  "idCardBackUrl": "https://storage.example.com/id_back_12345.jpg",
  "privacyPolicyAccepted": true
}'
```

---

## 6. Save Driver's License

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/reg_abc123/driver-license' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
  "licenseNumber": "XY123456",
  "expiryDate": "2028-06-02",
  "licensePhotoUrl": "https://storage.example.com/license_12345.jpg",
  "selfiePhotoUrl": "https://storage.example.com/selfie_license_12345.jpg"
}'
```

Response:

```json
{
  "statusCode": 200,
  "message": "Driver license saved successfully",
  "data": {
    "id": "license_789",
    "registrationId": "reg_abc123",
    "licenseNumber": "XY123456",
    "expiryDate": "2028-06-02T00:00:00Z",
    "licensePhotoUrl": "https://storage.example.com/license_12345.jpg",
    "selfiePhotoUrl": "https://storage.example.com/selfie_license_12345.jpg",
    "createdAt": "2026-01-25T10:15:00Z",
    "updatedAt": "2026-01-25T10:15:00Z"
  }
}
```

---

## 7. Save Vehicle Information

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/reg_abc123/vehicle-information' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
  "carBrand": "Ford",
  "carModel": "Fusion",
  "licensePlateNumber": "ABC123XY",
  "carColor": "Black"
}'
```

Response:

```json
{
  "statusCode": 200,
  "message": "Vehicle information saved successfully",
  "data": {
    "id": "vehicle_101",
    "registrationId": "reg_abc123",
    "carBrand": "Ford",
    "carModel": "Fusion",
    "licensePlateNumber": "ABC123XY",
    "carColor": "Black",
    "createdAt": "2026-01-25T10:20:00Z",
    "updatedAt": "2026-01-25T10:20:00Z"
  }
}
```

---

## 8. Save Vehicle Documents

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/reg_abc123/vehicle-documents' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
  "vehicleRegistrationUrl": "https://storage.example.com/vehicle_reg_12345.jpg",
  "roadworthinessCertUrl": "https://storage.example.com/roadworthiness_12345.jpg"
}'
```

Response:

```json
{
  "statusCode": 200,
  "message": "Vehicle documents saved successfully",
  "data": {
    "id": "docs_202",
    "registrationId": "reg_abc123",
    "vehicleRegistrationUrl": "https://storage.example.com/vehicle_reg_12345.jpg",
    "roadworthinessCertUrl": "https://storage.example.com/roadworthiness_12345.jpg",
    "createdAt": "2026-01-25T10:25:00Z",
    "updatedAt": "2026-01-25T10:25:00Z"
  }
}
```

---

## 9. Get Registration Details

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/reg_abc123' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN'
```

Response:

```json
{
  "statusCode": 200,
  "message": "Registration details retrieved successfully",
  "data": {
    "id": "reg_abc123",
    "driverId": "driver_xyz789",
    "registrationRole": "RIDE_SERVICE",
    "status": "PENDING",
    "currentStep": "COMPLETED",
    "personalInfo": {
      "id": "info_123",
      "registrationId": "reg_abc123",
      "firstName": "John",
      "lastName": "Doe",
      ...
    },
    "documentVerification": {
      "id": "doc_456",
      "registrationId": "reg_abc123",
      "documentType": "NIN",
      ...
    },
    "driverLicense": {
      "id": "license_789",
      ...
    },
    "vehicleInformation": {
      "id": "vehicle_101",
      ...
    },
    "vehicleDocuments": {
      "id": "docs_202",
      ...
    },
    "rejectionReason": null,
    "createdAt": "2026-01-25T10:00:00Z",
    "updatedAt": "2026-01-25T10:25:00Z"
  }
}
```

---

## 10. Get My Registration

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/my-registration' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN'
```

---

## 11. Submit Registration for Approval

```bash
curl --location 'http://localhost:3000/api/v1/driver-registration/reg_abc123/submit' \
--header 'Authorization: Bearer YOUR_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{}'
```

Response:

```json
{
  "statusCode": 200,
  "message": "Registration submitted successfully",
  "data": {
    "id": "reg_abc123",
    "driverId": "driver_xyz789",
    "registrationRole": "RIDE_SERVICE",
    "status": "PENDING",
    "currentStep": "COMPLETED",
    ...
  }
}
```

---

## 12. Approve Registration (Admin)

```bash
curl --location --request PATCH 'http://localhost:3000/api/v1/driver-registration/reg_abc123/approve' \
--header 'Authorization: Bearer ADMIN_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{}'
```

Response:

```json
{
  "statusCode": 200,
  "message": "Registration approved successfully",
  "data": {
    "id": "reg_abc123",
    "driverId": "driver_xyz789",
    "registrationRole": "RIDE_SERVICE",
    "status": "APPROVED",
    "currentStep": "COMPLETED",
    ...
  }
}
```

---

## 13. Reject Registration (Admin)

```bash
curl --location --request PATCH 'http://localhost:3000/api/v1/driver-registration/reg_abc123/reject' \
--header 'Authorization: Bearer ADMIN_JWT_TOKEN' \
--header 'Content-Type: application/json' \
--data '{
  "rejectionReason": "License has expired. Please renew and resubmit your registration."
}'
```

Response:

```json
{
  "statusCode": 200,
  "message": "Registration rejected successfully",
  "data": {
    "id": "reg_abc123",
    "driverId": "driver_xyz789",
    "registrationRole": "RIDE_SERVICE",
    "status": "REJECTED",
    "rejectionReason": "License has expired. Please renew and resubmit your registration.",
    ...
  }
}
```

---

## Error Examples

### 1. Age Too Young

```bash
# Request with DOB making driver < 18 years old
```

Response:

```json
{
  "statusCode": 400,
  "message": "Driver must be at least 18 years old"
}
```

---

### 2. License Expired

```bash
# Request with expiryDate in the past
```

Response:

```json
{
  "statusCode": 400,
  "message": "License has expired"
}
```

---

### 3. Missing Required Field (Document Verification)

```bash
# Request with documentType=NIN but no nin field
```

Response:

```json
{
  "statusCode": 400,
  "message": "NIN is required for NIN document type"
}
```

---

### 4. Privacy Policy Not Accepted

```bash
# Request with privacyPolicyAccepted=false
```

Response:

```json
{
  "statusCode": 400,
  "message": "Privacy policy must be accepted"
}
```

---

### 5. Incomplete Registration Submission

```bash
# Request to /submit when not all steps completed
```

Response:

```json
{
  "statusCode": 400,
  "message": "Personal information is missing"
}
```

---

### 6. Unauthorized Access

```bash
# Request without valid JWT token
```

Response:

```json
{
  "statusCode": 401,
  "message": "Unauthorized"
}
```

---

### 7. Registration Not Found

```bash
# Request to non-existent registration ID
```

Response:

```json
{
  "statusCode": 404,
  "message": "Registration not found"
}
```
