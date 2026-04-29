// ============ COURIER DELIVERY INTERFACES ============

export interface ICreateDeliveryRequest {
  userId: string
  deliveryType: "STANDARD" | "FRAGILE" | "PERISHABLE" | "URGENT"
  vehicleType: "MOTORCYCLE" | "CAR" | "VAN"
  paymentMethod: "CASH" | "CARD" | "BANK_TRANSFER"

  // Route
  pickupLat: number
  pickupLng: number
  pickupAddress: string

  destinationLat: number
  destinationLng: number
  destinationAddress: string

  // Pricing
  offeredPrice?: number
  autoAcceptEnabled?: boolean
  autoAcceptPrice?: number

  // Package Info
  packageDescription?: string
  estimatedWeight?: "Light" | "Medium" | "Heavy"
  specialInstructions?: string

  // Sender
  senderName: string
  senderPhone: string
  senderEmail?: string

  // Receiver
  receiverName: string
  receiverPhone: string
  receiverEmail?: string
}

export interface IDeliveryResponse {
  id: string
  userId: string
  courierId?: string
  deliveryType: string
  vehicleType: string
  status: string
  paymentMethod: string

  pickupLat: number
  pickupLng: number
  pickupAddress?: string

  destinationLat: number
  destinationLng: number
  destinationAddress?: string

  basePriceGenerated: number
  offeredPrice?: number
  finalPrice?: number

  senderName: string
  senderPhone: string

  receiverName: string
  receiverPhone: string

  startedAt?: Date
  completedAt?: Date
  cancelledAt?: Date

  createdAt: Date
  updatedAt: Date
}

export interface IMakeOfferRequest {
  deliveryId: string
  courierId: string
  offeredPrice: number
  estimatedTimeMin: number
  message?: string
}

export interface IOfferResponse {
  id: string
  deliveryId: string
  courierId: string
  offeredPrice: number
  estimatedTimeMin: number
  status: string
  createdAt: Date
  updatedAt: Date
}

export interface IAcceptOfferRequest {
  offerId: string
  userId: string
}

export interface IConfirmDeliveryRequest {
  deliveryId: string
  courierId: string
  pin: string // 4-digit PIN
}

export interface IRateDeliveryRequest {
  deliveryId: string
  rating: number // 1-5
  feedback?: string
}

export interface IRatingResponse {
  id: string
  deliveryId: string
  rating: number
  feedback?: string
  createdAt: Date
}

export interface IDeliveryListResponse {
  deliveries: IDeliveryResponse[]
  total: number
  page: number
  limit: number
}

export interface IDeliveryTrackingResponse {
  id: string
  status: string
  currentLocation?: {
    lat: number
    lng: number
  }
  estimatedArrival?: Date
  courier?: {
    name: string
    phone: string
    rating?: number
  }
  stops: Array<{
    sequence: number
    address: string
    status: string
    arrivedAt?: Date
  }>
}
export interface IFindDriverRequest {
  deliveryId: string;
  offeredPrice?: number;
  autoAcceptEnabled?: boolean;
  packageDescription?: string;
  estimatedWeight?: "Light" | "Medium" | "Heavy";
  specialInstructions?: string;
  senderName?: string;
  senderPhone?: string;
  senderEmail?: string;
  receiverName?: string;
  receiverPhone?: string;
  receiverEmail?: string;
}
