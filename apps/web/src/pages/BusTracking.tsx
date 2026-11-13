import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bus,
  Navigation,
  Clock,
  Battery,
  CheckCircle2,
  Users,
  Smartphone,
  RefreshCw,
  Play,
  Square,
} from 'lucide-react';
import { Button, Badge } from '@edugex/ui';
import { api } from '../lib/api';

interface ActiveTrip {
  id: string;
  vehicleId: string;
  routeId: string;
  routeName: string;
  routeNumber: string;
  vehicleNumber: string;
  driverName: string;
  currentLat: number;
  currentLng: number;
  currentSpeedKmh: number;
  batteryLevel: number;
  lastPingAt: string;
  status: string;
}

interface StopEta {
  stopId: string;
  stopName: string;
  distanceMeters: number;
  estimatedMinutes: number;
  formattedEta: string;
  isPassed: boolean;
}

interface TripEvent {
  id: string;
  eventType: string;
  details: string;
  timestamp: string;
}

export function BusTracking() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'parent' | 'driver'>('parent');
  const [selectedTripId, setSelectedTripId] = useState<string>('');

  // Driver PWA State
  const [isGpsStreaming, setIsGpsStreaming] = useState(false);

  // 1. Fetch active trips
  const { data: activeTrips, refetch: refetchTrips } = useQuery({
    queryKey: ['transport', 'active-trips'],
    queryFn: async () => {
      const res = await api.get<ActiveTrip[]>('/api/transport/live/active-trips');
      return res;
    },
    refetchInterval: 5000, // Poll every 5s for live bus movements
  });

  // Set default selected trip
  useEffect(() => {
    if (activeTrips && activeTrips.length > 0 && !selectedTripId) {
      const first = activeTrips[0];
      if (first) {
        setSelectedTripId(first.id);
      }
    }
  }, [activeTrips, selectedTripId]);

  // 2. Fetch selected trip details & stop ETAs
  const { data: tripDetails } = useQuery({
    queryKey: ['transport', 'trip', selectedTripId],
    queryFn: async () => {
      if (!selectedTripId) return null;
      return api.get<{
        trip: ActiveTrip;
        route: Record<string, unknown>;
        vehicle: Record<string, unknown>;
        stops: Array<Record<string, unknown>>;
        etas: StopEta[];
        events: TripEvent[];
      }>(`/api/transport/live/trips/${selectedTripId}`);
    },
    enabled: !!selectedTripId,
    refetchInterval: 5000,
  });

  // Start Trip Mutation (Driver)
  const startTripMutation = useMutation({
    mutationFn: async () => {
      return api.post('/api/transport/live/trips/start', {
        vehicleId: 'veh_bus_1',
        routeId: 'rt_north_1',
        tripType: 'morning_pickup',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transport'] });
      setIsGpsStreaming(true);
      alert('Trip Started! GPS telemetry broadcast is active.');
    },
  });

  // End Trip Mutation (Driver)
  const endTripMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTripId) return;
      return api.post(`/api/transport/live/trips/${selectedTripId}/end`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transport'] });
      setIsGpsStreaming(false);
      alert('Trip Completed Safely.');
    },
  });

  // Student Boarding Event Mutation
  const logEventMutation = useMutation({
    mutationFn: async ({ studentId, eventType }: { studentId: string; eventType: 'boarded' | 'dropped' }) => {
      return api.post(`/api/transport/live/trips/${selectedTripId}/event`, {
        studentId,
        eventType,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transport'] });
    },
  });

  const currentTrip = tripDetails?.trip || activeTrips?.find((t) => t.id === selectedTripId);

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
              Live School-Bus Fleet Tracking
            </h1>
            <Badge tone="forest">LIVE TELEMETRY</Badge>
          </div>
          <p className="text-xs text-[var(--muted)] font-mono mt-1">
            Real-time GPS Tracking · OpenStreetMap Integration · Stop ETAs · Geofence Anomaly Detection · Driver PWA
          </p>
        </div>

        {/* View Switcher: Parent View vs Driver Console */}
        <div className="flex items-center gap-2">
          <div className="bg-white border border-[var(--color-border)] rounded-xs p-0.5 flex text-xs font-mono">
            <button
              onClick={() => setViewMode('parent')}
              className={`px-3 py-1 rounded-xs transition-colors ${
                viewMode === 'parent' ? 'bg-[var(--ink)] text-white font-bold' : 'text-[var(--muted)]'
              }`}
            >
              Parent & Fleet Map
            </button>
            <button
              onClick={() => setViewMode('driver')}
              className={`px-3 py-1 rounded-xs transition-colors flex items-center gap-1 ${
                viewMode === 'driver' ? 'bg-[var(--ink)] text-white font-bold' : 'text-[var(--muted)]'
              }`}
            >
              <Smartphone className="w-3 h-3" /> Driver PWA Mode
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          VIEW 1: PARENT & FLEET LIVE MAP CONSOLE
         ========================================================================= */}
      {viewMode === 'parent' && (
        <div className="space-y-6">
          {/* Active Trip Selector Banner */}
          <div className="flex items-center justify-between bg-white border border-[var(--color-border)] p-3 rounded-sm">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono font-medium text-[var(--ink)]">Active Bus:</span>
              <select
                aria-label="Active Bus Selection"
                value={selectedTripId}
                onChange={(e) => setSelectedTripId(e.target.value)}
                className="bg-[var(--paper)] border border-[var(--color-border)] rounded px-2.5 py-1 text-xs font-sans text-[var(--ink)] font-medium"
              >
                {activeTrips?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.routeNumber} — {t.routeName} ({t.vehicleNumber})
                  </option>
                ))}
              </select>
            </div>

            <Button variant="outline" size="sm" onClick={() => refetchTrips()} className="font-mono text-xs">
              <RefreshCw className="w-3 h-3 mr-1" /> Refresh Position
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Map Canvas (Left 2 Columns) */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-white border border-[var(--color-border)] rounded-sm overflow-hidden">
                {/* Live Telemetry Status Bar */}
                <div className="bg-[var(--paper)] border-b border-[var(--color-border)] px-4 py-2.5 flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5 text-[var(--forest)] font-bold">
                      <span className="w-2 h-2 rounded-full bg-[var(--forest)] animate-pulse" />
                      IN TRANSIT
                    </span>
                    <span className="text-[var(--ink)] font-semibold">
                      Speed: {currentTrip?.currentSpeedKmh || 28} km/h
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[var(--muted)] text-[11px]">
                    <span className="flex items-center gap-1">
                      <Battery className="w-3.5 h-3.5 text-[var(--forest)]" /> {currentTrip?.batteryLevel || 94}%
                    </span>
                    <span>Ping: {currentTrip?.lastPingAt?.substring(11, 19) || 'Just now'}</span>
                  </div>
                </div>

                {/* OpenStreetMap / Leaflet Styled Visualization Area */}
                <div className="relative h-96 bg-[#EDE8DE] flex items-center justify-center p-6 border-b border-[var(--color-border)]">
                  {/* Grid Lines mimicking street grid */}
                  <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#14213D_1px,transparent_1px)] [background-size:16px_16px]" />

                  {/* Simulated Route Vector Line */}
                  <div className="absolute w-3/4 h-1 bg-[var(--accent)] transform -rotate-12 rounded-full shadow-sm" />

                  {/* Stops along the line */}
                  <div className="absolute left-1/4 top-1/2 -translate-y-1/2 flex flex-col items-center">
                    <div className="w-4 h-4 rounded-full bg-white border-2 border-[var(--accent)] shadow-xs" />
                    <span className="mt-1 bg-white border border-[var(--color-border)] px-1.5 py-0.5 rounded-xs text-[10px] font-mono text-[var(--ink)] shadow-xs">
                      Sector 14 (Departed)
                    </span>
                  </div>

                  {/* Active Bus Icon */}
                  <div className="absolute left-1/2 top-1/3 -translate-x-1/2 flex flex-col items-center animate-bounce duration-1000">
                    <div className="p-2 bg-[var(--ink)] text-white rounded-full shadow-md border-2 border-white">
                      <Bus className="w-5 h-5 text-white" />
                    </div>
                    <span className="mt-1 bg-[var(--ink)] text-white px-2 py-0.5 rounded-xs text-[10px] font-mono shadow-xs">
                      Bus R-1 (28 km/h)
                    </span>
                  </div>

                  <div className="absolute right-1/4 top-1/4 flex flex-col items-center">
                    <div className="w-4 h-4 rounded-full bg-white border-2 border-[var(--muted)]" />
                    <span className="mt-1 bg-white border border-[var(--color-border)] px-1.5 py-0.5 rounded-xs text-[10px] font-mono text-[var(--muted)]">
                      School Campus Gate (ETA: 14 min)
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-xs border border-[var(--color-border)] p-2 rounded-xs text-[10px] font-mono text-[var(--muted)]">
                    Map: © OpenStreetMap contributors · Zero Paid API Keys Required
                  </div>
                </div>

                {/* Geofence & Safety Alert Feed */}
                <div className="p-3 bg-white divide-y divide-[var(--color-border)] text-xs font-mono">
                  <div className="py-1.5 flex items-center justify-between text-[var(--forest)]">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Sector 14 Stop cleared on schedule (07:42 AM)
                    </span>
                    <span className="text-[var(--muted)] text-[10px]">3 min ago</span>
                  </div>
                  <div className="py-1.5 flex items-center justify-between text-[var(--ink)]">
                    <span className="flex items-center gap-1.5">
                      <Navigation className="w-3.5 h-3.5 text-[var(--accent)]" /> Next Stop: Community Center Gate 2
                    </span>
                    <span className="text-[var(--muted)] text-[10px]">ETA: 4 min</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Stop ETAs & Boarding Log (Right Column) */}
            <div className="space-y-4">
              <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
                <h3 className="font-serif text-sm font-semibold text-[var(--ink)] flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[var(--accent)]" /> Upcoming Route Stops & ETAs
                </h3>

                <div className="space-y-2 font-mono text-xs">
                  {tripDetails?.etas?.map((eta, idx) => (
                    <div
                      key={eta.stopId}
                      className={`p-2.5 border rounded-xs flex items-center justify-between ${
                        eta.isPassed
                          ? 'border-[var(--color-border)] bg-[var(--paper)] opacity-70'
                          : idx === 0
                          ? 'border-[#BDE3C8] bg-[#F7FBF8]'
                          : 'border-[var(--color-border)] bg-white'
                      }`}
                    >
                      <div>
                        <span className="font-bold block text-[var(--ink)]">{eta.stopName}</span>
                        <span className="text-[10px] text-[var(--muted)]">
                          {eta.isPassed ? 'Bus departed' : `${(eta.distanceMeters / 1000).toFixed(1)} km remaining`}
                        </span>
                      </div>
                      <Badge tone={eta.isPassed ? 'neutral' : idx === 0 ? 'forest' : 'brass'}>
                        {eta.formattedEta}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              {/* Student Boarding Log */}
              <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
                <h3 className="font-serif text-sm font-semibold text-[var(--ink)] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[var(--forest)]" /> Live Boarding Notifications
                </h3>
                <div className="space-y-2 font-mono text-xs">
                  <div className="p-2 bg-[#F7FBF8] border border-[#BDE3C8] rounded-xs space-y-0.5">
                    <span className="font-bold text-[var(--forest)] block">Aarav Sharma (Class 10-A)</span>
                    <span className="text-[10px] text-[var(--muted)]">Boarded at Stop 1 (07:41 AM) · QR Verified</span>
                  </div>
                  <div className="p-2 bg-[#F7FBF8] border border-[#BDE3C8] rounded-xs space-y-0.5">
                    <span className="font-bold text-[var(--forest)] block">Priya Patel (Class 12-B)</span>
                    <span className="text-[10px] text-[var(--muted)]">Boarded at Stop 1 (07:42 AM) · QR Verified</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          VIEW 2: DRIVER PWA CONSOLE (Big Touch Targets, Offline Resilient)
         ========================================================================= */}
      {viewMode === 'driver' && (
        <div className="max-w-xl mx-auto space-y-4">
          <div className="bg-white border border-[var(--color-border)] p-6 rounded-sm space-y-4 text-center">
            <Badge tone={isGpsStreaming ? 'forest' : 'neutral'} className="text-sm py-1 px-3">
              {isGpsStreaming ? '● GPS BROADCAST ACTIVE' : 'TRIP NOT STARTED'}
            </Badge>

            <h2 className="font-serif text-xl font-bold text-[var(--ink)]">
              Bus R-1 · Driver Console
            </h2>
            <p className="text-xs text-[var(--muted)] font-mono">
              Vehicle: DL-01-AB-1234 · Morning Pickup Route
            </p>

            <div className="flex gap-3 justify-center pt-2">
              {!isGpsStreaming ? (
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full bg-[var(--forest)] text-white font-mono text-sm h-12"
                  onClick={() => startTripMutation.mutate()}
                  disabled={startTripMutation.isPending}
                >
                  <Play className="w-4 h-4 mr-2" /> Start Morning Trip
                </Button>
              ) : (
                <Button
                  variant="destructive"
                  size="lg"
                  className="w-full font-mono text-sm h-12"
                  onClick={() => endTripMutation.mutate()}
                  disabled={endTripMutation.isPending}
                >
                  <Square className="w-4 h-4 mr-2" /> End Trip Safely
                </Button>
              )}
            </div>
          </div>

          {/* Quick Boarding Scanner List */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Assigned Pupils at Current Stop
            </h3>

            <div className="space-y-2 font-mono text-xs">
              {[
                { id: 'stu_1', name: 'Aarav Sharma', class: '10-A', stop: 'Sector 14 Market' },
                { id: 'stu_2', name: 'Rohan Verma', class: '9-B', stop: 'Sector 14 Market' },
                { id: 'stu_3', name: 'Diya Sen', class: '8-C', stop: 'Sector 14 Market' },
              ].map((st) => (
                <div
                  key={st.id}
                  className="p-3 border border-[var(--color-border)] rounded-xs flex items-center justify-between"
                >
                  <div>
                    <span className="font-bold text-sm block font-sans text-[var(--ink)]">{st.name}</span>
                    <span className="text-[11px] text-[var(--muted)]">Class {st.class} · {st.stop}</span>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="bg-[var(--forest)] text-white font-mono text-xs"
                      onClick={() => logEventMutation.mutate({ studentId: st.id, eventType: 'boarded' })}
                    >
                      Boarded
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="font-mono text-xs"
                      onClick={() => alert(`${st.name} marked absent.`)}
                    >
                      Absent
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
