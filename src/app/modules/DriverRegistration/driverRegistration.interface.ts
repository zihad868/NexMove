import {
  DocumentType,
  DriverRegistrationRole,
  FreightVehicleSize,
  RegistrationStatus,
  RegistrationStep,
} from "@prisma/client"

// Personal Information
export interface IPersonalInfoRequest {
  firstName?: string
  middleName?: string
  lastName?: string
  profileImage?: string
  dateOfBirth?: string | Date
  nationality?: string
  fullAddress?: string
  city?: string
  postalCode?: string
  experience?: string
  country?: string
}

// Document Verification
export interface IDocumentVerificationRequest {
  issuingCountry?: string
  documentType: DocumentType
  nin?: string
  ssn?: string
  passportPhotoUrl?: string
  idCardFrontUrl?: string
  idCardBackUrl?: string
  privacyPolicyAccepted?: boolean
}

// Driver's License
export interface IDriverLicenseRequest {
  licenseNumber: string
  expiryDate: string | Date
  licensePhotoUrl: string
  selfiePhotoUrl: string
}

// Vehicle Information
export interface IVehicleInformationRequest {
  carBrand?: string
  motorCycleBrand?: string
  carModel?: string
  licensePlateNumber: string
  carColor?: string
  vehicleSize?: FreightVehicleSize
  vehiclePhotos?: string[]
}

// Vehicle Documents
export interface IVehicleDocumentsRequest {
  vehicleRegistrationUrl: string
  roadworthinessCertUrl?: string
}

// Bank Account
export interface IBankAccountRequest {
  bankName: string
  accountNumber: string
}

// Complete Registration Request (all steps combined)
export interface ICompleteRegistrationRequest {
  registrationRole: DriverRegistrationRole
  personalInfo: IPersonalInfoRequest
  documentVerification: IDocumentVerificationRequest
  driverLicense: IDriverLicenseRequest
  vehicleInformation: IVehicleInformationRequest
  vehicleDocuments: IVehicleDocumentsRequest
}

// Registration Step Request
export interface IRegistrationStepRequest {
  registrationId: string
  step: RegistrationStep
  data: any
}

// Registration Response
export interface IRegistrationResponse {
  id: string
  driverId: string
  registrationRole: DriverRegistrationRole
  status: RegistrationStatus
  currentStep: RegistrationStep
  personalInfo?: any
  documentVerification?: any
  driverLicense?: any
  vehicleInformation?: any
  vehicleDocuments?: any
  bankAccounts?: any[]
  rejectionReason?: string
  createdAt: Date
  updatedAt: Date
}
