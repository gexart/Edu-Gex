import { useState } from 'react';
import {
  PageHeader,
  Button,
  Input,
  Select,
  DatePicker,
  DataTable,
  Modal,
  Drawer,
  Badge,
  Breadcrumbs,
  StatBlock,
  toast,
} from '@edugex/ui';
import {
  Sparkles,
} from 'lucide-react';

interface DemoRow {
  id: string;
  admissionNo: string;
  name: string;
  class: string;
  status: string;
  tone: 'forest' | 'oxblood';
}

export function DesignSystem() {
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [inputVal, setInputVal] = useState('CBSE Standard');
  const [dateVal, setDateVal] = useState('2025-04-01');

  const demoColumns = [
    { key: 'admissionNo', header: 'Admission No', cell: (r: DemoRow) => <span className="font-mono">{r.admissionNo}</span> },
    { key: 'name', header: 'Student Name', cell: (r: DemoRow) => <span className="font-medium">{r.name}</span> },
    { key: 'class', header: 'Class & Section', cell: (r: DemoRow) => <span className="font-mono">{r.class}</span> },
    { key: 'status', header: 'Status', cell: (r: DemoRow) => <Badge tone={r.tone}>{r.status}</Badge> },
  ];

  const demoRows: DemoRow[] = [
    { id: '1', admissionNo: 'THA/2025/0001', name: 'Aarav Sharma', class: 'Class 10 - A', status: 'Active', tone: 'forest' },
    { id: '2', admissionNo: 'THA/2025/0002', name: 'Diya Verma', class: 'Class 10 - A', status: 'Active', tone: 'forest' },
    { id: '3', admissionNo: 'THA/2025/0003', name: 'Vivaan Gupta', class: 'Class 10 - B', status: 'Transferred', tone: 'oxblood' },
  ];

  return (
    <div className="space-y-10 max-w-6xl">
      <PageHeader
        title="Institutional Design System & Tokens"
        description="Comprehensive documentation of design tokens, editorial serif hierarchy, IBM Plex typography, and component ledger primitives."
        breadcrumb={
          <Breadcrumbs
            items={[
              { label: 'EduGex', href: '/' },
              { label: 'System Standards' },
              { label: 'Design System (/design)' },
            ]}
          />
        }
      />

      {/* 1. Palette Tokens */}
      <section className="space-y-4">
        <div className="border-b border-[var(--hairline)] pb-2">
          <h2 className="font-serif text-xl font-medium text-[var(--ink)]">1. Core Institutional Palette</h2>
          <p className="text-xs text-[var(--muted-ink)]">Calm, authoritative colors with dedicated dark mode variables.</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          <PaletteSwatch name="Paper" hex="#F7F4EE" token="--paper" bgClass="bg-[#F7F4EE] border border-[#E3DED3] text-[#14213D]" />
          <PaletteSwatch name="Surface" hex="#FFFFFF" token="--surface" bgClass="bg-[#FFFFFF] border border-[#E3DED3] text-[#14213D]" />
          <PaletteSwatch name="Ink" hex="#14213D" token="--ink" bgClass="bg-[#14213D] text-[#FFFFFF]" />
          <PaletteSwatch name="Muted Ink" hex="#5B6475" token="--muted-ink" bgClass="bg-[#5B6475] text-[#FFFFFF]" />
          <PaletteSwatch name="Hairline" hex="#E3DED3" token="--hairline" bgClass="bg-[#E3DED3] text-[#14213D]" />
          <PaletteSwatch name="Brass Accent" hex="#A8771E" token="--brass" bgClass="bg-[#A8771E] text-[#FFFFFF]" />
          <PaletteSwatch name="Oxblood" hex="#8C2F39" token="--oxblood" bgClass="bg-[#8C2F39] text-[#FFFFFF]" />
          <PaletteSwatch name="Forest" hex="#2F6B4F" token="--forest" bgClass="bg-[#2F6B4F] text-[#FFFFFF]" />
        </div>
      </section>

      {/* 2. Typography Scale */}
      <section className="space-y-4">
        <div className="border-b border-[var(--hairline)] pb-2">
          <h2 className="font-serif text-xl font-medium text-[var(--ink)]">2. Typographic Scale & Optical Hierarchy</h2>
          <p className="text-xs text-[var(--muted-ink)]">
            Headings in <strong>Newsreader</strong> serif, UI body in <strong>IBM Plex Sans</strong>, and tabular numbers in <strong>IBM Plex Mono</strong>.
          </p>
        </div>

        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-6 space-y-4">
          <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-2">
            <span className="font-serif text-4xl text-[var(--ink)]">Display Title (40px)</span>
            <span className="font-mono text-xs text-[var(--muted-ink)]">font-serif 40px / 2.5rem</span>
          </div>
          <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-2">
            <span className="font-serif text-2xl text-[var(--ink)]">Primary Heading (28px)</span>
            <span className="font-mono text-xs text-[var(--muted-ink)]">font-serif 28px / 1.75rem</span>
          </div>
          <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-2">
            <span className="font-serif text-xl text-[var(--ink)]">Section Heading (20px)</span>
            <span className="font-mono text-xs text-[var(--muted-ink)]">font-serif 20px / 1.25rem</span>
          </div>
          <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-2">
            <span className="font-sans text-base text-[var(--ink)]">UI Body & Prose Text (16px) - The quick brown fox jumps over the lazy dog</span>
            <span className="font-mono text-xs text-[var(--muted-ink)]">font-sans 16px</span>
          </div>
          <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-2">
            <span className="font-sans text-sm text-[var(--ink)]">Default Interactive Control Text (14px)</span>
            <span className="font-mono text-xs text-[var(--muted-ink)]">font-sans 14px</span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-xs text-[var(--ink)] tabular-nums">Tabular Numerics: THA/2025/0042 • ₹1,28,450.00 • Marks: 98.5%</span>
            <span className="font-mono text-xs text-[var(--brass)]">font-mono tabular-nums 12px</span>
          </div>
        </div>
      </section>

      {/* 3. Button Component Variants */}
      <section className="space-y-4">
        <div className="border-b border-[var(--hairline)] pb-2">
          <h2 className="font-serif text-xl font-medium text-[var(--ink)]">3. Button Variants & Actions</h2>
          <p className="text-xs text-[var(--muted-ink)]">Strictly restrained styling with deliberate visual weight.</p>
        </div>

        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Primary (Ink)</Button>
            <Button variant="brass">Accent (Brass)</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive (Oxblood)</Button>
            <Button variant="primary" loading>Loading State</Button>
          </div>
        </div>
      </section>

      {/* 4. Inputs, Select & DatePicker */}
      <section className="space-y-4">
        <div className="border-b border-[var(--hairline)] pb-2">
          <h2 className="font-serif text-xl font-medium text-[var(--ink)]">4. Inputs, Select & DatePicker</h2>
          <p className="text-xs text-[var(--muted-ink)]">Crisp 1px hairline borders with brass focus rings.</p>
        </div>

        <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-ink)] block mb-1">Standard Input</label>
            <Input value={inputVal} onChange={(e) => setInputVal(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-ink)] block mb-1">Institutional Select</label>
            <Select defaultValue="cbse">
              <option value="cbse">CBSE Board Affiliated</option>
              <option value="icse">ICSE Board</option>
            </Select>
          </div>
          <div>
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-ink)] block mb-1">DatePicker (Tabular Mono)</label>
            <DatePicker value={dateVal} onChange={(e) => setDateVal(e.target.value)} />
          </div>
        </div>
      </section>

      {/* 5. StatBlock & FormSection */}
      <section className="space-y-4">
        <div className="border-b border-[var(--hairline)] pb-2">
          <h2 className="font-serif text-xl font-medium text-[var(--ink)]">5. StatBlock & FormSection Primitives</h2>
          <p className="text-xs text-[var(--muted-ink)]">Ledger statistics blocks and editorial form sections.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatBlock label="Active Student Strength" value="400" subtext="100% capacity filled" icon={<Sparkles className="w-4 h-4" />} />
          <StatBlock label="Transfer Certificates Issued" value="12" subtext="Term 1 session total" trend={{ direction: 'neutral', text: 'On Schedule' }} />
          <StatBlock label="Verified Admissions" value="85" subtext="2025-26 Intake" trend={{ direction: 'up', text: '+14% YoY' }} />
        </div>
      </section>

      {/* 6. DataTable Primitive */}
      <section className="space-y-4">
        <div className="border-b border-[var(--hairline)] pb-2">
          <h2 className="font-serif text-xl font-medium text-[var(--ink)]">6. DataTable Primitive</h2>
          <p className="text-xs text-[var(--muted-ink)]">Sticky headers, hover highlight, tabular numbers, zebra off.</p>
        </div>

        <DataTable
          rows={demoRows}
          columns={demoColumns}
          rowKey={(r) => r.id}
          height={180}
        />
      </section>

      {/* 7. Modal & Drawer Triggers */}
      <section className="space-y-4">
        <div className="border-b border-[var(--hairline)] pb-2">
          <h2 className="font-serif text-xl font-medium text-[var(--ink)]">7. Modal, Drawer & Toast Feedbacks</h2>
          <p className="text-xs text-[var(--muted-ink)]">Institutional feedback overlays and drawer sheets.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={() => setModalOpen(true)}>Open Modal Dialog</Button>
          <Button variant="outline" onClick={() => setDrawerOpen(true)}>Open Detail Drawer</Button>
          <Button variant="brass" onClick={() => toast.success('Institutional record successfully certified.')}>
            Trigger Toast
          </Button>
        </div>
      </section>

      {/* Modal Demo */}
      <Modal open={modalOpen} onOpenChange={setModalOpen} title="Sample Modal Dialog">
        <div className="space-y-3 text-xs text-[var(--ink)]">
          <p>This is a calm, accessible modal with hairline borders and a subtle backdrop.</p>
          <div className="flex justify-end pt-3 border-t border-[var(--hairline)]">
            <Button variant="primary" size="sm" onClick={() => setModalOpen(false)}>Confirm</Button>
          </div>
        </div>
      </Modal>

      {/* Drawer Demo */}
      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen} title="Sample Detail Drawer">
        <div className="space-y-4 text-xs">
          <p>Slide-over drawer sheet for comprehensive student or faculty inspection.</p>
          <div className="p-3 rounded border border-[var(--hairline)] bg-[var(--paper)]">
            Drawer particulars preview
          </div>
        </div>
      </Drawer>
    </div>
  );
}

function PaletteSwatch({ name, hex, token, bgClass }: { name: string; hex: string; token: string; bgClass: string }) {
  return (
    <div className="rounded-[var(--radius-sm)] border border-[var(--hairline)] overflow-hidden bg-[var(--surface)] text-xs">
      <div className={`h-16 p-2 flex items-end font-mono text-[10px] font-bold ${bgClass}`}>
        {hex}
      </div>
      <div className="p-2">
        <span className="font-medium text-[var(--ink)] block">{name}</span>
        <span className="text-[10px] font-mono text-[var(--muted-ink)]">{token}</span>
      </div>
    </div>
  );
}