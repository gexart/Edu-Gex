import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer, Search } from 'lucide-react';
import { PageHeader, Button, Badge, Spinner, EmptyState, Input } from '@edugex/ui';
import { api } from '../lib/api';

interface CertificateItem {
  id: string;
  certificateNo: string;
  type: string;
  studentName: string;
  admissionNo: string;
  issueDate: string;
  issuedBy?: string;
}

export function Certificates() {
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['promotions', 'certificates'],
    queryFn: () => api.get<CertificateItem[]>('/api/promotions/certificates'),
  });

  const certs = data?.filter((c) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      c.certificateNo.toLowerCase().includes(term) ||
      c.studentName.toLowerCase().includes(term) ||
      c.admissionNo.toLowerCase().includes(term)
    );
  }) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Certificate Registry"
        description="Official record of all issued Transfer Certificates (TC) and Bonafide Certificates on school letterhead."
      />

      <div className="p-3 border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] max-w-md">
        <Input
          placeholder="Filter by certificate number or student name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          prefixNode={<Search className="w-3.5 h-3.5 text-[var(--muted-ink)]" />}
        />
      </div>

      <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] overflow-hidden">
        {isLoading ? (
          <div className="p-16 flex justify-center">
            <Spinner label="Loading certificate register…" />
          </div>
        ) : certs.length === 0 ? (
          <EmptyState
            title="No certificates issued"
            description="Certificates generated from the Promotions & Transfers module will be cataloged here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--hairline)] bg-[var(--paper)]/50 font-mono text-[11px] text-[var(--muted-ink)] uppercase">
                  <th className="p-3">Certificate No</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Student Name</th>
                  <th className="p-3">Admission No</th>
                  <th className="p-3">Issue Date</th>
                  <th className="p-3">Authorized Signatory</th>
                  <th className="p-3 text-right">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {certs.map((c: CertificateItem) => (
                  <tr key={c.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                    <td className="p-3 font-mono font-medium text-[var(--ink)]">{c.certificateNo}</td>
                    <td className="p-3">
                      <Badge tone={c.type === 'TRANSFER_CERTIFICATE' ? 'oxblood' : 'brass'}>
                        {c.type === 'TRANSFER_CERTIFICATE' ? 'Transfer Certificate' : 'Bonafide'}
                      </Badge>
                    </td>
                    <td className="p-3 font-medium text-[var(--ink)]">{c.studentName}</td>
                    <td className="p-3 font-mono text-[var(--muted-ink)]">{c.admissionNo}</td>
                    <td className="p-3 font-mono tabular-nums">{c.issueDate}</td>
                    <td className="p-3 text-[var(--muted-ink)]">{c.issuedBy}</td>
                    <td className="p-3 text-right">
                      <a href={`/api/promotions/certificates/${c.id}/render`} target="_blank" rel="noreferrer">
                        <Button variant="ghost" size="sm" className="h-7 text-xs">
                          <Printer className="w-3.5 h-3.5 mr-1 text-[var(--brass)]" />
                          Print Letterhead
                        </Button>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

