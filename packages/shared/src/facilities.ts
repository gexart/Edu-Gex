import { z } from 'zod';

export const TransportRouteCreateSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(30),
  vehicleId: z.string().optional().nullable(),
  driverStaffId: z.string().optional().nullable(),
  monthlyFeePaise: z.number().int().min(0).default(0),
});
export type TransportRouteCreate = z.infer<typeof TransportRouteCreateSchema>;

export const TransportStopCreateSchema = z.object({
  routeId: z.string().min(1),
  stopName: z.string().min(2).max(100),
  pickupTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  dropTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  stopOrder: z.number().int().min(1).default(1),
  feePaise: z.number().int().min(0).default(0),
});
export type TransportStopCreate = z.infer<typeof TransportStopCreateSchema>;

export const TransportVehicleCreateSchema = z.object({
  registrationNumber: z.string().min(3).max(30),
  capacity: z.number().int().min(1).max(100),
  vehicleType: z.string().default('bus'),
  insuranceExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  fitnessExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  pollutionExpiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type TransportVehicleCreate = z.infer<typeof TransportVehicleCreateSchema>;

export const StudentTransportAllocationSchema = z.object({
  studentId: z.string().min(1),
  routeId: z.string().min(1),
  stopId: z.string().optional().nullable(),
  academicYearId: z.string().min(1),
  pickupDropType: z.enum(['both', 'pickup_only', 'drop_only']).default('both'),
});
export type StudentTransportAllocation = z.infer<typeof StudentTransportAllocationSchema>;

export const HostelBuildingCreateSchema = z.object({
  name: z.string().min(2).max(100),
  code: z.string().min(2).max(30),
  genderAllowed: z.enum(['male', 'female', 'coed']).default('coed'),
  wardenStaffId: z.string().optional().nullable(),
  totalRooms: z.number().int().min(1).default(10),
});
export type HostelBuildingCreate = z.infer<typeof HostelBuildingCreateSchema>;

export const HostelRoomCreateSchema = z.object({
  buildingId: z.string().min(1),
  roomNumber: z.string().min(1).max(20),
  floor: z.number().int().default(1),
  capacity: z.number().int().min(1).max(10).default(2),
  feePerTermPaise: z.number().int().min(0).default(0),
});
export type HostelRoomCreate = z.infer<typeof HostelRoomCreateSchema>;

export const HostelAllocationCreateSchema = z.object({
  studentId: z.string().min(1),
  roomId: z.string().min(1),
  bedNumber: z.string().max(10).optional(),
  academicYearId: z.string().min(1),
  allocatedFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type HostelAllocationCreate = z.infer<typeof HostelAllocationCreateSchema>;

export const HostelVisitorLogCreateSchema = z.object({
  studentId: z.string().min(1),
  visitorName: z.string().min(2).max(100),
  visitorRelation: z.string().max(50).default('Parent'),
  visitorPhone: z.string().max(20).optional(),
  checkInTime: z.string(),
  checkOutTime: z.string().optional(),
  purpose: z.string().max(255).optional(),
});
export type HostelVisitorLogCreate = z.infer<typeof HostelVisitorLogCreateSchema>;

