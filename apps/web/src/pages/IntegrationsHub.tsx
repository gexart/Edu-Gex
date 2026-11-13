import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Key,
  Shield,
  MessageSquare,
  Cpu,
  Send,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Card,
  Input,
  Select,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface SsoConfigItem {
  id: string;
  provider: string;
  clientId: string;
  discoveryUrl: string;
  roleMappingJson: string;
  isActive: boolean;
  createdAt: string;
}

interface DltTemplateItem {
  id: string;
  entityId: string;
  senderId: string;
  templateId: string;
  category: string;
  templateText: string;
  variablesJson: string;
  isActive: boolean;
}

interface NotificationLogItem {
  id: string;
  channel: string;
  recipient: string;
  templateCode: string;
  contentPreview: string;
  status: string;
  costPaise: number;
  providerReference: string;
  createdAt: string;
}

interface HardwareDeviceItem {
  id: string;
  deviceType: string;
  deviceName: string;
  serialNumber: string;
  locationName: string;
  lastHeartbeatAt: string;
  status: string;
}

interface ApiKeyItem {
  id: string;
  keyName: string;
  keyPrefix: string;
  scopesJson: string;
  rateLimitPerMinute: number;
  totalRequests: number;
  isActive: boolean;
  createdAt: string;
}

export function IntegrationsHub() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'sso' | 'dlt' | 'devices' | 'api_keys'>('sso');

  // Dispatch Simulator state
  const [simChannel, setSimChannel] = useState<'whatsapp' | 'sms_dlt'>('whatsapp');
  const [simPhone, setSimPhone] = useState('+91 9811223344');
  const [simTemplateId, setSimTemplateId] = useState('110716892341001');

  // Fetch SSO
  const { data: ssoData, isLoading: _ssoLoading } = useQuery({
    queryKey: ['sso-configs'],
    queryFn: () =>
      api.get<{ configs: SsoConfigItem[] }>('/api/integrations/sso'),
  });

  // Fetch DLT Templates & Logs
  const { data: dltData, isLoading: dltLoading } = useQuery({
    queryKey: ['dlt-templates'],
    queryFn: () =>
      api.get<{ templates: DltTemplateItem[] }>('/api/integrations/dlt-templates'),
  });

  const { data: logsData } = useQuery({
    queryKey: ['notification-logs'],
    queryFn: () =>
      api.get<{ logs: NotificationLogItem[] }>('/api/integrations/notifications/logs'),
  });

  // Fetch Hardware Devices
  const { data: devicesData, isLoading: devicesLoading } = useQuery({
    queryKey: ['hardware-devices'],
    queryFn: () =>
      api.get<{ devices: HardwareDeviceItem[] }>('/api/integrations/devices'),
  });

  // Fetch API Keys
  const { data: keysData, isLoading: keysLoading } = useQuery({
    queryKey: ['public-api-keys'],
    queryFn: () =>
      api.get<{ keys: ApiKeyItem[] }>('/api/integrations/api-keys'),
  });

  // Dispatch Simulation Mutation
  const dispatchMutation = useMutation({
    mutationFn: () =>
      api.post<{ success: boolean; logId: string; contentPreview: string }>(
        '/api/integrations/notifications/dispatch',
        {
          channel: simChannel,
          recipient: simPhone,
          templateId: simTemplateId,
          variables: {
            parent_name: 'Dr. Amit Sharma',
            student_name: 'Aarav Sharma',
            time: '07:45 AM',
            amount: '65,000',
          },
        }
      ),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['notification-logs'] });
      alert(`Message successfully dispatched via ${simChannel.toUpperCase()}!\n\nPayload: "${data.contentPreview}"`);
    },
  });

  const configs = ssoData?.configs || [];
  const templates = dltData?.templates || [];
  const logs = logsData?.logs || [];
  const devices = devicesData?.devices || [];
  const keys = keysData?.keys || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enterprise Integrations, SSO & Telecom DLT"
        description="Google Workspace & Microsoft Entra Single Sign-On, Indian DLT registered SMS templates, WhatsApp Cloud API gateway, and IoT hardware credentials"
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-subtle)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('sso')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'sso'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Shield className="w-4 h-4" />
          Enterprise SSO ({configs.length})
        </button>
        <button
          onClick={() => setActiveTab('dlt')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'dlt'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          Indian DLT & WhatsApp Gateway ({templates.length})
        </button>
        <button
          onClick={() => setActiveTab('devices')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'devices'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Cpu className="w-4 h-4" />
          Hardware Devices ({devices.length})
        </button>
        <button
          onClick={() => setActiveTab('api_keys')}
          className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
            activeTab === 'api_keys'
              ? 'border-[var(--brand-ink)] text-[var(--brand-ink)] font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Key className="w-4 h-4" />
          Scoped API Keys ({keys.length})
        </button>
      </div>

      {/* Tab 1: Enterprise SSO */}
      {activeTab === 'sso' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5 border border-[var(--border-subtle)] space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-serif font-bold text-slate-900 text-base">Google Workspace for Education</h4>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">OIDC OAuth2 Federation</p>
                </div>
                <Badge tone="forest">Configured</Badge>
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  <strong>Client ID:</strong>{' '}
                  <span className="font-mono text-slate-700">92813401-heritage.apps.googleusercontent.com</span>
                </div>
                <div>
                  <strong>Hosted Domain Restriction:</strong>{' '}
                  <span className="font-mono text-slate-700">heritage.edu.in</span>
                </div>
                <div>
                  <strong>Role Mapping:</strong> Domain match mapped to Faculty role; SuperAdmin email override.
                </div>
              </div>
              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-mono">Last synced 10m ago</span>
                <Button size="sm" variant="outline">
                  Test Connection
                </Button>
              </div>
            </Card>

            <Card className="p-5 border border-[var(--border-subtle)] space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-serif font-bold text-slate-900 text-base">Microsoft Entra ID (Azure AD)</h4>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">Institutional Single Sign-On</p>
                </div>
                <Badge tone="forest">Configured</Badge>
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  <strong>Application ID:</strong>{' '}
                  <span className="font-mono text-slate-700">67210984-7a2e-44ef-82a1-heritage001</span>
                </div>
                <div>
                  <strong>Tenant Authority:</strong>{' '}
                  <span className="font-mono text-slate-700">login.microsoftonline.com/common</span>
                </div>
                <div>
                  <strong>Group Claims:</strong> Mapped to Principal and Accounts Officer roles.
                </div>
              </div>
              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-mono">Status: Healthy</span>
                <Button size="sm" variant="outline">
                  Test Connection
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Tab 2: DLT Templates & WhatsApp Gateway */}
      {activeTab === 'dlt' && (
        <div className="space-y-6">
          {/* Dispatch Simulator */}
          <Card className="p-4 border border-[var(--border-subtle)] space-y-3">
            <h4 className="font-serif font-bold text-slate-900">DLT & WhatsApp Notification Dispatch Simulator</h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="text-xs text-slate-500 font-semibold block mb-1">Channel:</label>
                <Select
                  value={simChannel}
                  onChange={(e) => setSimChannel(e.target.value as 'whatsapp' | 'sms_dlt')}
                >
                  <option value="whatsapp">WhatsApp Business API</option>
                  <option value="sms_dlt">Indian DLT SMS (Header: HERITG)</option>
                </Select>
              </div>
              <div>
                <label className="text-xs text-slate-500 font-semibold block mb-1">Target Phone (+91):</label>
                <Input
                  value={simPhone}
                  onChange={(e) => setSimPhone(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 font-semibold block mb-1">Template Code:</label>
                <Select
                  value={simTemplateId}
                  onChange={(e) => setSimTemplateId(e.target.value)}
                >
                  <option value="110716892341001">Bus Boarding Safe Arrival Notice</option>
                  <option value="110716892341002">Fee Outstanding Delinquency Alert</option>
                </Select>
              </div>
              <div className="flex items-end">
                <Button
                  variant="primary"
                  className="w-full"
                  disabled={dispatchMutation.isPending}
                  onClick={() => dispatchMutation.mutate()}
                >
                  {dispatchMutation.isPending ? (
                    <Spinner label="Sending..." />
                  ) : (
                    <Send className="w-4 h-4 mr-2" />
                  )}
                  Simulate Dispatch
                </Button>
              </div>
            </div>
          </Card>

          {/* DLT Registered Templates */}
          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-slate-900">TRAI Indian DLT Registered Templates</h3>
                <p className="text-xs text-slate-500 font-mono">Entity ID: 17011598200192 • Header ID: HERITG</p>
              </div>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600 font-mono">
                <tr>
                  <th className="p-3">Template ID</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Registered Message Pattern</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
                {dltLoading ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center">
                      <Spinner label="Loading templates..." />
                    </td>
                  </tr>
                ) : (
                  templates.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/50">
                      <td className="p-3 font-mono font-bold text-slate-900">{t.templateId}</td>
                      <td className="p-3 font-mono uppercase text-slate-600">{t.category}</td>
                      <td className="p-3 font-mono text-[11px] text-slate-800">{t.templateText}</td>
                      <td className="p-3">
                        <Badge tone="forest">Approved</Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>

          {/* Outbound Dispatch Log */}
          <Card className="p-0 border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div>
                <h3 className="font-serif font-bold text-slate-900">Live Delivery Dispatch Audit</h3>
                <p className="text-xs text-slate-500 font-mono">Receipts and per-message cost accounting</p>
              </div>
            </div>
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600">
                <tr>
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Channel</th>
                  <th className="p-3">Recipient</th>
                  <th className="p-3">Content Preview</th>
                  <th className="p-3">Cost</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/50">
                    <td className="p-3 text-slate-600">{new Date(l.createdAt).toLocaleTimeString()}</td>
                    <td className="p-3 uppercase font-bold text-slate-800">{l.channel}</td>
                    <td className="p-3 font-bold text-slate-900">{l.recipient}</td>
                    <td className="p-3 font-sans text-slate-700 text-[11px]">{l.contentPreview}</td>
                    <td className="p-3 text-emerald-700 font-bold">₹{(l.costPaise / 100).toFixed(2)}</td>
                    <td className="p-3">
                      <Badge tone="forest">{l.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Tab 3: Hardware Devices */}
      {activeTab === 'devices' && (
        <Card className="p-0 border border-[var(--border-subtle)]">
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-slate-900">Campus Hardware & IoT Device Registry</h3>
              <p className="text-xs text-slate-500 font-mono">
                Biometric fingerprint scanners, RFID turnstiles, and bus GPS tracking units
              </p>
            </div>
          </div>
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600">
              <tr>
                <th className="p-3">Device Name</th>
                <th className="p-3">Device Type</th>
                <th className="p-3">Serial Number</th>
                <th className="p-3">Location</th>
                <th className="p-3">Last Heartbeat</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {devicesLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <Spinner label="Loading devices..." />
                  </td>
                </tr>
              ) : (
                devices.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/50">
                    <td className="p-3 font-sans font-semibold text-slate-900">{d.deviceName}</td>
                    <td className="p-3 capitalize text-slate-700">{d.deviceType.replace(/_/g, ' ')}</td>
                    <td className="p-3 font-bold text-slate-800">{d.serialNumber}</td>
                    <td className="p-3 font-sans text-slate-600">{d.locationName}</td>
                    <td className="p-3 text-slate-500">
                      {d.lastHeartbeatAt ? new Date(d.lastHeartbeatAt).toLocaleTimeString() : 'Offline'}
                    </td>
                    <td className="p-3">
                      <span className="flex items-center gap-1.5 text-emerald-700 font-bold text-[11px]">
                        <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse"></span>
                        ONLINE
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {/* Tab 4: Scoped Public API Keys */}
      {activeTab === 'api_keys' && (
        <Card className="p-0 border border-[var(--border-subtle)]">
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-slate-900">Public REST API Scoped Credentials</h3>
              <p className="text-xs text-slate-500 font-mono">
                Scoped machine-to-machine tokens with rate-limit quotas
              </p>
            </div>
          </div>
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-50 border-b border-[var(--border-subtle)] text-slate-600">
              <tr>
                <th className="p-3">Client Application</th>
                <th className="p-3">Key Prefix</th>
                <th className="p-3">Authorized Scopes</th>
                <th className="p-3">Rate Limit</th>
                <th className="p-3">Total Requests</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] font-sans">
              {keysLoading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    <Spinner label="Loading keys..." />
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id} className="hover:bg-slate-50/50">
                    <td className="p-3 font-semibold text-slate-900">{k.keyName}</td>
                    <td className="p-3 font-mono text-slate-600">{k.keyPrefix}••••••••</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                        {JSON.parse(k.scopesJson || '[]').map((s: string) => (
                          <span key={s} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {s}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="p-3 font-mono">{k.rateLimitPerMinute} req/min</td>
                    <td className="p-3 font-mono font-bold text-blue-700">{k.totalRequests}</td>
                    <td className="p-3">
                      <Badge tone="forest">Active</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
