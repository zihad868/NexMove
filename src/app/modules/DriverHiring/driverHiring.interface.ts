// ============ DRIVER HIRING INTERFACES ============

export interface ICreateHiringRequest {
  userId: string;

  // Duration
  startDateTime: Date;
  endDateTime: Date;
  durationDays: number;
  durationHours: number;

  // Route
  pickupLat: number;
  pickupLng: number;
  pickupAddress: string;

  // Destination
  destinationLat: number;
  destinationLng: number;
  destinationAddress: string;

  // Stops (optional)
  stops?: Array<{
    sequence: number;
    lat: number;
    lng: number;
    address: string;
  }>;

  // Vehicle
  vehicleOwnership: "USER_PROVIDES" | "DRIVER_PROVIDES";
  carPictures?: string[];

  // If user provides vehicle
  userVehicle?: {
    vehicleType: string;
    carBrand: string;
    carModel: string;
    transmission: string;
    licensePlate?: string;
    carColor?: string;
    carImages: string[];
  };

  // If driver provides vehicle
  requestedVehicleType?: string;
  requestedCarBrand?: string;
  requestedCarModel?: string;
  requestedTransmission?: string;

  // Pricing
  offeredPrice?: number;
  autoAcceptEnabled?: boolean;
  autoAcceptPrice?: number;

  // Payment
  paymentMethod: "CASH" | "CARD" | "BANK_TRANSFER";

  // Special requests
  specialRequests?: string;
}

export interface IHiringResponse {
  id: string;
  userId: string;
  hiredDriverId?: string;

  startDateTime: Date;
  endDateTime: Date;
  durationDays: number;
  durationHours: number;

  pickupLat: number;
  pickupLng: number;
  pickupAddress?: string;

  vehicleOwnership: string;
  dailyRate: number;
  totalEstimatedCost: number;
  offeredPrice?: number;
  finalPrice?: number;

  requestStatus: string;

  acceptedAt?: Date;
  startedAt?: Date;
  completedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

export interface IMakeHiringOfferRequest {
  hiringId: string;
  driverId: string;
  dailyRate: number;
  totalPrice: number;
  message?: string;
  driverProvidesVehicle?: boolean;
  vehicleDetails?: string;
}

export interface IHiringOfferResponse {
  id: string;
  hiringId: string;
  driverId: string;
  dailyRate: number;
  totalPrice: number;
  message?: string;
  driverProvidesVehicle: boolean;
  vehicleDetails?: string;
  requestStatus: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAcceptHiringOfferRequest {
  offerId: string;
  userId: string;
}

export interface ICompleteHiringRequest {
  hiringId: string;
  userId: string;
}

export interface IRateHiringRequest {
  hiringId: string;
  rating: number; // 1-5
  feedback?: string;
  tags?: string[]; // ["Friendly Driver", "Smooth Ride", etc.]
}

export interface IHiringRatingResponse {
  id: string;
  hiringId: string;
  rating: number;
  feedback?: string;
  tags?: string[];
  createdAt: Date;
}

export interface IHiringListResponse {
  hirings: IHiringResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface IHiringTrackingResponse {
  id: string;
  requestStatus: string;
  currentLocation?: {
    lat: number;
    lng: number;
  };
  driver?: {
    name: string;
    phone: string;
    rating?: number;
  };
  stops: Array<{
    sequence: number;
    address: string;
    status: string;
    arrivedAt?: Date;
  }>;
  startDateTime: Date;
  endDateTime: Date;
  daysRemaining: number;
  hoursRemaining: number;
}

export interface IDriverHiringDetailsResponse extends IHiringResponse {
  user?: {
    id: string;
    name: string;
    profileImage?: string;
  };
  hiredDriver?: {
    id: string;
    name: string;
    email?: string;
    phoneNumber?: string;
    profileImage?: string;
  };
  userVehicle?: {
    vehicleType: string;
    carBrand: string;
    carModel: string;
    transmission: string;
    carImages: string[];
  };
  offers?: Array<{
    id: string;
    dailyRate: number;
    totalPrice: number;
    status: string;
    createdAt: Date;
  }>;
  stops?: Array<{
    sequence: number;
    address: string;
    status: string;
  }>;
  rating?: {
    rating: number;
    feedback?: string;
    tags?: string[];
  };
}
