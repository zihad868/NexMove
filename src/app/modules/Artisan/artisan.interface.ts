export interface ICreateArtisanRequest {
  registrationId: string;
  craft: string;
  teamSize?: number;
}

export interface IUpdateArtisanRequest {
  craft?: string;
  teamSize?: number;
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
