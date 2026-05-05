export type ICarRentFilterRequest = {
  searchTerm?: string;
  requestStatus?: string;
  vehicleId?: string;
  userId?: string;
  filterType?: string;
};

export type ICarRent = {
  id: string;
  vehicleId: string;
  userId: string;
  pickupLat: string;
  pickupLong: string;
  pickupAdress?: string;
  requestStatus: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
  returnLat: string;
  returnLong: string;
  returnAdress?: string;
  pickupDate: Date;
  returnDate: Date;
  hasChildSeat: boolean;
  hasDashCam: boolean;
  hasCleaning: boolean;
  hasPetFriendly: boolean;
  basePrice?: number;
  addOnsPrice?: number;
  totalPrice?: number;
  createdAt: Date;
  updatedAt: Date;
};
