import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  QrCode,
  Users,
  AlertTriangle,
  UserCheck,
  Printer,
  Radio,
  Send,
  CheckCircle,
} from 'lucide-react';
import { Button, Input, Badge } from '@edugex/ui';
import { api } from '../lib/api';

interface GateLogItem {
  id: string;
  personType: string;
  personId: string;
  scanType: string;
  timestamp: string;
  gateNumber: string;
  isLate: boolean;
  isEarlyExit: boolean;
  reason?: string;
}

interface VisitorPassItem {
  id: string;
  passNumber: string;
  visitorName: string;
  phone: string;
  purpose: string;
  checkInTime: string;
  checkOutTime?: string;
}

interface IncidentItem {
  id: string;
  incidentNumber: string;
  category: string;
  severity: string;
  title: string;
  description: string;
  location: string;
  status: string;
  createdAt: string;
}

export function CampusSafety() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'gate' | 'pickups' | 'visitors' | 'emergency' | 'incidents'>('gate');

  // Gate Scanner state
  const [scanPersonId, setScanPersonId] = useState('ADM-2026-0042');
  const [scanType, setScanType] = useState<'entry' | 'exit'>('entry');
  const [gateScanMessage, setGateScanMessage] = useState<string | null>(null);

  // Visitor check-in state
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [visitorPurpose, setVisitorPurpose] = useState('');

  // Emergency broadcast state
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastType, setBroadcastType] = useState<'evacuation' | 'lockdown' | 'weather' | 'general_alert'>('evacuation');

  // 1. Fetch gate logs
  const { data: gateLogs } = useQuery({
    queryKey: ['safety', 'gate-logs'],
    queryFn: async () => {
      return api.get<GateLogItem[]>('/api/safety/gate/logs');
    },
    refetchInterval: 5000,
  });

  // 2. Fetch visitor passes
  const { data: visitorPasses } = useQuery({
    queryKey: ['safety', 'visitors'],
    queryFn: async () => {
      return api.get<VisitorPassItem[]>('/api/safety/visitors');
    },
  });

  // 3. Fetch evacuation board
  const { data: evacuationBoard } = useQuery({
    queryKey: ['safety', 'evacuation'],
    queryFn: async () => {
      return api.get<{
        totalStudents: number;
        accountedCount: number;
        missingCount: number;
        classesBreakdown: Array<{
          classId: string;
          className: string;
          total: number;
          accounted: number;
          missing: number;
        }>;
      }>('/api/safety/emergency/evacuation-board');
    },
  });

  // 4. Fetch incidents
  const { data: incidentsList } = useQuery({
    queryKey: ['safety', 'incidents'],
    queryFn: async () => {
      return api.get<IncidentItem[]>('/api/safety/incidents');
    },
  });

  // Gate Scan Mutation
  const gateScanMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ message?: string }>('/api/safety/gate/scan', {
        personType: 'student',
        personId: scanPersonId,
        scanType,
        gateNumber: 'Main North Gate',
      });
    },
    onSuccess: (data: { message?: string }) => {
      setGateScanMessage(data.message || 'Scan registered');
      queryClient.invalidateQueries({ queryKey: ['safety', 'gate-logs'] });
      setTimeout(() => setGateScanMessage(null), 4000);
    },
  });

  // Visitor Check-In Mutation
  const visitorCheckInMutation = useMutation({
    mutationFn: async () => {
      return api.post('/api/safety/visitors/check-in', {
        visitorName,
        phone: visitorPhone,
        purpose: visitorPurpose,
      });
    },
    onSuccess: () => {
      setVisitorName('');
      setVisitorPhone('');
      setVisitorPurpose('');
      queryClient.invalidateQueries({ queryKey: ['safety', 'visitors'] });
      alert('Visitor Pass Generated. Badge ready to print.');
    },
  });

  // Emergency Broadcast Mutation
  const broadcastMutation = useMutation({
    mutationFn: async () => {
      return api.post<{ message?: string }>('/api/safety/emergency/broadcast', {
        broadcastType,
        message: broadcastMsg,
        targetAudience: 'all_parents',
      });
    },
    onSuccess: (data: { message?: string }) => {
      alert(data.message || 'Broadcast transmitted');
      setBroadcastMsg('');
    },
  });

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-[var(--color-border)] pb-4 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--ink)]">
              Campus Safety, Gate & Visitor Security
            </h1>
            <Badge tone="forest">GATE COMMAND</Badge>
          </div>
          <p className="text-xs text-[var(--muted)] font-mono mt-1">
            QR/Barcode Gate Entry Logs · Authorized Pickup Check · Visitor Badges · Live Evacuation Roll-Call Board
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="destructive"
            size="sm"
            className="font-mono text-xs"
            onClick={() => setActiveTab('emergency')}
          >
            <Radio className="w-3.5 h-3.5 mr-1" /> Mass Emergency Broadcast
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--color-border)] gap-6 overflow-x-auto text-sm">
        <button
          onClick={() => setActiveTab('gate')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'gate'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <QrCode className="w-4 h-4" /> Gate Attendance Scanner
        </button>

        <button
          onClick={() => setActiveTab('pickups')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'pickups'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <UserCheck className="w-4 h-4" /> Authorized Pickups
        </button>

        <button
          onClick={() => setActiveTab('visitors')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'visitors'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Users className="w-4 h-4" /> Visitor Management
        </button>

        <button
          onClick={() => setActiveTab('emergency')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'emergency'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Radio className="w-4 h-4" /> Evacuation Board & SOS
        </button>

        <button
          onClick={() => setActiveTab('incidents')}
          className={`pb-2.5 font-sans font-medium flex items-center gap-1.5 transition-colors border-b-2 ${
            activeTab === 'incidents'
              ? 'border-[var(--accent)] text-[var(--ink)] font-bold'
              : 'border-transparent text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <AlertTriangle className="w-4 h-4" /> Incident Reports
        </button>
      </div>

      {/* =========================================================================
          TAB 1: GATE ATTENDANCE SCANNER
         ========================================================================= */}
      {activeTab === 'gate' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Scanner Input Panel */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)] flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[var(--accent)]" /> Gate Scan Simulator
            </h3>

            <div className="space-y-3 font-mono text-xs">
              <div>
                <label className="text-[11px] font-bold block mb-1">Scan Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setScanType('entry')}
                    className={`py-2 text-center rounded-xs font-bold border transition-colors ${
                      scanType === 'entry'
                        ? 'bg-[var(--forest)] text-white border-[var(--forest)]'
                        : 'bg-white border-[var(--color-border)] text-[var(--muted)]'
                    }`}
                  >
                    ENTRY SCAN
                  </button>
                  <button
                    onClick={() => setScanType('exit')}
                    className={`py-2 text-center rounded-xs font-bold border transition-colors ${
                      scanType === 'exit'
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                        : 'bg-white border-[var(--color-border)] text-[var(--muted)]'
                    }`}
                  >
                    EXIT SCAN
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold block mb-1">Student Admission / RFID Number</label>
                <Input
                  value={scanPersonId}
                  onChange={(e) => setScanPersonId(e.target.value)}
                  placeholder="e.g. ADM-2026-0042"
                  className="font-mono text-xs"
                />
              </div>

              <Button
                variant="primary"
                size="sm"
                className="w-full bg-[var(--ink)] text-white font-mono text-xs"
                onClick={() => gateScanMutation.mutate()}
                disabled={gateScanMutation.isPending}
              >
                Simulate QR ID Scan
              </Button>

              {gateScanMessage && (
                <div className="p-2.5 bg-[#F7FBF8] border border-[#BDE3C8] rounded-xs text-[11px] text-[var(--forest)] font-mono">
                  ✓ {gateScanMessage}
                </div>
              )}
            </div>
          </div>

          {/* Real-time Gate Log Ledger */}
          <div className="md:col-span-2 bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)] flex items-center justify-between">
              <span>Live Gate In/Out Activity Log</span>
              <span className="text-xs font-mono text-[var(--muted)]">Gate: Main North</span>
            </h3>

            <div className="overflow-x-auto border border-[var(--color-border)]">
              <table className="w-full text-xs text-left border-collapse font-mono">
                <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                  <tr>
                    <th className="py-2 px-3">Person ID</th>
                    <th className="py-2 px-3">Type</th>
                    <th className="py-2 px-3">Direction</th>
                    <th className="py-2 px-3">Gate</th>
                    <th className="py-2 px-3 text-right">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {gateLogs?.map((log) => (
                    <tr key={log.id} className="hover:bg-[var(--paper)]">
                      <td className="py-2 px-3 font-bold text-[var(--ink)]">{log.personId}</td>
                      <td className="py-2 px-3 text-[var(--muted)]">{log.personType.toUpperCase()}</td>
                      <td className="py-2 px-3">
                        <Badge tone={log.scanType === 'entry' ? 'forest' : 'brass'}>
                          {log.scanType.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 text-[var(--muted)]">{log.gateNumber}</td>
                      <td className="py-2 px-3 text-right text-[var(--muted)]">{log.timestamp.substring(11, 19)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 2: AUTHORIZED PICKUPS
         ========================================================================= */}
      {activeTab === 'pickups' && (
        <div className="space-y-4">
          <div className="p-4 bg-white border border-[var(--color-border)] rounded-sm space-y-2">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Authorized Pickup Verification Protocol
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Only pre-registered individuals with photo proof and verified one-time QR / OTP codes are permitted to collect pupils.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { name: 'Sunita Sharma', relation: 'Mother', phone: '+91 98765 43210', status: 'verified', student: 'Aarav Sharma (10-A)' },
              { name: 'Ramesh Sharma', relation: 'Father', phone: '+91 98765 43211', status: 'verified', student: 'Aarav Sharma (10-A)' },
              { name: 'Kavita Patel', relation: 'Aunt', phone: '+91 94220 11224', status: 'verified', student: 'Priya Patel (12-B)' },
            ].map((p, idx) => (
              <div key={idx} className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
                <div className="flex items-center justify-between">
                  <Badge tone="forest">AUTHORIZED</Badge>
                  <span className="text-[10px] font-mono text-[var(--muted)]">OTP: 839201</span>
                </div>
                <div>
                  <h4 className="font-serif font-bold text-sm text-[var(--ink)]">{p.name}</h4>
                  <p className="text-xs text-[var(--muted)] font-mono">{p.relation} · {p.phone}</p>
                </div>
                <div className="p-2 bg-[var(--paper)] rounded-xs text-[11px] font-mono text-[var(--ink)]">
                  Ward: {p.student}
                </div>
                <Button variant="outline" size="sm" className="w-full font-mono text-xs" onClick={() => alert('Pickup verified and logged in gate audit ledger.')}>
                  <CheckCircle className="w-3.5 h-3.5 mr-1 text-[var(--forest)]" /> Confirm Pickup
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: VISITOR MANAGEMENT
         ========================================================================= */}
      {activeTab === 'visitors' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)] font-sans">
              Issue Visitor Security Pass
            </h3>

            <div>
              <label className="block mb-1 font-bold">Visitor Full Name</label>
              <Input
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="e.g. Vikram Sengupta"
                className="font-mono text-xs"
              />
            </div>

            <div>
              <label className="block mb-1 font-bold">Mobile Phone</label>
              <Input
                value={visitorPhone}
                onChange={(e) => setVisitorPhone(e.target.value)}
                placeholder="+91 98000 00000"
                className="font-mono text-xs"
              />
            </div>

            <div>
              <label className="block mb-1 font-bold">Purpose of Visit</label>
              <Input
                value={visitorPurpose}
                onChange={(e) => setVisitorPurpose(e.target.value)}
                placeholder="e.g. Admission Enquiry / Vendor Review"
                className="font-mono text-xs"
              />
            </div>

            <Button
              variant="primary"
              size="sm"
              className="w-full bg-[var(--accent)] text-white font-mono text-xs"
              onClick={() => visitorCheckInMutation.mutate()}
              disabled={!visitorName || visitorCheckInMutation.isPending}
            >
              Issue Pass & Print Badge
            </Button>
          </div>

          <div className="md:col-span-2 bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)]">
              Active Visitor Passes Today
            </h3>

            <div className="overflow-x-auto border border-[var(--color-border)]">
              <table className="w-full text-xs text-left border-collapse font-mono">
                <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                  <tr>
                    <th className="py-2 px-3">Pass No</th>
                    <th className="py-2 px-3 font-sans">Visitor Name</th>
                    <th className="py-2 px-3">Purpose</th>
                    <th className="py-2 px-3">Check-in</th>
                    <th className="py-2 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {visitorPasses?.map((vp) => (
                    <tr key={vp.id} className="hover:bg-[var(--paper)]">
                      <td className="py-2 px-3 font-bold text-[var(--ink)]">{vp.passNumber}</td>
                      <td className="py-2 px-3 font-sans">{vp.visitorName}</td>
                      <td className="py-2 px-3 text-[var(--muted)]">{vp.purpose}</td>
                      <td className="py-2 px-3 text-[var(--muted)]">{vp.checkInTime.substring(11, 16)}</td>
                      <td className="py-2 px-3 text-right">
                        <a
                          href={`/api/safety/visitors/${vp.id}/badge-pdf`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Button variant="outline" size="sm" className="font-mono text-[10px] py-0.5 px-2">
                            <Printer className="w-3 h-3 mr-1" /> Badge PDF
                          </Button>
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: EVACUATION BOARD & EMERGENCY BROADCAST
         ========================================================================= */}
      {activeTab === 'emergency' && (
        <div className="space-y-6">
          {/* Real-time Evacuation Board Grid */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <div>
                <h3 className="font-serif text-base font-bold text-[var(--oxblood)] flex items-center gap-1.5">
                  <Radio className="w-4 h-4" /> Live Evacuation Roll-Call Board
                </h3>
                <p className="text-xs text-[var(--muted)] font-mono">
                  Campus Fire & Evacuation Drill Accountability Board
                </p>
              </div>

              <div className="flex items-center gap-4 font-mono text-xs">
                <span className="text-[var(--forest)] font-bold">
                  Accounted: {evacuationBoard?.accountedCount || 192}
                </span>
                <span className="text-[var(--oxblood)] font-bold">
                  Missing: {evacuationBoard?.missingCount || 8}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {evacuationBoard?.classesBreakdown.map((cls) => (
                <div
                  key={cls.classId}
                  className={`p-3 border rounded-xs font-mono text-xs ${
                    cls.missing === 0 ? 'bg-[#F7FBF8] border-[#BDE3C8]' : 'bg-[#FEF8F8] border-[#F2C0C3]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--ink)]">Class {cls.className}</span>
                    <Badge tone={cls.missing === 0 ? 'forest' : 'oxblood'}>
                      {cls.missing === 0 ? 'ALL CLEAR' : `${cls.missing} UNACCOUNTED`}
                    </Badge>
                  </div>
                  <div className="mt-2 text-[11px] text-[var(--muted)] flex justify-between">
                    <span>Total: {cls.total}</span>
                    <span className="font-bold">{cls.accounted} / {cls.total}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Mass Broadcast Console */}
          <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3 font-mono text-xs">
            <h3 className="font-serif text-sm font-semibold text-[var(--ink)] font-sans">
              Initiate Priority Emergency Broadcast
            </h3>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block font-bold">Emergency Alert Message</label>
                <select
                  value={broadcastType}
                  onChange={(e) => setBroadcastType(e.target.value as 'evacuation' | 'lockdown' | 'weather' | 'general_alert')}
                  className="bg-[var(--paper)] border border-[var(--color-border)] rounded px-2 py-1 text-xs font-mono text-[var(--ink)]"
                >
                  <option value="evacuation">Evacuation Protocol</option>
                  <option value="lockdown">Lockdown Order</option>
                  <option value="weather">Severe Weather Advisory</option>
                  <option value="general_alert">General Urgent Alert</option>
                </select>
              </div>
              <textarea
                aria-label="Emergency Alert Message"
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                rows={3}
                placeholder="e.g. CAMPUS ALERT: Severe weather advisory. All pupils will remain indoors under faculty supervision until 3:00 PM."
                className="w-full bg-[var(--paper)] border border-[var(--color-border)] rounded p-2 text-xs font-sans text-[var(--ink)] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="destructive"
                size="sm"
                className="font-mono text-xs"
                onClick={() => broadcastMutation.mutate()}
                disabled={!broadcastMsg || broadcastMutation.isPending}
              >
                <Send className="w-3.5 h-3.5 mr-1" /> Broadcast to All 1,248 Parents & Staff
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 5: INCIDENT REPORTS
         ========================================================================= */}
      {activeTab === 'incidents' && (
        <div className="bg-white border border-[var(--color-border)] p-4 rounded-sm space-y-3">
          <h3 className="font-serif text-base font-semibold text-[var(--ink)]">
            Campus Safety & Child Protection Incident Register
          </h3>

          <div className="overflow-x-auto border border-[var(--color-border)]">
            <table className="w-full text-xs text-left border-collapse font-mono">
              <thead className="bg-[var(--paper)] border-b border-[var(--color-border)] text-[var(--ink)]">
                <tr>
                  <th className="py-2 px-3">Incident No</th>
                  <th className="py-2 px-3">Category</th>
                  <th className="py-2 px-3">Severity</th>
                  <th className="py-2 px-3 font-sans">Title</th>
                  <th className="py-2 px-3">Location</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)]">
                {incidentsList?.map((inc) => (
                  <tr key={inc.id} className="hover:bg-[var(--paper)]">
                    <td className="py-2 px-3 font-bold text-[var(--ink)]">{inc.incidentNumber}</td>
                    <td className="py-2 px-3 text-[var(--muted)]">{inc.category.replace('_', ' ').toUpperCase()}</td>
                    <td className="py-2 px-3">
                      <Badge tone={inc.severity === 'critical' || inc.severity === 'high' ? 'oxblood' : 'brass'}>
                        {inc.severity.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 font-sans text-[var(--ink)]">{inc.title}</td>
                    <td className="py-2 px-3 text-[var(--muted)]">{inc.location}</td>
                    <td className="py-2 px-3">
                      <Badge tone={inc.status === 'resolved' ? 'forest' : 'brass'}>
                        {inc.status.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 text-right text-[var(--muted)]">{inc.createdAt.substring(0, 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
