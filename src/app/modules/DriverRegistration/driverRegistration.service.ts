import prisma from "../../../shared/prisma";
import ApiError from "../../../errors/ApiErrors";
import {
  IPersonalInfoRequest,
  IDocumentVerificationRequest,
  IDriverLicenseRequest,
  IVehicleInformationRequest,
  IVehicleDocumentsRequest,
  IBankAccountRequest,
} from "./driverRegistration.interface";
import {
  RegistrationStep,
  DriverRegistrationRole,
  RegistrationStatus,
} from "@prisma/client";

/**
 * Initialize driver registration
 */
const initializeRegistration = async (
  driverId: string,
  registrationRole: DriverRegistrationRole,
) => {
  // Check if driver exists
  const driver = await prisma.driver.findUnique({
    where: { id: driverId },
  });

  if (!driver) {
    throw new ApiError(404, "Driver not found");
  }

  // Check if registration already exists
  const existingRegistration = await prisma.driverRegistration.findUnique({
    where: { driverId },
  });



  // Create new registration
  const registration = await prisma.driverRegistration.upsert({
    where: {
      driverId
    },
    update: {
      registrationRole,
    },
    create: {
      driverId,
      registrationRole,
      status: RegistrationStatus.PENDING,
      currentStep: RegistrationStep.PERSONAL_INFO,
    },
  });

  return registration;
};

/**
 * Save personal information
 */
const savePersonalInfo = async (
  registrationId: string,
  userId: string,
  payload: IPersonalInfoRequest,
) => {
  // Validate registration exists
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
  });

  let dob: any;

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  // Validate date of birth
  if (payload.dateOfBirth) {
    dob = new Date(payload.dateOfBirth);
    const age = new Date().getFullYear() - dob.getFullYear();
    if (age < 18) {
      throw new ApiError(400, "Driver must be at least 18 years old");
    }
  }

  // Use transaction to update User model and DriverPersonalInfo atomically
  const result = await prisma.$transaction(async (tx) => {
    // 1. Update User model with name fields and profileImage
    const userUpdateData: Record<string, any> = {};
    if (payload.firstName) userUpdateData.firstName = payload.firstName;
    if (payload.middleName !== undefined)
      userUpdateData.middleName = payload.middleName;
    if (payload.lastName) userUpdateData.lastName = payload.lastName;
    if (payload.profileImage)
      userUpdateData.profileImage = payload.profileImage;

    let updatedUser;
    if (Object.keys(userUpdateData).length > 0) {
      updatedUser = await tx.user.update({
        where: { id: userId },
        data: userUpdateData,
        select: {
          id: true,
          firstName: true,
          middleName: true,
          lastName: true,
          email: true,
          phoneNumber: true,
          profileImage: true,
        },
      });
    } else {
      updatedUser = await tx.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          firstName: true,
          middleName: true,
          lastName: true,
          email: true,
          phoneNumber: true,
          profileImage: true,
        },
      });
    }

    // 2. Create or update DriverPersonalInfo
    const personalInfo = await tx.driverPersonalInfo.upsert({
      where: { registrationId },
      create: {
        registrationId,
        dateOfBirth: dob,
        nationality: payload.nationality || "Nigeria",
        fullAddress: payload.fullAddress,
        city: payload.city,
        postalCode: payload.postalCode,
        experience: payload.experience,
        country: payload.country || "Nigeria",
      },
      update: {
        dateOfBirth: dob,
        nationality: payload.nationality || "Nigeria",
        fullAddress: payload.fullAddress,
        city: payload.city,
        postalCode: payload.postalCode,
        experience: payload.experience,
        country: payload.country || "Nigeria",
      },
    });

    // 3. Update registration step if it's still on this step
    if (registration.currentStep === RegistrationStep.PERSONAL_INFO) {
      await tx.driverRegistration.update({
        where: { id: registrationId },
        data: { currentStep: RegistrationStep.DOCUMENT_VERIFICATION },
      });
    }

    return { user: updatedUser, personalInfo };
  });

  return result;
};

/**
 * Save document verification
 */
const saveDocumentVerification = async (
  registrationId: string,
  payload: IDocumentVerificationRequest,
) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  if (payload?.privacyPolicyAccepted === false) {
    throw new ApiError(400, "Privacy policy must be accepted");
  }

  const documentVerification = await prisma.driverDocumentVerification.upsert({
    where: { registrationId },
    create: {
      registrationId,
      issuingCountry: payload.issuingCountry || "Nigeria",
      documentType: payload.documentType,
      nin: payload.nin,
      ssn: payload.ssn,
      passportPhotoUrl: payload.passportPhotoUrl,
      idCardFrontUrl: payload.idCardFrontUrl,
      idCardBackUrl: payload.idCardBackUrl,
      privacyPolicyAccepted: payload?.privacyPolicyAccepted,
    },
    update: {
      issuingCountry: payload.issuingCountry || "Nigeria",
      documentType: payload.documentType,
      nin: payload.nin,
      ssn: payload.ssn,
      passportPhotoUrl: payload.passportPhotoUrl,
      idCardFrontUrl: payload.idCardFrontUrl,
      idCardBackUrl: payload.idCardBackUrl,
      privacyPolicyAccepted: payload?.privacyPolicyAccepted || false,
    },
  });

  // Update registration step
  if (registration.currentStep === RegistrationStep.DOCUMENT_VERIFICATION) {
    await prisma.driverRegistration.update({
      where: { id: registrationId },
      data: { currentStep: RegistrationStep.DRIVER_LICENSE },
    });
  }

  return documentVerification;
};

/**
 * Save driver's license information
 */
const saveDriverLicense = async (
  registrationId: string,
  payload: IDriverLicenseRequest,
) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  const expiryDate = new Date(payload.expiryDate);
  if (expiryDate < new Date()) {
    throw new ApiError(400, "License has expired");
  }

  const driverLicense = await prisma.driverLicense.upsert({
    where: { registrationId },
    create: {
      registrationId,
      licenseNumber: payload.licenseNumber,
      expiryDate,
      licensePhotoUrl: payload.licensePhotoUrl,
      selfiePhotoUrl: payload.selfiePhotoUrl,
    },
    update: {
      licenseNumber: payload.licenseNumber,
      expiryDate,
      licensePhotoUrl: payload.licensePhotoUrl,
      selfiePhotoUrl: payload.selfiePhotoUrl,
    },
  });

  // Update registration step
  if (registration.currentStep === RegistrationStep.DRIVER_LICENSE) {
    await prisma.driverRegistration.update({
      where: { id: registrationId },
      data: { currentStep: RegistrationStep.VEHICLE_INFORMATION },
    });
  }

  return driverLicense;
};

/**
 * Save vehicle information
 */
const saveVehicleInformation = async (
  registrationId: string,
  payload: IVehicleInformationRequest,
) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  if (
    registration.registrationRole === DriverRegistrationRole.FREIGHT_SERVICE
  ) {
    if (!payload.vehicleSize) {
      throw new ApiError(400, "vehicleSize is required for freight service");
    }

    if (!payload.vehiclePhotos || payload.vehiclePhotos.length === 0) {
      throw new ApiError(400, "At least one vehicle photo is required");
    }
  }

  const vehicleInformation = await prisma.vehicleInformation.upsert({
    where: { registrationId },
    create: {
      registrationId,
      carBrand: payload.carBrand,
      carModel: payload.carModel,
      licensePlateNumber: payload.licensePlateNumber,
      carColor: payload.carColor,
      vehicleSize: payload.vehicleSize,
      vehiclePhotos: payload.vehiclePhotos || [],
    },
    update: {
      carBrand: payload.carBrand,
      carModel: payload.carModel,
      licensePlateNumber: payload.licensePlateNumber,
      carColor: payload.carColor,
      vehicleSize: payload.vehicleSize,
      vehiclePhotos: payload.vehiclePhotos || [],
      motorCycleBrand: payload.motorCycleBrand,
    },
  });

  // Update registration step
  if (registration.currentStep === RegistrationStep.VEHICLE_INFORMATION) {
    await prisma.driverRegistration.update({
      where: { id: registrationId },
      data: { currentStep: RegistrationStep.VEHICLE_DOCUMENTS },
    });
  }

  return vehicleInformation;
};

/**
 * Save vehicle documents
 */
const saveVehicleDocuments = async (
  registrationId: string,
  payload: IVehicleDocumentsRequest,
) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  const vehicleDocuments = await prisma.vehicleDocuments.upsert({
    where: { registrationId },
    create: {
      registrationId,
      vehicleRegistrationUrl: payload.vehicleRegistrationUrl,
      roadworthinessCertUrl: payload.roadworthinessCertUrl,
    },
    update: {
      vehicleRegistrationUrl: payload.vehicleRegistrationUrl,
      roadworthinessCertUrl: payload.roadworthinessCertUrl,
    },
  });

  // Update registration to completed
  await prisma.driverRegistration.update({
    where: { id: registrationId },
    data: { currentStep: RegistrationStep.COMPLETED },
  });

  return vehicleDocuments;
};

/**
 * Save bank account information
 */
const saveBankAccount = async (
  registrationId: string,
  payload: IBankAccountRequest,
) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  const bankAccount = await prisma.bankAccount.create({
    data: {
      registrationId,
      bankName: payload.bankName,
      accountNumber: payload.accountNumber,
    },
  });

  return bankAccount;
};

/**
 * Update bank account information
 */
const updateBankAccount = async (
  bankAccountId: string,
  payload: Partial<IBankAccountRequest>,
) => {
  const bankAccount = await prisma.bankAccount.findUnique({
    where: { id: bankAccountId },
  });

  if (!bankAccount) {
    throw new ApiError(404, "Bank account not found");
  }

  const updatedBankAccount = await prisma.bankAccount.update({
    where: { id: bankAccountId },
    data: payload,
  });

  return updatedBankAccount;
};

/**
 * Delete bank account information
 */
const deleteBankAccount = async (bankAccountId: string) => {
  const bankAccount = await prisma.bankAccount.findUnique({
    where: { id: bankAccountId },
  });

  if (!bankAccount) {
    throw new ApiError(404, "Bank account not found");
  }

  await prisma.bankAccount.delete({
    where: { id: bankAccountId },
  });

  return bankAccount;
};

/**
 * Get registration details
 */
const getRegistrationDetails = async (registrationId: string) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
    include: {
      personalInfo: true,
      documentVerification: true,
      driverLicense: true,
      vehicleInformation: true,
      vehicleDocuments: true,
      bankAccounts: true,
    },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  return registration;
};

/**
 * Get registration by driver ID
 */
const getRegistrationByDriverId = async (driverId: string) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { driverId },
    include: {
      personalInfo: true,
      documentVerification: true,
      driverLicense: true,
      vehicleInformation: true,
      vehicleDocuments: true,
      bankAccounts: true,
    },
  });

  return registration;
};

/**
 * Submit registration for approval (admin action)
 */
const submitRegistration = async (registrationId: string) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
    include: {
      personalInfo: true,
      documentVerification: true,
      driverLicense: true,
      vehicleInformation: true,
      vehicleDocuments: true,
      bankAccounts: true,
    },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  // Validate all steps are completed
  if (!registration.personalInfo) {
    throw new ApiError(400, "Personal information is missing");
  }

  if (!registration.documentVerification) {
    throw new ApiError(400, "Document verification is missing");
  }

  if (!registration.driverLicense) {
    throw new ApiError(400, "Driver license information is missing");
  }

  // if (!registration.vehicleInformation) {
  //   throw new ApiError(400, "Vehicle information is missing");
  // }

  if (!registration.vehicleDocuments) {
    throw new ApiError(400, "Vehicle documents are missing");
  }

  // if (!registration.bankAccounts || registration.bankAccounts.length === 0) {
  //   throw new ApiError(400, "At least one bank account is required")
  // }

  // Update registration status
  const updatedRegistration = await prisma.driverRegistration.update({
    where: { id: registrationId },
    data: {
      status: RegistrationStatus.PENDING,
    },
  });

  return updatedRegistration;
};

/**
 * Approve registration (admin action)
 */
const approveRegistration = async (registrationId: string, note?: string) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
    include: { driver: true },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  // Update registration status
  const updatedRegistration = await prisma.driverRegistration.update({
    where: { id: registrationId },
    data: {
      status: RegistrationStatus.APPROVED,
      note: note,
    },
  });

  // Update driver verification status
  await prisma.driver.update({
    where: { id: registration.driverId },
    data: { isVerified: true },
  });

  return updatedRegistration;
};

/**
 * Reject registration (admin action)
 */
const rejectRegistration = async (
  registrationId: string,
  reason: string,
  note: string,
) => {
  const registration = await prisma.driverRegistration.findUnique({
    where: { id: registrationId },
  });

  if (!registration) {
    throw new ApiError(404, "Registration not found");
  }

  const updatedRegistration = await prisma.driverRegistration.update({
    where: { id: registrationId },
    data: {
      status: RegistrationStatus.REJECTED,
      rejectionReason: reason,
      note: note,
    },
  });

  return updatedRegistration;
};

export const DriverRegistrationService = {
  initializeRegistration,
  savePersonalInfo,
  saveDocumentVerification,
  saveDriverLicense,
  saveVehicleInformation,
  saveVehicleDocuments,
  saveBankAccount,
  updateBankAccount,
  deleteBankAccount,
  getRegistrationDetails,
  getRegistrationByDriverId,
  submitRegistration,
  approveRegistration,
  rejectRegistration,
};
