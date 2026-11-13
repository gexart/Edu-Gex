export interface GeoCoordinate {
  latitude: number;
  longitude: number;
}

export interface TransportStopPoint extends GeoCoordinate {
  id: string;
  name: string;
  pickupTime: string;
  dropTime: string;
  sequenceOrder: number;
}

export interface TelemetryPoint extends GeoCoordinate {
  speedKmh: number;
  heading?: number;
  batteryLevel?: number;
  recordedAt: string;
}

export interface StopEtaResult {
  stopId: string;
  stopName: string;
  distanceMeters: number;
  estimatedMinutes: number;
  formattedEta: string;
  isPassed: boolean;
}

/**
 * Calculates Haversine distance in meters between two coordinates.
 */
export function calculateHaversineDistance(
  coord1: GeoCoordinate,
  coord2: GeoCoordinate
): number {
  const R = 6371e3; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const lat1 = toRad(coord1.latitude);
  const lat2 = toRad(coord2.latitude);
  const deltaLat = toRad(coord2.latitude - coord1.latitude);
  const deltaLng = toRad(coord2.longitude - coord1.longitude);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

/**
 * Checks if a vehicle is within geofence radius of a route or point.
 */
export function isWithinGeofence(
  currentPos: GeoCoordinate,
  targetPos: GeoCoordinate,
  radiusMeters = 300
): boolean {
  const distance = calculateHaversineDistance(currentPos, targetPos);
  return distance <= radiusMeters;
}

/**
 * Checks if current speed exceeds maximum speed threshold.
 */
export function isOverspeeding(
  speedKmh: number,
  speedLimitKmh = 50
): boolean {
  return speedKmh > speedLimitKmh;
}

/**
 * Estimates ETAs for upcoming stops along a route.
 */
export function calculateStopsEta(
  currentPos: GeoCoordinate,
  currentSpeedKmh: number,
  stops: TransportStopPoint[],
  currentStopIndex = 0
): StopEtaResult[] {
  // Use average urban school bus speed of 25 km/h if stopped or idling
  const effectiveSpeed = currentSpeedKmh > 5 ? currentSpeedKmh : 25;
  const speedMetersPerMin = (effectiveSpeed * 1000) / 60;

  let cumulativeDistance = 0;
  let previousPoint = currentPos;

  return stops.map((stop, idx) => {
    const isPassed = idx < currentStopIndex;
    if (isPassed) {
      return {
        stopId: stop.id,
        stopName: stop.name,
        distanceMeters: 0,
        estimatedMinutes: 0,
        formattedEta: 'Departed',
        isPassed: true,
      };
    }

    const distFromPrev = calculateHaversineDistance(previousPoint, stop);
    cumulativeDistance += distFromPrev;
    previousPoint = stop;

    // Add 1.5 minutes dwell time per intermediate stop
    const dwellMinutes = (idx - currentStopIndex) * 1.5;
    const travelMinutes = cumulativeDistance / speedMetersPerMin;
    const totalMinutes = Math.max(1, Math.round(travelMinutes + dwellMinutes));

    return {
      stopId: stop.id,
      stopName: stop.name,
      distanceMeters: cumulativeDistance,
      estimatedMinutes: totalMinutes,
      formattedEta: `${totalMinutes} min`,
      isPassed: false,
    };
  });
}

