import { FreightVehicleSize, PaymentMethod } from "@prisma/client"

export interface ICreateFreightRequest {
  userId: string
  vehicleSize: FreightVehicleSize
  paymentMethod: PaymentMethod
  pickupLat: number
  pickupLng: number
  pickupAddress?: string
  destinationLat: number
  destinationLng: number
  destinationAddress?: string
  offeredPrice?: number
  autoAcceptEnabled?: boolean
  autoAcceptPrice?: number
  cargoDescription?: string
  cargoPhotos?: string[]
  loadersRequired?: number
  specialInstructions?: string
  scheduledAt?: Date | string
  receiverName: string
  receiverPhone: string
}

export interface IMakeFreightOfferRequest {
  freightId: string
  driverId: string
  offeredPrice: number
  estimatedTimeMin?: number
  message?: string
}

export interface IFindDriverFreightRequest {
  freightId: string
  paymentMethod?: PaymentMethod
  offeredPrice?: number
  autoAcceptEnabled?: boolean
  autoAcceptPrice?: number
  cargoDescription?: string
  loadersRequired?: number
  specialInstructions?: string
  receiverName?: string
  receiverPhone?: string
}

export interface IAcceptFreightOfferRequest {
  offerId: string
  userId: string
}

export interface IConfirmFreightRequest {
  freightId: string
  driverId: string
  pin: string
}

export interface IRateFreightRequest {
  freightId: string
  rating: number
  feedback?: string
  tags?: string[]
}

export interface ICancelFreightRequest {
  reason: string
}

export interface IUserCompleteFreightRequest {
  freightId: string
  userId: string
}

export interface IDriverConfirmPaymentRequest {
  freightId: string
  driverId: string
}
