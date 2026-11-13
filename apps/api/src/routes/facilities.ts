import { Hono } from 'hono';
import { eq, desc, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  TransportRouteCreateSchema,
  TransportStopCreateSchema,
  TransportVehicleCreateSchema,
  StudentTransportAllocationSchema,
  HostelBuildingCreateSchema,
  HostelRoomCreateSchema,
  HostelAllocationCreateSchema,
  HostelVisitorLogCreateSchema,
  formatPaiseToInr,
} from '@edugex/shared';
import {
  transportRoutes,
  transportStops,
  transportVehicles,
  studentTransportAllocations,
  hostelBuildings,
  hostelRooms,
  hostelAllocations,
  hostelVisitors,
  students,
} from '../db/schema.ts';
import { requireAuth, requirePermission } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const facilitiesRouter = new Hono<AppEnv>();

facilitiesRouter.use('*', requireAuth());

/* =====================================================================
 * Transport Endpoints
 * ===================================================================== */

/**
 * GET /api/facilities/transport/routes
 */
facilitiesRouter.get('/transport/routes', requirePermission('facilities', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const routes = await db
    .select()
    .from(transportRoutes)
    .where(eq(transportRoutes.schoolId, schoolId));

  const allStops = await db
    .select()
    .from(transportStops)
    .where(eq(transportStops.schoolId, schoolId));

  const result = routes.map((r) => ({
    ...r,
    monthlyFareFormatted: formatPaiseToInr(r.monthlyFarePaise),
    stops: allStops.filter((s) => s.routeId === r.id),
  }));

  return c.json(result);
});

/**
 * POST /api/facilities/transport/routes
 */
facilitiesRouter.post(
  '/transport/routes',
  requirePermission('facilities', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = TransportRouteCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid route payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const id = `tr_${generateRandomHex(8)}`;

    await db.insert(transportRoutes).values({
      id,
      schoolId,
      routeName: parsed.data.name,
      routeCode: parsed.data.code.toUpperCase(),
      startLocation: 'Main Campus',
      endLocation: 'City Center',
      monthlyFarePaise: parsed.data.monthlyFeePaise,
    });

    return c.json({ id, message: 'Transport route created successfully' }, 201);
  }
);

/**
 * POST /api/facilities/transport/stops
 */
facilitiesRouter.post(
  '/transport/stops',
  requirePermission('facilities', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = TransportStopCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid stop payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const id = `ts_${generateRandomHex(8)}`;

    await db.insert(transportStops).values({
      id,
      schoolId,
      routeId: parsed.data.routeId,
      stopName: parsed.data.stopName,
      stopOrder: parsed.data.stopOrder,
      pickupTime: parsed.data.pickupTime ?? '07:30',
      dropTime: parsed.data.dropTime ?? '15:30',
      farePaise: parsed.data.feePaise,
    });

    return c.json({ id, message: 'Stop added to route successfully' }, 201);
  }
);

/**
 * GET /api/facilities/transport/vehicles
 */
facilitiesRouter.get('/transport/vehicles', requirePermission('facilities', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const vehicles = await db
    .select()
    .from(transportVehicles)
    .where(eq(transportVehicles.schoolId, schoolId));

  const now = new Date().getTime();

  const enriched = vehicles.map((v) => {
    let insuranceExpiringSoon = false;
    let fitnessExpiringSoon = false;

    if (v.insuranceExpiry) {
      const diff = new Date(v.insuranceExpiry).getTime() - now;
      if (diff > 0 && diff < 30 * 24 * 60 * 60 * 1000) {
        insuranceExpiringSoon = true;
      }
    }

    if (v.fitnessExpiry) {
      const diff = new Date(v.fitnessExpiry).getTime() - now;
      if (diff > 0 && diff < 30 * 24 * 60 * 60 * 1000) {
        fitnessExpiringSoon = true;
      }
    }

    return {
      ...v,
      insuranceExpiringSoon,
      fitnessExpiringSoon,
    };
  });

  return c.json(enriched);
});

/**
 * POST /api/facilities/transport/vehicles
 */
facilitiesRouter.post(
  '/transport/vehicles',
  requirePermission('facilities', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = TransportVehicleCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid vehicle payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const id = `tv_${generateRandomHex(8)}`;

    await db.insert(transportVehicles).values({
      id,
      schoolId,
      vehicleNumber: parsed.data.registrationNumber.toUpperCase(),
      capacity: parsed.data.capacity,
      driverName: 'Surinder Singh',
      driverPhone: '+91 98765 43210',
      driverLicense: 'DL-04202200192',
      insuranceExpiry: parsed.data.insuranceExpiryDate ?? '2027-03-31',
      fitnessExpiry: parsed.data.fitnessExpiryDate ?? '2027-02-28',
      pollutionExpiry: parsed.data.pollutionExpiryDate ?? '2026-12-31',
    });

    return c.json({ id, message: 'Vehicle registered successfully' }, 201);
  }
);

/**
 * GET /api/facilities/transport/allocations
 */
facilitiesRouter.get('/transport/allocations', requirePermission('facilities', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const allocs = await db
    .select({
      id: studentTransportAllocations.id,
      studentId: studentTransportAllocations.studentId,
      routeId: studentTransportAllocations.routeId,
      stopId: studentTransportAllocations.stopId,
      status: studentTransportAllocations.status,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      routeName: transportRoutes.routeName,
      routeCode: transportRoutes.routeCode,
    })
    .from(studentTransportAllocations)
    .innerJoin(students, eq(studentTransportAllocations.studentId, students.id))
    .innerJoin(transportRoutes, eq(studentTransportAllocations.routeId, transportRoutes.id))
    .where(eq(studentTransportAllocations.schoolId, schoolId));

  return c.json(allocs);
});

/**
 * POST /api/facilities/transport/allocations
 */
facilitiesRouter.post(
  '/transport/allocations',
  requirePermission('facilities', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = StudentTransportAllocationSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid allocation payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const id = `ta_${generateRandomHex(8)}`;

    await db.insert(studentTransportAllocations).values({
      id,
      schoolId,
      studentId: parsed.data.studentId,
      routeId: parsed.data.routeId,
      stopId: parsed.data.stopId ?? 'stop_default',
      academicYearId: parsed.data.academicYearId,
      status: 'active',
    });

    return c.json({ id, message: 'Student allocated to route successfully' }, 201);
  }
);

/* =====================================================================
 * Hostel Endpoints
 * ===================================================================== */

/**
 * GET /api/facilities/hostel/buildings
 */
facilitiesRouter.get('/hostel/buildings', requirePermission('facilities', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const bList = await db
    .select()
    .from(hostelBuildings)
    .where(eq(hostelBuildings.schoolId, schoolId));

  const allRooms = await db
    .select()
    .from(hostelRooms)
    .where(eq(hostelRooms.schoolId, schoolId));

  const result = bList.map((b) => ({
    ...b,
    rooms: allRooms
      .filter((r) => r.buildingId === b.id)
      .map((r) => ({
        ...r,
        feeFormatted: formatPaiseToInr(r.annualFeePaise),
      })),
  }));

  return c.json(result);
});

/**
 * POST /api/facilities/hostel/buildings
 */
facilitiesRouter.post(
  '/hostel/buildings',
  requirePermission('facilities', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = HostelBuildingCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid building payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const id = `hb_${generateRandomHex(8)}`;

    await db.insert(hostelBuildings).values({
      id,
      schoolId,
      name: parsed.data.name,
      gender: parsed.data.genderAllowed === 'female' ? 'girls' : 'boys',
      wardenName: 'Col. Rajesh Bakshi',
      wardenPhone: '+91 94120 12345',
      totalCapacity: parsed.data.totalRooms * 4,
    });

    return c.json({ id, message: 'Hostel building created successfully' }, 201);
  }
);

/**
 * POST /api/facilities/hostel/rooms
 */
facilitiesRouter.post(
  '/hostel/rooms',
  requirePermission('facilities', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = HostelRoomCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid room payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const id = `hr_${generateRandomHex(8)}`;

    await db.insert(hostelRooms).values({
      id,
      schoolId,
      buildingId: parsed.data.buildingId,
      roomNumber: parsed.data.roomNumber,
      capacity: parsed.data.capacity,
      annualFeePaise: parsed.data.feePerTermPaise,
    });

    return c.json({ id, message: 'Hostel room created successfully' }, 201);
  }
);

/**
 * GET /api/facilities/hostel/allocations
 */
facilitiesRouter.get('/hostel/allocations', requirePermission('facilities', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const allocs = await db
    .select({
      id: hostelAllocations.id,
      studentId: hostelAllocations.studentId,
      roomId: hostelAllocations.roomId,
      bedNumber: hostelAllocations.bedNumber,
      status: hostelAllocations.status,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
      roomNumber: hostelRooms.roomNumber,
      buildingId: hostelRooms.buildingId,
    })
    .from(hostelAllocations)
    .innerJoin(students, eq(hostelAllocations.studentId, students.id))
    .innerJoin(hostelRooms, eq(hostelAllocations.roomId, hostelRooms.id))
    .where(eq(hostelAllocations.schoolId, schoolId));

  const buildings = await db
    .select()
    .from(hostelBuildings)
    .where(eq(hostelBuildings.schoolId, schoolId));
  const bMap = new Map(buildings.map((b) => [b.id, b.name]));

  const result = allocs.map((a) => ({
    ...a,
    buildingName: bMap.get(a.buildingId) ?? 'Hostel',
  }));

  return c.json(result);
});

/**
 * POST /api/facilities/hostel/allocations
 */
facilitiesRouter.post(
  '/hostel/allocations',
  requirePermission('facilities', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = HostelAllocationCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid allocation payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const id = `ha_${generateRandomHex(8)}`;

    await db.insert(hostelAllocations).values({
      id,
      schoolId,
      studentId: parsed.data.studentId,
      roomId: parsed.data.roomId,
      bedNumber: parsed.data.bedNumber ?? 'B-1',
      academicYearId: parsed.data.academicYearId,
      status: 'active',
    });

    return c.json({ id, message: 'Hostel bed allocated successfully' }, 201);
  }
);

/**
 * GET /api/facilities/hostel/visitors
 */
facilitiesRouter.get('/hostel/visitors', requirePermission('facilities', 'read'), async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const logs = await db
    .select({
      id: hostelVisitors.id,
      studentId: hostelVisitors.studentId,
      visitorName: hostelVisitors.visitorName,
      relation: hostelVisitors.relation,
      phone: hostelVisitors.phone,
      visitDate: hostelVisitors.visitDate,
      checkInTime: hostelVisitors.checkInTime,
      checkOutTime: hostelVisitors.checkOutTime,
      purpose: hostelVisitors.purpose,
      studentName: sql<string>`${students.firstName} || ' ' || ${students.lastName}`,
      admissionNo: students.admissionNo,
    })
    .from(hostelVisitors)
    .innerJoin(students, eq(hostelVisitors.studentId, students.id))
    .where(eq(hostelVisitors.schoolId, schoolId))
    .orderBy(desc(hostelVisitors.checkInTime));

  return c.json(logs);
});

/**
 * POST /api/facilities/hostel/visitors
 */
facilitiesRouter.post(
  '/hostel/visitors',
  requirePermission('facilities', 'create'),
  async (c) => {
    const schoolId = c.get('schoolId');
    const body = await c.req.json();
    const parsed = HostelVisitorLogCreateSchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: 'Invalid visitor payload', details: parsed.error.issues }, 400);
    }

    const db = drizzle(c.env.DB);
    const id = `hv_${generateRandomHex(8)}`;

    await db.insert(hostelVisitors).values({
      id,
      schoolId,
      studentId: parsed.data.studentId,
      visitorName: parsed.data.visitorName,
      relation: parsed.data.visitorRelation,
      phone: parsed.data.visitorPhone ?? '',
      visitDate: new Date().toISOString().substring(0, 10),
      checkInTime: parsed.data.checkInTime,
      checkOutTime: parsed.data.checkOutTime,
      purpose: parsed.data.purpose,
    });

    return c.json({ id, message: 'Visitor logged successfully' }, 201);
  }
);
