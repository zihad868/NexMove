const fs = require("fs")

const col = JSON.parse(
  fs.readFileSync(
    "c:/Smt/hdpro4-backend/docs/HDPRO4_Postman_Collection.json",
    "utf8"
  )
)

const driverRegModule = {
  name: "4. DRIVER REGISTRATION MODULE",
  description:
    "Multi-step driver registration flow.\nSerial order: initialize → personal-info → document-verification → driver-license → vehicle-information → vehicle-documents → submit → (admin approve/reject)",
  item: [
    {
      name: "STEP 1 — Initialize Registration",
      request: {
        method: "POST",
        header: [
          {
            key: "Authorization",
            value: "{{user_token}}",
            description: "User or Driver JWT token",
          },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify({ registrationRole: "RIDE_SERVICE" }, null, 2),
        },
        url: {
          raw: "{{base_url}}/driver-registration/initialize",
          host: ["{{base_url}}"],
          path: ["driver-registration", "initialize"],
        },
        description:
          "Registration শুরু করুন। Response এ data.id = registrationId পাবেন — পরের সব step এ URL এ লাগবে।\n\nregistrationRole Options:\n- RIDE_SERVICE   : সাধারণ passenger ride (Uber/Pathao type)\n- COURIER_SERVICE: Package/parcel delivery\n- FREIGHT_SERVICE: মালবাহী truck/van (vehicleSize extra লাগবে STEP 5 এ)\n\nResponse:\n{\n  data: {\n    id: 'reg001',  ← এটাই registrationId, save করুন!\n    currentStep: 'PERSONAL_INFO',\n    status: 'PENDING'\n  }\n}",
      },
      response: [],
    },
    {
      name: "STEP 2 — Save Personal Info",
      request: {
        method: "POST",
        header: [
          { key: "Authorization", value: "{{user_token}}" },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify(
            {
              firstName: "Khan",
              middleName: "Ali",
              lastName: "Ahmed",
              dateOfBirth: "1995-06-15",
              nationality: "Bangladeshi",
              fullAddress: "House 12, Road 5, Block C, Mirpur",
              city: "Dhaka",
              postalCode: "1216",
              country: "Bangladesh",
            },
            null,
            2
          ),
        },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/personal-info",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "personal-info",
          ],
        },
        description:
          "Personal information submit করুন।\n\nRequired: firstName, lastName, dateOfBirth, fullAddress, city, postalCode\nOptional: middleName, nationality, country\n\nValidation: dateOfBirth — বয়স কমপক্ষে 18 হতে হবে\n\nSuccess হলে → currentStep: DOCUMENT_VERIFICATION",
      },
      response: [],
    },
    {
      name: "STEP 3 — Document Verification (NIN)",
      request: {
        method: "POST",
        header: [
          { key: "Authorization", value: "{{user_token}}" },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify(
            {
              issuingCountry: "Bangladesh",
              documentType: "NIN",
              nin: "12345678901",
              privacyPolicyAccepted: true,
            },
            null,
            2
          ),
        },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/document-verification",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "document-verification",
          ],
        },
        description:
          "Document verification — NIN দিলে এই body ব্যবহার করুন।\n\ndocumentType Options:\n- NIN      → nin field required\n- PASSPORT → passportPhotoUrl required (নিচের request দেখুন)\n- ID_CARD  → idCardFrontUrl + idCardBackUrl দুটোই required (নিচের request দেখুন)\n\nprivacyPolicyAccepted must be true — false দিলে error\n\nSuccess হলে → currentStep: DRIVER_LICENSE",
      },
      response: [],
    },
    {
      name: "STEP 3 — Document Verification (PASSPORT)",
      request: {
        method: "POST",
        header: [
          { key: "Authorization", value: "{{user_token}}" },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify(
            {
              issuingCountry: "Bangladesh",
              documentType: "PASSPORT",
              passportPhotoUrl:
                "https://example.com/uploads/passport-photo.jpg",
              privacyPolicyAccepted: true,
            },
            null,
            2
          ),
        },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/document-verification",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "document-verification",
          ],
        },
        description:
          "Document verification — Passport দিলে এই body ব্যবহার করুন।\n\nRequired: passportPhotoUrl — Passport এর clear photo URL",
      },
      response: [],
    },
    {
      name: "STEP 3 — Document Verification (ID_CARD / NID)",
      request: {
        method: "POST",
        header: [
          { key: "Authorization", value: "{{user_token}}" },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify(
            {
              issuingCountry: "Bangladesh",
              documentType: "ID_CARD",
              idCardFrontUrl:
                "https://example.com/uploads/nid-front.jpg",
              idCardBackUrl:
                "https://example.com/uploads/nid-back.jpg",
              privacyPolicyAccepted: true,
            },
            null,
            2
          ),
        },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/document-verification",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "document-verification",
          ],
        },
        description:
          "Document verification — NID / ID Card দিলে এই body ব্যবহার করুন।\n\nRequired: idCardFrontUrl AND idCardBackUrl — দুটোই দিতে হবে",
      },
      response: [],
    },
    {
      name: "STEP 4 — Save Driver License",
      request: {
        method: "POST",
        header: [
          { key: "Authorization", value: "{{user_token}}" },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify(
            {
              licenseNumber: "DL-BD-2024-123456",
              expiryDate: "2028-12-31",
              licensePhotoUrl:
                "https://example.com/uploads/license-photo.jpg",
              selfiePhotoUrl:
                "https://example.com/uploads/selfie-with-license.jpg",
            },
            null,
            2
          ),
        },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/driver-license",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "driver-license",
          ],
        },
        description:
          "Driver license information submit করুন।\n\nAll 4 fields Required:\n- licenseNumber    : License number\n- expiryDate       : ভবিষ্যতের date হতে হবে — expired license হলে error\n- licensePhotoUrl  : License এর clear photo URL\n- selfiePhotoUrl   : License হাতে ধরে তোলা selfie URL\n\nSuccess হলে → currentStep: VEHICLE_INFORMATION",
      },
      response: [],
    },
    {
      name: "STEP 5 — Save Vehicle Info (RIDE / COURIER)",
      request: {
        method: "POST",
        header: [
          { key: "Authorization", value: "{{user_token}}" },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify(
            {
              carBrand: "Toyota",
              carModel: "Corolla",
              licensePlateNumber: "Dhaka Metro Ga 12-3456",
              carColor: "White",
              vehiclePhotos: [
                "https://example.com/uploads/car-front.jpg",
                "https://example.com/uploads/car-back.jpg",
              ],
            },
            null,
            2
          ),
        },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/vehicle-information",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "vehicle-information",
          ],
        },
        description:
          "Vehicle information — RIDE_SERVICE বা COURIER_SERVICE এর জন্য।\n\nRequired: carBrand, carModel, licensePlateNumber, carColor\nOptional: vehiclePhotos (array of image URLs)\n\nFREIGHT এর জন্য নিচের request দেখুন (vehicleSize extra লাগে)\n\nSuccess হলে → currentStep: VEHICLE_DOCUMENTS",
      },
      response: [],
    },
    {
      name: "STEP 5 — Save Vehicle Info (FREIGHT — vehicleSize required)",
      request: {
        method: "POST",
        header: [
          { key: "Authorization", value: "{{user_token}}" },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify(
            {
              carBrand: "Isuzu",
              carModel: "NKR Truck",
              licensePlateNumber: "Dhaka Metro Ka 55-7890",
              carColor: "Blue",
              vehicleSize: "MEDIUM",
              vehiclePhotos: [
                "https://example.com/uploads/truck-front.jpg",
                "https://example.com/uploads/truck-side.jpg",
              ],
            },
            null,
            2
          ),
        },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/vehicle-information",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "vehicle-information",
          ],
        },
        description:
          "Vehicle information — FREIGHT_SERVICE এর জন্য।\n\nvehicleSize Required for FREIGHT:\n- SMALL\n- MEDIUM\n- LARGE\n- EXTRA_LARGE\n\nকমপক্ষে 1টা vehiclePhotos required for FREIGHT",
      },
      response: [],
    },
    {
      name: "STEP 6 — Save Vehicle Documents",
      request: {
        method: "POST",
        header: [
          { key: "Authorization", value: "{{user_token}}" },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify(
            {
              vehicleRegistrationUrl:
                "https://example.com/uploads/vehicle-registration.jpg",
              roadworthinessCertUrl:
                "https://example.com/uploads/roadworthy-cert.jpg",
            },
            null,
            2
          ),
        },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/vehicle-documents",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "vehicle-documents",
          ],
        },
        description:
          "Vehicle documents submit করুন।\n\nRequired: vehicleRegistrationUrl\nOptional: roadworthinessCertUrl\n\nSuccess হলে → currentStep: COMPLETED\nএরপর STEP 7 (submit) করুন।",
      },
      response: [],
    },
    {
      name: "STEP 7 — Submit for Admin Review",
      request: {
        method: "POST",
        header: [{ key: "Authorization", value: "{{user_token}}" }],
        body: { mode: "raw", raw: "" },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/submit",
          host: ["{{base_url}}"],
          path: ["driver-registration", "{{registration_id}}", "submit"],
        },
        description:
          "সব step complete হলে admin review এর জন্য submit করুন।\n\nBody নেই — শুধু POST করুন।\n\nError আসবে যদি কোনো step miss হয়:\n- 'Personal information is missing'\n- 'Document verification is missing'\n- 'Driver license information is missing'\n- 'Vehicle information is missing'\n- 'Vehicle documents are missing'\n\nSuccess হলে → status: PENDING (admin এর কাছে গেছে)",
      },
      response: [],
    },
    {
      name: "Get My Registration Status",
      request: {
        method: "GET",
        header: [{ key: "Authorization", value: "{{user_token}}" }],
        url: {
          raw: "{{base_url}}/driver-registration/my-registration",
          host: ["{{base_url}}"],
          path: ["driver-registration", "my-registration"],
        },
        description:
          "নিজের registration এর সম্পূর্ণ details এবং current status দেখুন।\n\nstatus values:\n- PENDING  : Submit হয়েছে, admin review বাকি\n- APPROVED : Admin approve করেছে → driver.isVerified = true\n- REJECTED : Admin reject করেছে → rejectionReason দেখুন এবং resubmit করুন\n\ncurrentStep progression:\nPERSONAL_INFO → DOCUMENT_VERIFICATION → DRIVER_LICENSE → VEHICLE_INFORMATION → VEHICLE_DOCUMENTS → COMPLETED",
      },
      response: [],
    },
    {
      name: "Get Registration by ID",
      request: {
        method: "GET",
        header: [{ key: "Authorization", value: "{{user_token}}" }],
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}",
          host: ["{{base_url}}"],
          path: ["driver-registration", "{{registration_id}}"],
        },
        description:
          "Registration ID দিয়ে specific registration details দেখুন।\n\nAccess: USER, DRIVER, ADMIN, SUPER_ADMIN",
      },
      response: [],
    },
    {
      name: "[ADMIN] Approve Registration",
      request: {
        method: "PATCH",
        header: [
          {
            key: "Authorization",
            value: "{{admin_token}}",
            description: "Admin JWT token required",
          },
        ],
        body: { mode: "raw", raw: "" },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/approve",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "approve",
          ],
        },
        description:
          "Admin registration approve করবে।\n\nRole Required: ADMIN or SUPER_ADMIN\nBody নেই।\n\nActions:\n- registration.status = APPROVED\n- driver.isVerified = true\n\nএরপর driver online হতে পারবে এবং ride নিতে পারবে।",
      },
      response: [],
    },
    {
      name: "[ADMIN] Reject Registration",
      request: {
        method: "PATCH",
        header: [
          { key: "Authorization", value: "{{admin_token}}" },
          { key: "Content-Type", value: "application/json" },
        ],
        body: {
          mode: "raw",
          raw: JSON.stringify(
            {
              rejectionReason:
                "License photo is blurry. Please resubmit with a clearer image.",
            },
            null,
            2
          ),
        },
        url: {
          raw: "{{base_url}}/driver-registration/{{registration_id}}/reject",
          host: ["{{base_url}}"],
          path: [
            "driver-registration",
            "{{registration_id}}",
            "reject",
          ],
        },
        description:
          "Admin registration reject করবে।\n\nRole Required: ADMIN or SUPER_ADMIN\n\nRequired: rejectionReason — কারণ না দিলে error আসবে\n\nActions:\n- registration.status = REJECTED\n- rejectionReason save হয়\n\nDriver আবার step 2-7 করে resubmit করতে পারবে।",
      },
      response: [],
    },
  ],
}

// Insert Driver Registration module after index 2 (after "3. DRIVER MODULE")
col.item.splice(3, 0, driverRegModule)

// Renumber all module names
col.item = col.item.map((item, idx) => {
  item.name = item.name.replace(/^\d+\./, `${idx + 1}.`)
  return item
})

// Add registration_id environment variable
const alreadyExists = col.variable.find((v) => v.key === "registration_id")
if (!alreadyExists) {
  col.variable.push({
    key: "registration_id",
    value: "",
    type: "string",
    description:
      "Driver Registration ID — get from STEP 1 initialize response: data.id",
  })
}

fs.writeFileSync(
  "c:/Smt/hdpro4-backend/docs/HDPRO4_Postman_Collection.json",
  JSON.stringify(col, null, 2)
)

console.log("Done!")
console.log("Modules:", col.item.map((i) => i.name))
console.log("Variables:", col.variable.map((v) => v.key))
