# Driver Registration System Architecture

## System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     DRIVER REGISTRATION SYSTEM                   │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                       CLIENT LAYER (Mobile/Web)                  │
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐   │
│  │ Driver App   │  │  Admin Panel  │  │  Image Upload Service│   │
│  └──────────────┘  └──────────────┘  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                        API GATEWAY (Express)                     │
├─────────────────────────────────────────────────────────────────┤
│  Authentication Middleware → Authorization → Route Handler      │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                    DRIVER REGISTRATION MODULE                    │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Controller (driverRegistration.controller.ts)           │   │
│  │ - Request validation & parsing                          │   │
│  │ - Authorization checks                                  │   │
│  │ - Response formatting                                   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                            ↕                                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Service (driverRegistration.service.ts)                 │   │
│  │ - Business logic implementation                         │   │
│  │ - Data validation & transformations                     │   │
│  │ - Step management & progression                         │   │
│  │ - Admin operations (approve/reject)                     │   │
│  └─────────────────────────────────────────────────────────┘   │
│                            ↕                                     │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Routes (driverRegistration.route.ts)                    │   │
│  │ - Endpoint definitions                                  │   │
│  │ - Middleware application                                │   │
│  │ - Error handling                                        │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ↕
┌─────────────────────────────────────────────────────────────────┐
│                     DATABASE LAYER (MongoDB)                     │
├─────────────────────────────────────────────────────────────────┤
│  ┌────────────────────────────────────────────────────────┐    │
│  │              DriverRegistration (Parent)               │    │
│  │  id, driverId, registrationRole, status, currentStep   │    │
│  └────────────────────────────────────────────────────────┘    │
│   ├─ ┌──────────────────────────────────────────────────┐      │
│   │  │ DriverPersonalInfo                               │      │
│   │  │ - firstName, lastName, dateOfBirth               │      │
│   │  │ - address, city, country                         │      │
│   │  └──────────────────────────────────────────────────┘      │
│   │                                                             │
│   ├─ ┌──────────────────────────────────────────────────┐      │
│   │  │ DriverDocumentVerification                       │      │
│   │  │ - documentType (NIN/Passport/IDCard)             │      │
│   │  │ - document identifiers & image URLs              │      │
│   │  └──────────────────────────────────────────────────┘      │
│   │                                                             │
│   ├─ ┌──────────────────────────────────────────────────┐      │
│   │  │ DriverLicense                                    │      │
│   │  │ - licenseNumber, expiryDate                      │      │
│   │  │ - licensePhotoUrl, selfiePhotoUrl                │      │
│   │  └──────────────────────────────────────────────────┘      │
│   │                                                             │
│   ├─ ┌──────────────────────────────────────────────────┐      │
│   │  │ VehicleInformation                               │      │
│   │  │ - carBrand, carModel, licensePlateNumber         │      │
│   │  │ - carColor                                       │      │
│   │  └──────────────────────────────────────────────────┘      │
│   │                                                             │
│   └─ ┌──────────────────────────────────────────────────┐      │
│      │ VehicleDocuments                                 │      │
│      │ - vehicleRegistrationUrl                         │      │
│      │ - roadworthinessCertUrl (optional)               │      │
│      └──────────────────────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────────┘
```

## Request Flow Diagram

```
┌──────────────┐
│ Driver/User  │
└──────┬───────┘
       │
       ├─→ POST /initialize
       │   ├─ Validate user/driver exists
       │   ├─ Create DriverRegistration
       │   └─ Set status: PENDING, step: PERSONAL_INFO
       │
       ├─→ POST /{id}/personal-info
       │   ├─ Validate age (≥18)
       │   ├─ Save DriverPersonalInfo
       │   └─ Advance to DOCUMENT_VERIFICATION
       │
       ├─→ POST /{id}/document-verification
       │   ├─ Validate document type specific fields
       │   ├─ Check privacy policy
       │   ├─ Save DriverDocumentVerification
       │   └─ Advance to DRIVER_LICENSE
       │
       ├─→ POST /{id}/driver-license
       │   ├─ Validate license not expired
       │   ├─ Save DriverLicense
       │   └─ Advance to VEHICLE_INFORMATION
       │
       ├─→ POST /{id}/vehicle-information
       │   ├─ Validate all fields
       │   ├─ Save VehicleInformation
       │   └─ Advance to VEHICLE_DOCUMENTS
       │
       ├─→ POST /{id}/vehicle-documents
       │   ├─ Validate vehicle registration URL
       │   ├─ Save VehicleDocuments
       │   └─ Mark as COMPLETED
       │
       └─→ POST /{id}/submit
           ├─ Validate all steps complete
           └─ Submit for admin review
                    │
                    ↓
         ┌──────────────────┐
         │   Admin Review   │
         ├──────────────────┤
         │                  │
         ├─→ PATCH /approve │
         │   ├─ Update status: APPROVED
         │   ├─ Set Driver.isVerified = true
         │   └─ Driver can now accept rides
         │
         └─→ PATCH /reject
             ├─ Update status: REJECTED
             ├─ Store rejection reason
             └─ Driver can resubmit after fixes
```

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    REGISTRATION WORKFLOW                    │
└─────────────────────────────────────────────────────────────┘

Step 1: PERSONAL_INFO
┌─────────────────────────┐
│  Input                  │
│ - firstName             │
│ - lastName              │
│ - dateOfBirth           │
│ - address, city         │
└────────┬────────────────┘
         │
         ↓
  ┌────────────────┐
  │ Validation     │
  │ - Age ≥ 18     │
  │ - Required     │
  │   fields       │
  └────────┬───────┘
         │
         ↓
┌────────────────────────┐
│ Save to DB             │
│ DriverPersonalInfo     │
└────────┬───────────────┘
         │
         ↓
  Advance to Step 2


Step 2: DOCUMENT_VERIFICATION
┌─────────────────────────┐
│  Input                  │
│ - documentType          │
│   (NIN/Passport/ID)     │
│ - document data         │
│ - photo URLs            │
└────────┬────────────────┘
         │
         ↓
  ┌────────────────┐
  │ Validation     │
  │ - Type-specific│
  │   fields       │
  │ - Privacy OK   │
  └────────┬───────┘
         │
         ↓
┌────────────────────────┐
│ Save to DB             │
│ DriverDocumentVer..    │
└────────┬───────────────┘
         │
         ↓
  Advance to Step 3


Step 3: DRIVER_LICENSE
┌─────────────────────────┐
│  Input                  │
│ - licenseNumber         │
│ - expiryDate            │
│ - photos (2)            │
└────────┬────────────────┘
         │
         ↓
  ┌────────────────┐
  │ Validation     │
  │ - Not expired  │
  │ - Both photos  │
  └────────┬───────┘
         │
         ↓
┌────────────────────────┐
│ Save to DB             │
│ DriverLicense          │
└────────┬───────────────┘
         │
         ↓
  Advance to Step 4


Step 4: VEHICLE_INFORMATION
┌─────────────────────────┐
│  Input                  │
│ - carBrand              │
│ - carModel              │
│ - licensePlateNumber    │
│ - carColor              │
└────────┬────────────────┘
         │
         ↓
  ┌────────────────┐
  │ Validation     │
  │ - All required │
  └────────┬───────┘
         │
         ↓
┌────────────────────────┐
│ Save to DB             │
│ VehicleInformation     │
└────────┬───────────────┘
         │
         ↓
  Advance to Step 5


Step 5: VEHICLE_DOCUMENTS
┌─────────────────────────┐
│  Input                  │
│ - reg photo URL         │
│ - roadworthiness URL    │
│   (optional)            │
└────────┬────────────────┘
         │
         ↓
  ┌────────────────┐
  │ Validation     │
  │ - Registration │
  │   required     │
  └────────┬───────┘
         │
         ↓
┌────────────────────────┐
│ Save to DB             │
│ VehicleDocuments       │
└────────┬───────────────┘
         │
         ↓
┌────────────────────────┐
│ Mark COMPLETED         │
│ Ready for submission    │
└────────────────────────┘
```

## State Machine Diagram

```
┌─────────────────────────────────────────────────────────┐
│           REGISTRATION STATUS STATE MACHINE              │
└─────────────────────────────────────────────────────────┘

                    ┌──────────────┐
                    │   PENDING    │
                    │ (Initial)    │
                    └──────┬───────┘
                           │
                ┌──────────┼──────────┐
                │                     │
                ↓                     ↓
        ┌──────────────┐      ┌──────────────┐
        │  APPROVED    │      │  REJECTED    │
        │ (Verified)   │      │ (With Reason)│
        └──────────────┘      └──────┬───────┘
                                     │
                                     ↓
                            [Driver resubmits]
                                     │
                                     ↓
                              Back to PENDING


Current Step Progression:
┌──────────────┐
│PERSONAL_INFO │
└──────┬───────┘
       │
       ↓
┌──────────────────────┐
│DOCUMENT_VERIFICATION │
└──────┬───────────────┘
       │
       ↓
┌──────────────┐
│DRIVER_LICENSE│
└──────┬───────┘
       │
       ↓
┌──────────────────────┐
│VEHICLE_INFORMATION   │
└──────┬───────────────┘
       │
       ↓
┌──────────────────────┐
│VEHICLE_DOCUMENTS     │
└──────┬───────────────┘
       │
       ↓
┌──────────────┐
│  COMPLETED   │
└──────────────┘
```

## Authentication & Authorization Flow

```
┌────────────────────────────────────────────────┐
│         Authentication & Authorization         │
└────────────────────────────────────────────────┘

Client Request with JWT Token
        │
        ↓
  ┌──────────────┐
  │ Auth Check   │
  │ (Middleware) │
  └──────┬───────┘
         │
    ┌────┴─────┐
    │           │
    ↓           ↓
[Valid]      [Invalid]
    │           │
    │           ↓
    │      Return 401
    │
    ↓
┌─────────────────────┐
│ Role Authorization  │
│ (Route Level)       │
└──────┬──────────────┘
       │
   ┌───┴────────────────────┬──────────────────┐
   │                        │                  │
   ↓                        ↓                  ↓
[USER/DRIVER]      [ADMIN/SUPER_ADMIN]    [Other]
   │                        │                  │
   ↓                        ↓                  ↓
[Continue]            [Continue]          [403 Forbidden]
   │                        │
   ↓                        ↓
Execute Handler       Execute Admin Handler
```

## Error Handling Flow

```
Request → Controller → Service → Database
   ↑         │          │         │
   │         │          │         │
   │         └─error──→ Catch
   │                      │
   │                      ↓
   │                  ┌──────────────────┐
   │                  │ Validation Error  │
   │                  │ Type Check        │
   │                  └──────────────────┘
   │                      │
   │        ┌─────────────┼──────────────┐
   │        │             │              │
   │        ↓             ↓              ↓
   │   [400]          [404]          [500]
   │  Bad Request    Not Found   Internal Error
   │        │             │              │
   └────←──┴─────────────┴──────────────┘
        Error Response
```

## Component Interaction Diagram

```
┌─────────────────────────────────────────────────────────┐
│                   EXTERNAL SERVICES                      │
├─────────────────────────────────────────────────────────┤
│  ┌────────────────┐  ┌────────────────┐  ┌──────────┐  │
│  │ Image Storage  │  │ Email Service  │  │Notif Svc │  │
│  │ (Firebase/S3)  │  │ (SendGrid)      │  │(FCM/etc) │  │
│  └────────┬───────┘  └────────┬───────┘  └─────┬────┘  │
│           │                   │                 │       │
└───────────┼───────────────────┼─────────────────┼───────┘
            │                   │                 │
            ↓                   ↓                 ↓
     ┌──────────────────────────────────────────────┐
     │     DRIVER REGISTRATION SERVICE              │
     ├──────────────────────────────────────────────┤
     │ - Handles step progression                  │
     │ - Orchestrates uploads                      │
     │ - Sends notifications                       │
     │ - Manages data validation                   │
     └──────────────────────────────────────────────┘
            ↑                   ↑
            │                   │
     ┌──────────────┐    ┌──────────────┐
     │ Controller   │    │ Routes       │
     │ Handlers     │    │ Definitions  │
     └──────────────┘    └──────────────┘
            ↑                   ↑
            │                   │
     ┌──────────────────────────────────┐
     │    Express.js Application        │
     └──────────────────────────────────┘
```
