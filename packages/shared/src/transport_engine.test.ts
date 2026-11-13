import { describe, it, expect } from 'vitest';
import {
  calculateHaversineDistance,
  isWithinGeofence,
  isOverspeeding,
  calculateStopsEta,
  type TransportStopPoint,
} from './transport_engine';

describe('Transport & Live Bus Tracking Engine', () => {
  // Connaught Place to India Gate, New Delhi (~2.4 km)
  const connaughtPlace = { latitude: 28.6315, longitude: 77.2167 };
  const indiaGate = { latitude: 28.6129, longitude: 77.2295 };

  it('calculates realistic distance between geographic coordinates', () => {
    const dist = calculateHaversineDistance(connaughtPlace, indiaGate);
    expect(dist).toBeGreaterThan(2000); // ~2.4 km
    expect(dist).toBeLessThan(2600);
  });

  it('verifies geofence radius boundary', () => {
    // 50 meters away
    const nearby = { latitude: 28.6318, longitude: 77.2169 };
    expect(isWithinGeofence(connaughtPlace, nearby, 100)).toBe(true);

    // 2.4 km away with 300m geofence
    expect(isWithinGeofence(connaughtPlace, indiaGate, 300)).toBe(false);
  });

  it('detects overspeeding against speed limit', () => {
    expect(isOverspeeding(45, 50)).toBe(false);
    expect(isOverspeeding(52, 50)).toBe(true);
  });

  it('computes sequential stop ETAs along a route', () => {
    const stops: TransportStopPoint[] = [
      {
        id: 'stop_1',
        name: 'Sector 14 Market',
        latitude: 28.6300,
        longitude: 77.2180,
        pickupTime: '07:30',
        dropTime: '14:30',
        sequenceOrder: 1,
      },
      {
        id: 'stop_2',
        name: 'Community Center',
        latitude: 28.6250,
        longitude: 77.2220,
        pickupTime: '07:40',
        dropTime: '14:40',
        sequenceOrder: 2,
      },
      {
        id: 'stop_3',
        name: 'School Campus Gate',
        latitude: 28.6150,
        longitude: 77.2280,
        pickupTime: '07:55',
        dropTime: '14:55',
        sequenceOrder: 3,
      },
    ];

    const currentBusPos = { latitude: 28.6350, longitude: 77.2150 };
    const etas = calculateStopsEta(currentBusPos, 30, stops, 0);

    expect(etas.length).toBe(3);
    expect(etas[0]!.isPassed).toBe(false);
    expect(etas[0]!.estimatedMinutes).toBeGreaterThan(0);
    expect(etas[2]!.distanceMeters).toBeGreaterThan(etas[0]!.distanceMeters);
    expect(etas[2]!.estimatedMinutes).toBeGreaterThan(etas[0]!.estimatedMinutes);
  });
});
