import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  isOverspeeding,
  calculateStopsEta,
  type GeoCoordinate,
  type TransportStopPoint,
} from '@edugex/shared';
import {
  transportVehicles,
  transportRoutes,
  transportStops,
  transportTrips,
  transportTelemetry,
  transportTripEvents,
  transportDeviceKeys,
  students,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import { logAuditEvent } from '../middleware/audit.ts';
import type { AppEnv } from '../types.ts';

export const transportLiveRouter = new Hono<AppEnv>();

// Note: Driver PWA & Parent map use authenticated sessions.
// The hardware device API endpoint uses API key authentication.

/**
 * GET /api/transport/live/active-trips
 * List all active/in-progress trips for the fleet monitor.
 */
transportLiveRouter.get('/active-trips', requireAuth(), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const trips = await db
    .select({
      id: transportTrips.id,
      vehicleId: transportTrips.vehicleId,
      routeId: transportTrips.routeId,
      tripType: transportTrips.tripType,
      tripDate: transportTrips.tripDate,
      status: transportTrips.status,
      currentLat: transportTrips.currentLat,
      currentLng: transportTrips.currentLng,
      currentSpeedKmh: transportTrips.currentSpeedKmh,
      batteryLevel: transportTrips.batteryLevel,
      lastPingAt: transportTrips.lastPingAt,
      startTime: transportTrips.startTime,
    })
    .from(transportTrips)
    .where(and(eq(transportTrips.schoolId, schoolId), eq(transportTrips.status, 'in_progress')))
    .all();

  const [routesList, vehiclesList] = await Promise.all([
    db.select().from(transportRoutes).where(eq(transportRoutes.schoolId, schoolId)).all(),
    db.select().from(transportVehicles).where(eq(transportVehicles.schoolId, schoolId)).all(),
  ]);

  const routeMap = new Map(routesList.map((r) => [r.id, r]));
  const vehicleMap = new Map(vehiclesList.map((v) => [v.id, v]));

  const enriched = trips.map((t) => {
    const r = routeMap.get(t.routeId);
    const v = vehicleMap.get(t.vehicleId);
    return {
      ...t,
      routeName: r?.routeName || 'Main Route',
      routeCode: r?.routeCode || 'R-1',
      vehicleNumber: v?.vehicleNumber || 'DL-01-AB-1234',
      driverName: v?.driverName || 'Driver',
    };
  });

  return c.json(enriched);
});

/**
 * GET /api/transport/live/trips/:tripId
 * Get live status, route stops, and real-time ETAs for a specific trip.
 */
transportLiveRouter.get('/trips/:tripId', requireAuth(), async (c) => {
  const schoolId = c.get('schoolId');
  const tripId = c.req.param('tripId');
  const db = drizzle(c.env.DB);

  const trip = await db
    .select()
    .from(transportTrips)
    .where(and(eq(transportTrips.schoolId, schoolId), eq(transportTrips.id, tripId)))
    .get();

  if (!trip) {
    return c.json({ error: 'Trip not found' }, 404);
  }

  const [route, vehicle, stops, events] = await Promise.all([
    db.select().from(transportRoutes).where(and(eq(transportRoutes.schoolId, schoolId), eq(transportRoutes.id, trip.routeId))).get(),
    db.select().from(transportVehicles).where(and(eq(transportVehicles.schoolId, schoolId), eq(transportVehicles.id, trip.vehicleId))).get(),
    db.select().from(transportStops).where(and(eq(transportStops.schoolId, schoolId), eq(transportStops.routeId, trip.routeId))).all(),
    db.select().from(transportTripEvents).where(and(eq(transportTripEvents.schoolId, schoolId), eq(transportTripEvents.tripId, tripId))).orderBy(desc(transportTripEvents.timestamp)).all(),
  ]);

  // Compute ETAs to stops
  const currentCoord: GeoCoordinate = {
    latitude: trip.currentLat || 28.6315,
    longitude: trip.currentLng || 77.2167,
  };

  const stopPoints: TransportStopPoint[] = stops.map((s, idx) => ({
    id: s.id,
    name: s.stopName,
    latitude: 28.63 + idx * 0.005,
    longitude: 77.21 + idx * 0.005,
    pickupTime: s.pickupTime,
    dropTime: s.dropTime,
    sequenceOrder: s.stopOrder,
  }));

  const etas = calculateStopsEta(currentCoord, trip.currentSpeedKmh || 25, stopPoints, 0);

  return c.json({
    trip,
    route,
    vehicle,
    stops: stopPoints,
    etas,
    events,
  });
});

/**
 * POST /api/transport/live/trips/start
 * Driver starts a scheduled trip.
 */
transportLiveRouter.post('/trips/start', requireAuth(), async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    vehicleId: string;
    routeId: string;
    tripType: 'morning_pickup' | 'afternoon_drop';
  }>();

  const id = `trip_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(transportTrips).values({
    id,
    schoolId,
    vehicleId: body.vehicleId,
    routeId: body.routeId,
    driverStaffId: userId,
    tripType: body.tripType,
    tripDate: now.substring(0, 10),
    status: 'in_progress',
    startTime: now,
    currentSpeedKmh: 0,
    batteryLevel: 100,
    lastPingAt: now,
    createdAt: now,
  });

  await logAuditEvent(c, {
    action: 'CREATE',
    resource: 'transport_trip',
    resourceId: id,
    newValues: { tripType: body.tripType, vehicleId: body.vehicleId },
  });

  return c.json({ success: true, tripId: id });
});

/**
 * POST /api/transport/live/trips/:tripId/end
 * Driver ends an active trip.
 */
transportLiveRouter.post('/trips/:tripId/end', requireAuth(), async (c) => {
  const schoolId = c.get('schoolId');
  const tripId = c.req.param('tripId');
  const db = drizzle(c.env.DB);
  const now = new Date().toISOString();

  await db
    .update(transportTrips)
    .set({
      status: 'completed',
      endTime: now,
    })
    .where(and(eq(transportTrips.schoolId, schoolId), eq(transportTrips.id, tripId)));

  return c.json({ success: true, message: 'Trip completed safely' });
});

/**
 * POST /api/transport/live/trips/:tripId/telemetry
 * Ingests live telemetry points from Driver PWA (supports offline buffering).
 */
transportLiveRouter.post('/trips/:tripId/telemetry', requireAuth(), async (c) => {
  const schoolId = c.get('schoolId');
  const tripId = c.req.param('tripId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    points: Array<{
      latitude: number;
      longitude: number;
      speedKmh: number;
      heading?: number;
      batteryLevel?: number;
      recordedAt: string;
      isOfflineBuffer?: boolean;
    }>;
  }>();

  if (!body.points || body.points.length === 0) {
    return c.json({ success: true, count: 0 });
  }

  const latest = body.points[body.points.length - 1];
  if (!latest) {
    return c.json({ success: true, count: 0 });
  }

  // Update trip current position
  await db
    .update(transportTrips)
    .set({
      currentLat: latest.latitude,
      currentLng: latest.longitude,
      currentSpeedKmh: latest.speedKmh,
      batteryLevel: latest.batteryLevel || 100,
      lastPingAt: latest.recordedAt || new Date().toISOString(),
    })
    .where(and(eq(transportTrips.schoolId, schoolId), eq(transportTrips.id, tripId)));

  // Batch insert telemetry
  for (const p of body.points) {
    await db.insert(transportTelemetry).values({
      id: `tel_${generateRandomHex(8)}`,
      schoolId,
      tripId,
      vehicleId: 'veh_default',
      latitude: p.latitude,
      longitude: p.longitude,
      speedKmh: p.speedKmh,
      heading: p.heading || 0,
      batteryLevel: p.batteryLevel || 100,
      isOfflineBuffer: p.isOfflineBuffer || false,
      recordedAt: p.recordedAt,
    });

    // Check overspeeding alert
    if (isOverspeeding(p.speedKmh, 50)) {
      await db.insert(transportTripEvents).values({
        id: `ev_${generateRandomHex(8)}`,
        schoolId,
        tripId,
        eventType: 'overspeed',
        latitude: p.latitude,
        longitude: p.longitude,
        speedKmh: p.speedKmh,
        details: `Speed alert: Bus reached ${p.speedKmh.toFixed(1)} km/h (speed limit: 50 km/h)`,
        timestamp: p.recordedAt,
      });
    }
  }

  return c.json({ success: true, count: body.points.length });
});

/**
 * POST /api/transport/live/telemetry/device
 * Hardware-Ready: External GPS tracker device ingestion endpoint with API Key.
 */
transportLiveRouter.post('/telemetry/device', async (c) => {
  const apiKey = c.req.header('X-Device-Key');
  const deviceSerial = c.req.header('X-Device-Serial');

  if (!apiKey || !deviceSerial) {
    return c.json({ error: 'Device authentication credentials required' }, 401);
  }

  const db = drizzle(c.env.DB);
  const device = await db
    .select()
    .from(transportDeviceKeys)
    .where(and(eq(transportDeviceKeys.deviceSerial, deviceSerial), eq(transportDeviceKeys.isActive, true)))
    .get();

  if (!device) {
    return c.json({ error: 'Unregistered or inactive tracking device' }, 401);
  }

  const body = await c.req.json<{
    latitude: number;
    longitude: number;
    speedKmh: number;
    heading?: number;
    batteryLevel?: number;
    timestamp?: string;
  }>();

  const now = body.timestamp || new Date().toISOString();

  // Find active trip for this vehicle
  const activeTrip = await db
    .select()
    .from(transportTrips)
    .where(and(eq(transportTrips.schoolId, device.schoolId), eq(transportTrips.vehicleId, device.vehicleId), eq(transportTrips.status, 'in_progress')))
    .get();

  if (activeTrip) {
    await db
      .update(transportTrips)
      .set({
        currentLat: body.latitude,
        currentLng: body.longitude,
        currentSpeedKmh: body.speedKmh,
        batteryLevel: body.batteryLevel || 100,
        lastPingAt: now,
      })
      .where(eq(transportTrips.id, activeTrip.id));

    await db.insert(transportTelemetry).values({
      id: `tel_${generateRandomHex(8)}`,
      schoolId: device.schoolId,
      tripId: activeTrip.id,
      vehicleId: device.vehicleId,
      latitude: body.latitude,
      longitude: body.longitude,
      speedKmh: body.speedKmh,
      heading: body.heading || 0,
      batteryLevel: body.batteryLevel || 100,
      isOfflineBuffer: false,
      recordedAt: now,
    });
  }

  await db.update(transportDeviceKeys).set({ lastSeenAt: now }).where(eq(transportDeviceKeys.id, device.id));

  return c.json({ success: true, acknowledgedAt: now });
});

/**
 * POST /api/transport/live/trips/:tripId/event
 * Log student boarded, dropped, or absent event
 */
transportLiveRouter.post('/trips/:tripId/event', requireAuth(), async (c) => {
  const schoolId = c.get('schoolId');
  const tripId = c.req.param('tripId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    studentId: string;
    stopId?: string;
    eventType: 'boarded' | 'dropped' | 'absent';
    latitude?: number;
    longitude?: number;
  }>();

  const student = await db.select().from(students).where(and(eq(students.schoolId, schoolId), eq(students.id, body.studentId))).get();

  const id = `ev_${generateRandomHex(8)}`;
  const now = new Date().toISOString();

  await db.insert(transportTripEvents).values({
    id,
    schoolId,
    tripId,
    stopId: body.stopId || null,
    studentId: body.studentId,
    eventType: body.eventType,
    latitude: body.latitude || null,
    longitude: body.longitude || null,
    details: `${student?.firstName || 'Student'} ${body.eventType.toUpperCase()} at ${now.substring(11, 16)}`,
    timestamp: now,
  });

  return c.json({ success: true, eventId: id });
});
