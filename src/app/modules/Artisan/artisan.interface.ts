export interface ICreateArtisanRequest {
  registrationId: string;
  craftId: string;
  teamSize?: string;
  businessName?: string;
  businessEmail?: string;
  lat?: number;
  lng?: number;
  address?: string;
}

export interface IUpdateArtisanRequest {
  craft?: string;
  teamSize?: number;
  businessName?: string;
  businessEmail?: string;
}

export interface ICreateArtisanAvailabilityRequest {
  artisanId: string;
  day: string;
  openingHour?: string;
  closingHour?: string;
  available?: boolean;
}

export interface IUpdateArtisanAvailabilityRequest {
  openingHour?: string;
  closingHour?: string;
  available?: boolean;
}
