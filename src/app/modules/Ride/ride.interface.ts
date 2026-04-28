import { PaymentMethod } from "@prisma/client"

export interface ICreateRideRequest {
  userId: string
  pickup: {
    lat: number
    lng: number
    address?: string
  }
  destination: {
    lat: number
    lng: number
    address?: string
  }
  stops?: Array<{
    lat: number
    lng: number
    address?: string
  }>
  offeredPrice?: number // Optional - user can adjust base price
  paymentMethod?: PaymentMethod // Defaults to CASH if not provided
  scheduledFor?: string | Date // Optional ISO datetime to schedule ride start
}

export interface ICounterOfferRequest {
  driverId: string
  rideId: string
  offeredPrice: number
  arrivingIn: number,
  message?: string
}

export interface IAcceptOfferRequest {
  offerId: string
  rideId: string
  userId: string
}

export interface IAcceptRideRequest {
  driverId: string
  rideId: string
}

export interface IUserCounterOfferRequest {
  userId: string
  rideId: string
  driverIds: string[] // Can send to multiple drivers
  offeredPrice: number
  message?: string
}

export interface ISelectDriverRequest {
  userId: string
  rideId: string
  driverId: string // Selected driver who will get the ride
}
export interface IUpdateRideRequest {
  rideId: string
  userId: string
  offeredPrice: number
  paymentMethod?: PaymentMethod
  autoAcceptEnabled?: boolean
  autoAcceptPrice?: number
}
