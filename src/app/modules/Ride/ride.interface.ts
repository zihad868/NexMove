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
  message?: string
}

export interface IAcceptOfferRequest {
  userId: string
  rideId: string
  offerId: string
}

export interface IAcceptRideRequest {
  driverId: string
  rideId: string
}
