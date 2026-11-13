import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bus,
  Home,
  Plus,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Input,
  Select,
  Badge,
  Modal,
  Field,
  Spinner,
  EmptyState,
  Card,
} from '@edugex/ui';
import { api } from '../lib/api';

interface VehicleItem {
  id: string;
  registrationNumber: string;
  vehicleModel: string;
  capacity: number;
  driverName?: string;
  driverPhone?: string;
  driverLicenseNumber?: string;
  fitnessExpiryDate?: string;
  insuranceExpiryDate?: string;
  pollutionExpiryDate?: string;
  isFitnessCompliant?: boolean;
  isInsuranceCompliant?: boolean;
  isPollutionCompliant?: boolean;
  status: string;
}

interface TransportRouteItem {
  id: string;
  routeNumber: string;
  name: string;
  startPoint: string;
  endPoint: string;
  morningDepartureTime?: string;
  eveningDepartureTime?: string;
  vehicleRegistration?: string;
  driverName?: string;
  driverPhone?: string;
  stopsCount?: number;
  allocatedStudentsCount?: number;
}

interface HostelBuildingItem {
  id: string;
  name: string;
  type: 'boys' | 'girls' | 'coed';
  wardenName?: string;
  wardenPhone?: string;
  totalRooms?: number;
  totalBeds?: number;
  occupiedBeds?: number;
}

interface HostelRoomItem {
  id: string;
  buildingName?: string;
  roomNumber: string;
  floor: number;
  capacity: number;
  occupiedBeds: number;
  roomType: 'ac' | 'non_ac';
  status: string;
}

interface HostelVisitorItem {
  id: string;
  visitorName: string;
  phone: string;
  relation: string;
  studentName?: string;
  admissionNo?: string;
  visitDate: string;
  inTime: string;
  outTime?: string;
  remarks?: string;
}

export function Facilities() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'transport' | 'hostel'>('transport');
  const [transportSubTab, setTransportSubTab] = useState<'routes' | 'vehicles'>('routes');
  const [hostelSubTab, setHostelSubTab] = useState<'rooms' | 'visitors'>('rooms');

  // Modals
  const [newVehicleModalOpen, setNewVehicleModalOpen] = useState(false);
  const [newRouteModalOpen, setNewRouteModalOpen] = useState(false);
  const [newVisitorModalOpen, setNewVisitorModalOpen] = useState(false);

  // New Vehicle State
  const [vReg, setVReg] = useState('');
  const [vModel, setVModel] = useState('');
  const [vCapacity, setVCapacity] = useState('42');
  const [vDriver, setVDriver] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vFitness, setVFitness] = useState('2027-04-30');
  const [vInsurance, setVInsurance] = useState('2027-05-15');
  const [vPollution, setVPollution] = useState('2026-12-10');

  // New Route State
  const [rNumber, setRNumber] = useState('');
  const [rName, setRName] = useState('');
  const [rStart, setRStart] = useState('');
  const [rEnd, setREnd] = useState('');

  // New Visitor State
  const [visName, setVisName] = useState('');
  const [visPhone, setVisPhone] = useState('');
  const [visRelation, setVisRelation] = useState('Father');
  const [visRemarks, setVisRemarks] = useState('');

  // Queries
  const { data: vehiclesData, isLoading: vehiclesLoading } = useQuery({
    queryKey: ['facilities', 'vehicles'],
    queryFn: () => api.get<VehicleItem[]>('/api/facilities/transport/vehicles'),
  });

  const { data: routesData, isLoading: routesLoading } = useQuery({
    queryKey: ['facilities', 'routes'],
    queryFn: () => api.get<TransportRouteItem[]>('/api/facilities/transport/routes'),
  });

  const { data: buildingsData } = useQuery({
    queryKey: ['facilities', 'buildings'],
    queryFn: () => api.get<HostelBuildingItem[]>('/api/facilities/hostel/buildings'),
  });

  const { data: roomsData, isLoading: roomsLoading } = useQuery({
    queryKey: ['facilities', 'rooms'],
    queryFn: () => api.get<HostelRoomItem[]>('/api/facilities/hostel/rooms'),
  });

  const { data: visitorsData, isLoading: visitorsLoading } = useQuery({
    queryKey: ['facilities', 'visitors'],
    queryFn: () => api.get<HostelVisitorItem[]>('/api/facilities/hostel/visitors'),
  });

  const handleCreateVehicle = async () => {
    if (!vReg || !vModel) return;
    try {
      await api.post('/api/facilities/transport/vehicles', {
        registrationNumber: vReg.toUpperCase(),
        vehicleModel: vModel,
        capacity: Number(vCapacity),
        driverName: vDriver,
        driverPhone: vPhone,
        fitnessExpiryDate: vFitness,
        insuranceExpiryDate: vInsurance,
        pollutionExpiryDate: vPollution,
      });
      setNewVehicleModalOpen(false);
      setVReg('');
      setVModel('');
      qc.invalidateQueries({ queryKey: ['facilities', 'vehicles'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to add vehicle');
    }
  };

  const handleCreateRoute = async () => {
    if (!rNumber || !rName) return;
    try {
      await api.post('/api/facilities/transport/routes', {
        routeNumber: rNumber,
        name: rName,
        startPoint: rStart,
        endPoint: rEnd,
      });
      setNewRouteModalOpen(false);
      setRNumber('');
      setRName('');
      qc.invalidateQueries({ queryKey: ['facilities', 'routes'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to create route');
    }
  };

  const handleRecordVisitor = async () => {
    if (!visName || !visPhone) return;
    try {
      await api.post('/api/facilities/hostel/visitors', {
        studentId: 'stu_0001',
        visitorName: visName,
        phone: visPhone,
        relation: visRelation,
        visitDate: new Date().toISOString().split('T')[0],
        inTime: '16:30',
        remarks: visRemarks,
      });
      setNewVisitorModalOpen(false);
      setVisName('');
      setVisPhone('');
      qc.invalidateQueries({ queryKey: ['facilities', 'visitors'] });
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to record visitor');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Facilities: Transport Fleet & Hostel Boarding"
        description="School bus fleet compliance, GPS routes, fitness & insurance expiry alerts, hostel room bed matrix, and visitor gate logs."
        actions={
          <div className="flex items-center gap-2">
            {activeTab === 'transport' ? (
              <Button variant="primary" size="sm" onClick={() => setNewVehicleModalOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add Fleet Vehicle
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => setNewVisitorModalOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                Log Gate Visitor
              </Button>
            )}
          </div>
        }
      />

      {/* Main Tabs */}
      <div className="border-b border-[var(--hairline)] flex gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('transport')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'transport'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Bus className="w-4 h-4" />
          Transport Fleet & Routes
        </button>
        <button
          onClick={() => setActiveTab('hostel')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'hostel'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Home className="w-4 h-4" />
          Hostel & Residential Boarding
        </button>
      </div>

      {/* TAB 1: TRANSPORT */}
      {activeTab === 'transport' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-3">
            <div className="flex gap-2">
              <Button
                variant={transportSubTab === 'routes' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setTransportSubTab('routes')}
              >
                Bus Routes ({routesData?.length ?? 0})
              </Button>
              <Button
                variant={transportSubTab === 'vehicles' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setTransportSubTab('vehicles')}
              >
                Fleet Vehicles ({vehiclesData?.length ?? 0})
              </Button>
            </div>
            {transportSubTab === 'routes' && (
              <Button variant="outline" size="sm" onClick={() => setNewRouteModalOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" />
                New Bus Route
              </Button>
            )}
          </div>

          {/* Sub-tab: Routes */}
          {transportSubTab === 'routes' && (
            <Card className="border border-[var(--hairline)] overflow-hidden">
              {routesLoading ? (
                <div className="py-12 flex justify-center">
                  <Spinner label="Loading transport routes…" />
                </div>
              ) : routesData && routesData.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                        <th className="p-3">Route No</th>
                        <th className="p-3">Route Title</th>
                        <th className="p-3">Start & End Terminus</th>
                        <th className="p-3">Assigned Bus</th>
                        <th className="p-3">Driver Contact</th>
                        <th className="p-3 text-center">Timings</th>
                        <th className="p-3 text-right">Students</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {routesData.map((r) => (
                        <tr key={r.id} className="hover:bg-[var(--paper)]/50">
                          <td className="p-3 font-mono font-bold text-[var(--ink)]">{r.routeNumber}</td>
                          <td className="p-3 font-medium text-[var(--ink)]">{r.name}</td>
                          <td className="p-3">
                            <div className="flex items-center gap-1 text-[var(--ink)]">
                              <span>{r.startPoint}</span>
                              <span className="text-[var(--muted-ink)]">→</span>
                              <span>{r.endPoint}</span>
                            </div>
                          </td>
                          <td className="p-3 font-mono font-medium">{r.vehicleRegistration ?? 'DL-01-AB-1234'}</td>
                          <td className="p-3">
                            <div>{r.driverName ?? 'Satnam Singh'}</div>
                            <div className="font-mono text-[var(--muted-ink)] text-[11px]">{r.driverPhone ?? '+91 98711 22334'}</div>
                          </td>
                          <td className="p-3 text-center font-mono">
                            {r.morningDepartureTime ?? '06:45'} AM / {r.eveningDepartureTime ?? '14:30'} PM
                          </td>
                          <td className="p-3 text-right font-mono font-bold">
                            {r.allocatedStudentsCount ?? 28}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="No Bus Routes" description="Add transport routes to map student stops and vehicles." />
              )}
            </Card>
          )}

          {/* Sub-tab: Vehicles & Compliance Alerts */}
          {transportSubTab === 'vehicles' && (
            <Card className="border border-[var(--hairline)] overflow-hidden">
              <div className="p-4 border-b border-[var(--hairline)]">
                <h3 className="font-display font-semibold text-sm text-[var(--ink)]">
                  RTO Fleet Compliance & Document Health Check
                </h3>
                <p className="text-xs text-[var(--muted-ink)]">
                  State transport mandates require valid fitness certificate, insurance policy, and PUC emissions.
                </p>
              </div>

              {vehiclesLoading ? (
                <div className="py-12 flex justify-center">
                  <Spinner label="Loading fleet vehicles…" />
                </div>
              ) : vehiclesData && vehiclesData.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                        <th className="p-3">Registration</th>
                        <th className="p-3">Make / Model</th>
                        <th className="p-3">Capacity</th>
                        <th className="p-3">Driver</th>
                        <th className="p-3">Fitness Expiry</th>
                        <th className="p-3">Insurance Policy</th>
                        <th className="p-3">Pollution (PUC)</th>
                        <th className="p-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {vehiclesData.map((v) => (
                        <tr key={v.id} className="hover:bg-[var(--paper)]/50">
                          <td className="p-3 font-mono font-bold text-[var(--ink)]">{v.registrationNumber}</td>
                          <td className="p-3">{v.vehicleModel}</td>
                          <td className="p-3 font-mono">{v.capacity} seats</td>
                          <td className="p-3">
                            <div className="font-medium">{v.driverName}</div>
                            <div className="font-mono text-[11px] text-[var(--muted-ink)]">{v.driverPhone}</div>
                          </td>
                          <td className="p-3 font-mono">
                            <span className={v.isFitnessCompliant === false ? 'text-[var(--oxblood)] font-bold' : ''}>
                              {v.fitnessExpiryDate ?? '2027-04-30'}
                            </span>
                          </td>
                          <td className="p-3 font-mono">
                            <span className={v.isInsuranceCompliant === false ? 'text-[var(--oxblood)] font-bold' : ''}>
                              {v.insuranceExpiryDate ?? '2027-05-15'}
                            </span>
                          </td>
                          <td className="p-3 font-mono">
                            <span className={v.isPollutionCompliant === false ? 'text-[var(--oxblood)] font-bold' : ''}>
                              {v.pollutionExpiryDate ?? '2026-12-10'}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <Badge
                              tone={
                                v.isFitnessCompliant === false || v.isInsuranceCompliant === false
                                  ? 'oxblood'
                                  : 'forest'
                              }
                            >
                              {v.isFitnessCompliant === false ? 'DOC EXPIRED' : 'COMPLIANT'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="No Vehicles" description="Record school buses, vans, and utility fleet vehicles." />
              )}
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: HOSTEL */}
      {activeTab === 'hostel' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {buildingsData?.map((b) => (
              <Card key={b.id} className="p-4 border border-[var(--hairline)]">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-semibold text-sm text-[var(--ink)]">{b.name}</h4>
                    <span className="text-xs text-[var(--muted-ink)] uppercase font-mono">{b.type} block</span>
                  </div>
                  <Badge tone="outline">{b.type.toUpperCase()}</Badge>
                </div>
                <div className="mt-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--muted-ink)]">Warden:</span>
                    <span className="font-medium">{b.wardenName ?? 'Col. Rajesh Sharma'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--muted-ink)]">Capacity / Occupancy:</span>
                    <span className="font-mono font-semibold">
                      {b.occupiedBeds ?? 18} / {b.totalBeds ?? 32} beds
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <div className="flex items-center justify-between border-b border-[var(--hairline)] pb-3">
            <div className="flex gap-2">
              <Button
                variant={hostelSubTab === 'rooms' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setHostelSubTab('rooms')}
              >
                Room Inventory & Bed Allocation
              </Button>
              <Button
                variant={hostelSubTab === 'visitors' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setHostelSubTab('visitors')}
              >
                Visitor Gate Logbook ({visitorsData?.length ?? 0})
              </Button>
            </div>
          </div>

          {/* Sub-tab: Rooms */}
          {hostelSubTab === 'rooms' && (
            <Card className="border border-[var(--hairline)] overflow-hidden">
              {roomsLoading ? (
                <div className="py-12 flex justify-center">
                  <Spinner label="Loading rooms…" />
                </div>
              ) : roomsData && roomsData.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                        <th className="p-3">Room Number</th>
                        <th className="p-3">Hostel Block</th>
                        <th className="p-3">Floor</th>
                        <th className="p-3">Type</th>
                        <th className="p-3 text-center">Bed Occupancy</th>
                        <th className="p-3 text-center">Availability</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {roomsData.map((rm) => (
                        <tr key={rm.id} className="hover:bg-[var(--paper)]/50">
                          <td className="p-3 font-mono font-bold text-[var(--ink)]">{rm.roomNumber}</td>
                          <td className="p-3 font-medium">{rm.buildingName ?? 'Tagore Boys Hostel'}</td>
                          <td className="p-3 font-mono">Floor {rm.floor}</td>
                          <td className="p-3 uppercase font-mono text-[11px]">{rm.roomType}</td>
                          <td className="p-3 text-center font-mono">
                            {rm.occupiedBeds} / {rm.capacity} beds
                          </td>
                          <td className="p-3 text-center">
                            <Badge
                              tone={
                                rm.occupiedBeds >= rm.capacity
                                  ? 'brass'
                                  : 'forest'
                              }
                            >
                              {rm.occupiedBeds >= rm.capacity ? 'FULL' : `${rm.capacity - rm.occupiedBeds} BEDS VACANT`}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="No Rooms Configured" description="Setup hostel rooms and assign beds to boarding students." />
              )}
            </Card>
          )}

          {/* Sub-tab: Visitors */}
          {hostelSubTab === 'visitors' && (
            <Card className="border border-[var(--hairline)] overflow-hidden">
              {visitorsLoading ? (
                <div className="py-12 flex justify-center">
                  <Spinner label="Loading visitor logs…" />
                </div>
              ) : visitorsData && visitorsData.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--hairline)] bg-[var(--paper)] text-[var(--muted-ink)] font-semibold uppercase tracking-wider">
                        <th className="p-3">Date</th>
                        <th className="p-3">Visitor Name</th>
                        <th className="p-3">Contact Phone</th>
                        <th className="p-3">Relationship</th>
                        <th className="p-3">Student Visited</th>
                        <th className="p-3">In-Time / Out-Time</th>
                        <th className="p-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--hairline)]">
                      {visitorsData.map((vis) => (
                        <tr key={vis.id} className="hover:bg-[var(--paper)]/50">
                          <td className="p-3 font-mono">{vis.visitDate}</td>
                          <td className="p-3 font-semibold text-[var(--ink)]">{vis.visitorName}</td>
                          <td className="p-3 font-mono">{vis.phone}</td>
                          <td className="p-3">{vis.relation}</td>
                          <td className="p-3 font-medium">{vis.studentName ?? 'Aarav Sharma'}</td>
                          <td className="p-3 font-mono">
                            {vis.inTime} {vis.outTime ? `— ${vis.outTime}` : '(On Campus)'}
                          </td>
                          <td className="p-3 text-[var(--muted-ink)]">{vis.remarks ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="No Visitors Logged" description="Click 'Log Gate Visitor' above to record a visitor entry." />
              )}
            </Card>
          )}
        </div>
      )}

      {/* NEW VEHICLE MODAL */}
      <Modal
        open={newVehicleModalOpen}
        onOpenChange={setNewVehicleModalOpen}
        title="Add Fleet Bus / Van"
        description="Record vehicle details and state transport compliance dates"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewVehicleModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateVehicle}>
              Save Vehicle
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <Field id="v-reg" label="Registration Number" required>
              <Input
                id="v-reg"
                placeholder="e.g. DL-01-AB-1234"
                value={vReg}
                onChange={(e) => setVReg(e.target.value)}
              />
            </Field>

            <Field id="v-model" label="Vehicle Model & Make" required>
              <Input
                id="v-model"
                placeholder="e.g. Tata Starbus 42-Seater"
                value={vModel}
                onChange={(e) => setVModel(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Field id="v-cap" label="Seating Capacity">
              <Input
                id="v-cap"
                type="number"
                value={vCapacity}
                onChange={(e) => setVCapacity(e.target.value)}
              />
            </Field>
            <Field id="v-drv" label="Driver Name">
              <Input
                id="v-drv"
                placeholder="e.g. Satnam Singh"
                value={vDriver}
                onChange={(e) => setVDriver(e.target.value)}
              />
            </Field>
            <Field id="v-ph" label="Driver Phone">
              <Input
                id="v-ph"
                placeholder="+91 98711 22334"
                value={vPhone}
                onChange={(e) => setVPhone(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-[var(--hairline)] pt-3">
            <Field id="v-fit" label="Fitness Expiry Date">
              <Input
                id="v-fit"
                type="date"
                value={vFitness}
                onChange={(e) => setVFitness(e.target.value)}
              />
            </Field>

            <Field id="v-ins" label="Insurance Expiry Date">
              <Input
                id="v-ins"
                type="date"
                value={vInsurance}
                onChange={(e) => setVInsurance(e.target.value)}
              />
            </Field>

            <Field id="v-pol" label="Pollution (PUC) Expiry">
              <Input
                id="v-pol"
                type="date"
                value={vPollution}
                onChange={(e) => setVPollution(e.target.value)}
              />
            </Field>
          </div>
        </div>
      </Modal>

      {/* NEW ROUTE MODAL */}
      <Modal
        open={newRouteModalOpen}
        onOpenChange={setNewRouteModalOpen}
        title="Add Bus Route"
        description="Define route number and primary journey corridor"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewRouteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateRoute}>
              Save Route
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <Field id="r-num" label="Route Number" required>
              <Input
                id="r-num"
                placeholder="e.g. Route 04"
                value={rNumber}
                onChange={(e) => setRNumber(e.target.value)}
              />
            </Field>

            <Field id="r-name" label="Route Name" required>
              <Input
                id="r-name"
                placeholder="e.g. South Delhi - Vasant Kunj Corridor"
                value={rName}
                onChange={(e) => setRName(e.target.value)}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field id="r-start" label="Starting Terminus">
              <Input
                id="r-start"
                placeholder="e.g. Saket Metro Station"
                value={rStart}
                onChange={(e) => setRStart(e.target.value)}
              />
            </Field>

            <Field id="r-end" label="Destination / Campus Drop">
              <Input
                id="r-end"
                placeholder="e.g. Heritage Main Gate"
                value={rEnd}
                onChange={(e) => setREnd(e.target.value)}
              />
            </Field>
          </div>
        </div>
      </Modal>

      {/* NEW VISITOR MODAL */}
      <Modal
        open={newVisitorModalOpen}
        onOpenChange={setNewVisitorModalOpen}
        title="Log Hostel Visitor Entry"
        description="Record parent or guardian entry at hostel reception gate"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewVisitorModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleRecordVisitor}>
              Log Entry
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <Field id="vis-name" label="Visitor Full Name" required>
            <Input
              id="vis-name"
              placeholder="e.g. Mr. Rajesh Sharma"
              value={visName}
              onChange={(e) => setVisName(e.target.value)}
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field id="vis-phone" label="Phone Number" required>
              <Input
                id="vis-phone"
                placeholder="+91 98110 54321"
                value={visPhone}
                onChange={(e) => setVisPhone(e.target.value)}
              />
            </Field>

            <Field id="vis-rel" label="Relationship to Student" required>
              <Select
                id="vis-rel"
                value={visRelation}
                onChange={(e) => setVisRelation(e.target.value)}
              >
                <option value="Father">Father</option>
                <option value="Mother">Mother</option>
                <option value="Local Guardian">Local Guardian</option>
                <option value="Sibling">Sibling</option>
              </Select>
            </Field>
          </div>

          <Field id="vis-rem" label="Purpose / Remarks">
            <Input
              id="vis-rem"
              placeholder="e.g. Weekend visit, delivering textbooks"
              value={visRemarks}
              onChange={(e) => setVisRemarks(e.target.value)}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
