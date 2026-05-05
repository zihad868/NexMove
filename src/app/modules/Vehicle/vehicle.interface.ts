export type IVehicleFilterRequest = {
  searchTerm?: string;
  carBrand?: string;
  vehicleType?: string;
  fuelType?: string;
  avalibilityStatus?: string;
};

export type IVehicle = {
  id: string;
  carBrand: string;
  carModel: string;
  yearOfManufature: number;
  VIN: string;
  licencePlateNumber: string;
  vehicleType: string;
  transsmissionType: string;
  fuelType: string;
  seatingCapacity: number;
  cargoSpace: string;
  rentalperDay: number;
  minimumRentalDuraton: number;
  lateReturnFee: number;
  securityDeposit: number;
  avalibilityStatus: boolean;
  Extrafeature: string[];
  thumbnail: string;
  content: string;
  vehiclePictures: string[];
  performanceContent: string;
  performancePictures: string[];
  functionalityContent: string;
  functionalityPictures: string[];
  createdAt: Date;
  updatedAt: Date;
};
