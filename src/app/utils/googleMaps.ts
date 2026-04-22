import config from '../../config';

/**
 * Calculates the estimated journey time using Google Maps Directions API.
 * Returns the estimated time in minutes.
 */
export const calculateJourneyTimeEstimate = async (
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  stops?: { lat: number; lng: number }[]
): Promise<number | null> => {
  try {
    const apiKey = config.google_maps_api_key;
    if (!apiKey) {
      console.warn("Google Maps API key is missing. Skipping journey time estimation.");
      return null;
    }

    const origin = `${originLat},${originLng}`;
    const destination = `${destLat},${destLng}`;

    let waypointsParam = '';
    if (stops && stops.length > 0) {
      const waypointsStr = stops.map(stop => `${stop.lat},${stop.lng}`).join('|');
      waypointsParam = `&waypoints=${waypointsStr}`;
    }

    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${destination}${waypointsParam}&key=${apiKey}`;

    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Google Maps API error: ${response.status}`);
    }
    const data = await response.json();

    if (data.status === 'OK' && data.routes && data.routes.length > 0) {
      let totalSeconds = 0;
      
      // The route is broken into legs based on waypoints
      data.routes[0].legs.forEach((leg: any) => {
        if (leg.duration && leg.duration.value) {
          totalSeconds += leg.duration.value;
        }
      });

      const totalMinutes = Math.round(totalSeconds / 60);
      return totalMinutes;
    }

    console.warn(`Google Maps API returned status: ${data.status}`);
    return null;
  } catch (error) {
    console.error("Google Maps API Error:", error);
    return null;
  }
};
