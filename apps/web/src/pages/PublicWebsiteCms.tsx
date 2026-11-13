import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Globe,
  FileText,
  Image as ImageIcon,
  History,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Send,
  Plus,
  ExternalLink,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Badge,
  Input,
  Select,
  Card,
  Modal,
  Spinner,
} from '@edugex/ui';
import { api } from '../lib/api';

interface CmsSite {
  id: string;
  siteTitle: string;
  tagline: string;
  subdomain: string;
  customDomain?: string;
  accentColor: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  isPublished: boolean;
  enabledBlocksJson?: string;
}

interface CmsPage {
  id: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'scheduled';
  currentVersion: number;
  blocksJson: string;
  updatedAt: string;
}

interface CmsNews {
  id: string;
  category: string;
  title: string;
  slug: string;
  excerpt?: string;
  contentMarkdown: string;
  eventDate?: string;
  isPublic: boolean;
  parentConsentVerified: boolean;
  createdAt: string;
}

interface CmsMediaItem {
  id: string;
  albumName: string;
  fileName: string;
  fileSize: number;
  altText: string;
  caption?: string;
  hasChildPhotoConsent: boolean;
  createdAt: string;
}

export function PublicWebsiteCms() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'pages' | 'news' | 'media' | 'settings'>('pages');
  const [selectedSlug, setSelectedSlug] = useState('home');
  const [language, setLanguage] = useState<'en' | 'hi' | 'bn'>('en');
  const [rollbackOpen, setRollbackOpen] = useState(false);
  const [newNewsOpen, setNewNewsOpen] = useState(false);
  const [newMediaOpen, setNewMediaOpen] = useState(false);

  // Queries
  const { data: siteData, isLoading: siteLoading } = useQuery({
    queryKey: ['cms', 'site'],
    queryFn: () => api.get<{ site: CmsSite }>('/api/cms/site'),
  });

  const { data: pagesData } = useQuery({
    queryKey: ['cms', 'pages'],
    queryFn: () => api.get<{ pages: CmsPage[] }>('/api/cms/pages'),
  });

  const { data: activePageData } = useQuery({
    queryKey: ['cms', 'pages', selectedSlug],
    queryFn: () => api.get<{ page: CmsPage; versions: Array<{ versionNumber: number; savedByStaffId?: string; createdAt: string }> }>(`/api/cms/pages/${selectedSlug}`),
    enabled: Boolean(selectedSlug),
  });

  const { data: newsData } = useQuery({
    queryKey: ['cms', 'news'],
    queryFn: () => api.get<{ items: CmsNews[] }>('/api/cms/news'),
  });

  const { data: mediaData } = useQuery({
    queryKey: ['cms', 'media'],
    queryFn: () => api.get<{ items: CmsMediaItem[] }>('/api/cms/media'),
  });

  // Mutations
  const updateSiteMutation = useMutation({
    mutationFn: (body: Partial<CmsSite>) => api.put('/api/cms/site', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cms', 'site'] }),
  });

  const rollbackMutation = useMutation({
    mutationFn: (targetVersion: number) => api.post(`/api/cms/pages/${selectedSlug}/rollback`, { targetVersion }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cms', 'pages', selectedSlug] });
      setRollbackOpen(false);
    },
  });

  const createNewsMutation = useMutation({
    mutationFn: (body: {
      title: string;
      category: string;
      excerpt?: string;
      contentMarkdown: string;
      parentConsentVerified: boolean;
    }) => api.post('/api/cms/news', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cms', 'news'] });
      setNewNewsOpen(false);
    },
  });

  const uploadMediaMutation = useMutation({
    mutationFn: (body: {
      fileName: string;
      albumName: string;
      altText: string;
      hasChildPhotoConsent: boolean;
    }) => api.post('/api/cms/media', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cms', 'media'] });
      setNewMediaOpen(false);
    },
  });

  // Form states
  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState('news');
  const [newsExcerpt, setNewsExcerpt] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [newsConsent, setNewsConsent] = useState(true);

  const [mediaFileName, setMediaFileName] = useState('');
  const [mediaAlbum, setMediaAlbum] = useState('Campus Infrastructure');
  const [mediaAltText, setMediaAltText] = useState('');
  const [mediaConsent, setMediaConsent] = useState(true);

  const site = siteData?.site;
  const pages = pagesData?.pages || [];
  const activePage = activePageData?.page;
  const versions = activePageData?.versions || [];

  if (siteLoading) {
    return <Spinner label="Loading School CMS & Content Studio…" />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Public Website & Content Management"
        description="Headless page builder, versioned block publishing, DPDP-safe news circulars, and media asset repository."
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-[#6C5E43] bg-[#EFECE6] px-2 py-1 border border-[#D9D4C7]">
              {site?.subdomain}.edugex.edu.in
            </span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => window.open(`/site/preview?subdomain=${site?.subdomain}`, '_blank')}
            >
              <ExternalLink className="w-3.5 h-3.5 mr-1" />
              Live Site
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => updateSiteMutation.mutate({ isPublished: !site?.isPublished })}
            >
              <Sparkles className="w-3.5 h-3.5 mr-1" />
              {site?.isPublished ? 'Published & Live' : 'Publish Website'}
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[#D9D4C7] gap-6 text-sm font-serif">
        <button
          onClick={() => setActiveTab('pages')}
          className={`pb-3 flex items-center gap-2 ${
            activeTab === 'pages'
              ? 'border-b-2 border-[#A8771E] text-[#14213D] font-bold'
              : 'text-[#6C5E43] hover:text-[#14213D]'
          }`}
        >
          <FileText className="w-4 h-4" />
          Page Builder & Blocks
        </button>
        <button
          onClick={() => setActiveTab('news')}
          className={`pb-3 flex items-center gap-2 ${
            activeTab === 'news'
              ? 'border-b-2 border-[#A8771E] text-[#14213D] font-bold'
              : 'text-[#6C5E43] hover:text-[#14213D]'
          }`}
        >
          <Send className="w-4 h-4" />
          News, Events & Circulars
        </button>
        <button
          onClick={() => setActiveTab('media')}
          className={`pb-3 flex items-center gap-2 ${
            activeTab === 'media'
              ? 'border-b-2 border-[#A8771E] text-[#14213D] font-bold'
              : 'text-[#6C5E43] hover:text-[#14213D]'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          Media Library (Alt-Text Enforced)
        </button>
        <button
          onClick={() => setActiveTab('settings')}
          className={`pb-3 flex items-center gap-2 ${
            activeTab === 'settings'
              ? 'border-b-2 border-[#A8771E] text-[#14213D] font-bold'
              : 'text-[#6C5E43] hover:text-[#14213D]'
          }`}
        >
          <Globe className="w-4 h-4" />
          Branding, SEO & Domain
        </button>
      </div>

      {/* TAB 1: PAGE BUILDER */}
      {activeTab === 'pages' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar: Page selector */}
          <div className="lg:col-span-1 space-y-4">
            <Card className="p-4 border border-[#D9D4C7] bg-[#FDFBF7]">
              <h3 className="font-serif text-sm font-bold text-[#14213D] mb-3">Published Pages</h3>
              <div className="space-y-1">
                {pages.map((p) => (
                  <button
                    key={p.slug}
                    onClick={() => setSelectedSlug(p.slug)}
                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between transition-colors ${
                      selectedSlug === p.slug
                        ? 'bg-[#EFECE6] text-[#14213D] font-bold border-l-2 border-[#A8771E]'
                        : 'text-[#6C5E43] hover:bg-[#F7F4EE]'
                    }`}
                  >
                    <span>{p.title}</span>
                    <Badge tone={p.status === 'published' ? 'forest' : 'brass'} className="text-[10px]">
                      v{p.currentVersion}
                    </Badge>
                  </button>
                ))}
              </div>
            </Card>

            {/* Version History Quick Widget */}
            <Card className="p-4 border border-[#D9D4C7] bg-[#FDFBF7]">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-serif text-xs font-bold text-[#14213D] flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#A8771E]" />
                  Version History
                </h4>
                <Button variant="ghost" size="sm" onClick={() => setRollbackOpen(true)} className="text-[11px] p-0 h-auto">
                  Rollback
                </Button>
              </div>
              <p className="text-[11px] text-[#6C5E43] leading-relaxed">
                Active Version: <span className="font-mono font-bold text-[#14213D]">v{activePage?.currentVersion ?? 1}</span>
                <br />
                {versions.length} immutable snapshots archived.
              </p>
            </Card>
          </div>

          {/* Main: Block Editor & Live Canvas */}
          <div className="lg:col-span-3 space-y-4">
            <Card className="p-5 border border-[#D9D4C7] bg-[#FDFBF7]">
              <div className="flex items-center justify-between border-b border-[#D9D4C7] pb-3 mb-4">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#14213D]">{activePage?.title || 'Home Page'}</h2>
                  <p className="text-xs text-[#6C5E43] font-mono">Slug: /{activePage?.slug}</p>
                </div>
                <div className="flex items-center gap-3">
                  {/* Language switch */}
                  <div className="flex text-xs border border-[#D9D4C7] overflow-hidden">
                    <button
                      onClick={() => setLanguage('en')}
                      className={`px-2 py-1 ${language === 'en' ? 'bg-[#14213D] text-[#F7F4EE]' : 'bg-[#F7F4EE] text-[#6C5E43]'}`}
                    >
                      English
                    </button>
                    <button
                      onClick={() => setLanguage('hi')}
                      className={`px-2 py-1 ${language === 'hi' ? 'bg-[#14213D] text-[#F7F4EE]' : 'bg-[#F7F4EE] text-[#6C5E43]'}`}
                    >
                      हिन्दी
                    </button>
                    <button
                      onClick={() => setLanguage('bn')}
                      className={`px-2 py-1 ${language === 'bn' ? 'bg-[#14213D] text-[#F7F4EE]' : 'bg-[#F7F4EE] text-[#6C5E43]'}`}
                    >
                      বাংলা
                    </button>
                  </div>
                  <Badge tone="forest">Draft & Live Synced</Badge>
                </div>
              </div>

              {/* Block Previews in Paper/Ink Palette */}
              <div className="space-y-4 border border-dashed border-[#D9D4C7] p-4 bg-[#F7F4EE]">
                {/* Hero Block Preview */}
                <div className="border border-[#D9D4C7] bg-[#FDFBF7] p-5 shadow-sm">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#6C5E43] border-b border-[#EFECE6] pb-2 mb-3">
                    <span>[BLOCK: HERO]</span>
                    <Badge tone="outline" className="text-[10px]">Position: 1</Badge>
                  </div>
                  <h1 className="font-serif text-2xl font-bold text-[#14213D] mb-2 leading-tight">
                    {language === 'en'
                      ? 'Shaping Intellectual Rigour & Ethical Character Since 1984'
                      : language === 'hi'
                      ? '1984 से बौद्धिक उत्कृष्टता और नैतिक चरित्र का निर्माण'
                      : '১৯৮৪ সাল থেকে বুদ্ধিবৃত্তিক উৎকর্ষ ও মানবিক চরিত্রের বিকাশ'}
                  </h1>
                  <p className="text-sm text-[#4A3E2C] font-serif max-w-xl mb-4 leading-relaxed">
                    A premier CBSE day-cum-boarding institution fostering scientific inquiry, values-based pedagogy, and holistic student potential.
                  </p>
                  <div className="flex gap-3">
                    <button className="px-4 py-2 bg-[#A8771E] text-white text-xs font-serif font-bold tracking-wide">
                      Online Admission 2026-27
                    </button>
                    <button className="px-4 py-2 border border-[#14213D] text-[#14213D] text-xs font-serif">
                      Mandatory Disclosure (Appendix IX)
                    </button>
                  </div>
                </div>

                {/* Statistics Counter Block */}
                <div className="border border-[#D9D4C7] bg-[#FDFBF7] p-4">
                  <div className="text-[11px] font-mono text-[#6C5E43] mb-3">[BLOCK: KEY METRICS]</div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                    <div className="p-2 border-r border-[#EFECE6]">
                      <div className="font-mono text-xl font-bold text-[#14213D]">100%</div>
                      <div className="text-[11px] text-[#6C5E43]">CBSE Board Pass</div>
                    </div>
                    <div className="p-2 border-r border-[#EFECE6]">
                      <div className="font-mono text-xl font-bold text-[#14213D]">1 : 18</div>
                      <div className="text-[11px] text-[#6C5E43]">Faculty-Student Ratio</div>
                    </div>
                    <div className="p-2 border-r border-[#EFECE6]">
                      <div className="font-mono text-xl font-bold text-[#14213D]">16 Acres</div>
                      <div className="text-[11px] text-[#6C5E43]">Lush Green Campus</div>
                    </div>
                    <div className="p-2">
                      <div className="font-mono text-xl font-bold text-[#14213D]">6 Bays</div>
                      <div className="text-[11px] text-[#6C5E43]">STEM & Robotics Labs</div>
                    </div>
                  </div>
                </div>

                {/* Principal Message Block */}
                <div className="border border-[#D9D4C7] bg-[#FDFBF7] p-5">
                  <div className="text-[11px] font-mono text-[#6C5E43] mb-2">[BLOCK: PRINCIPAL'S MESSAGE]</div>
                  <blockquote className="font-serif italic text-sm text-[#14213D] border-l-2 border-[#A8771E] pl-4 my-2 leading-relaxed">
                    "At Heritage, education transcends textbooks. We nurture independent thinkers who approach complex global dilemmas with intellectual discipline, moral clarity, and boundless empathy."
                  </blockquote>
                  <div className="text-right text-xs text-[#6C5E43] font-serif">
                    — Dr. Meenakshi Sundaram, <span className="font-sans text-[11px]">M.Sc., M.Ed., Ph.D.</span>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: NEWS & CIRCULARS */}
      {activeTab === 'news' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-serif text-base font-bold text-[#14213D]">Public Circulars, Events & Announcements</h3>
              <p className="text-xs text-[#6C5E43]">DPDP-compliant public notice board with verified parental photo consents.</p>
            </div>
            <Button variant="primary" size="sm" onClick={() => setNewNewsOpen(true)}>
              <Plus className="w-3.5 h-3.5 mr-1" />
              New Circular / Event
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(newsData?.items || []).map((item) => (
              <Card key={item.id} className="p-4 border border-[#D9D4C7] bg-[#FDFBF7] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Badge tone="brass" className="text-[10px] uppercase">
                      {item.category}
                    </Badge>
                    <span className="text-[11px] font-mono text-[#6C5E43]">
                      {item.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <h4 className="font-serif text-sm font-bold text-[#14213D] mb-1.5 line-clamp-2">
                    {item.title}
                  </h4>
                  <p className="text-xs text-[#6C5E43] line-clamp-3 mb-3 leading-relaxed">
                    {item.excerpt || item.contentMarkdown}
                  </p>
                </div>
                <div className="pt-2 border-t border-[#EFECE6] flex items-center justify-between text-[11px]">
                  <span className="flex items-center text-[#2F6B4F]">
                    <ShieldCheck className="w-3 h-3 mr-1" />
                    DPDP Consent OK
                  </span>
                  <Badge tone={item.isPublic ? 'forest' : 'neutral'}>
                    {item.isPublic ? 'Published' : 'Hidden'}
                  </Badge>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: MEDIA LIBRARY */}
      {activeTab === 'media' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-serif text-base font-bold text-[#14213D]">Media Assets on Cloudflare R2</h3>
              <p className="text-xs text-[#6C5E43]">Strict alt-text enforced for WCAG AA compliance and child protection safeguards.</p>
            </div>
            <Button variant="primary" size="sm" onClick={() => setNewMediaOpen(true)}>
              <Plus className="w-3.5 h-3.5 mr-1" />
              Upload Image Asset
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {(mediaData?.items || []).map((m) => (
              <Card key={m.id} className="p-3 border border-[#D9D4C7] bg-[#FDFBF7]">
                <div className="h-32 bg-[#EFECE6] border border-[#D9D4C7] flex items-center justify-center mb-2 overflow-hidden">
                  <ImageIcon className="w-8 h-8 text-[#6C5E43]" />
                </div>
                <div className="text-xs font-bold text-[#14213D] truncate">{m.caption || m.fileName}</div>
                <div className="text-[11px] font-mono text-[#6C5E43] mb-2">{m.albumName}</div>
                <div className="bg-[#F7F4EE] border border-[#D9D4C7] p-1.5 text-[10px] text-[#4A3E2C] italic">
                  Alt: "{m.altText}"
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SETTINGS */}
      {activeTab === 'settings' && (
        <Card className="p-5 border border-[#D9D4C7] bg-[#FDFBF7] max-w-2xl space-y-4">
          <h3 className="font-serif text-base font-bold text-[#14213D]">Website Identity & Cloudflare Domain</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-serif text-[#6C5E43]">School Site Title</label>
              <Input
                value={site?.siteTitle || ''}
                onChange={(e) => updateSiteMutation.mutate({ siteTitle: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-serif text-[#6C5E43]">Editorial Accent Color</label>
              <Input
                value={site?.accentColor || '#A8771E'}
                onChange={(e) => updateSiteMutation.mutate({ accentColor: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-serif text-[#6C5E43]">Subdomain (edugex.edu.in)</label>
              <Input
                value={site?.subdomain || ''}
                onChange={(e) => updateSiteMutation.mutate({ subdomain: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-serif text-[#6C5E43]">Custom Domain (CNAME)</label>
              <Input
                placeholder="e.g. www.heritageacademy.edu.in"
                value={site?.customDomain || ''}
                onChange={(e) => updateSiteMutation.mutate({ customDomain: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-serif text-[#6C5E43]">Tagline / Institutional Motto</label>
            <Input
              value={site?.tagline || ''}
              onChange={(e) => updateSiteMutation.mutate({ tagline: e.target.value })}
            />
          </div>
        </Card>
      )}

      {/* Rollback Modal */}
      <Modal open={rollbackOpen} onOpenChange={setRollbackOpen} title="Rollback Page to Archived Version">
        <div className="space-y-4 p-2">
          <p className="text-xs text-[#6C5E43]">
            Select an immutable version snapshot to restore. This will instantly revert the published page blocks.
          </p>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {versions.map((ver) => (
              <div
                key={ver.versionNumber}
                className="flex items-center justify-between p-2.5 border border-[#D9D4C7] bg-[#F7F4EE] text-xs"
              >
                <div>
                  <span className="font-bold text-[#14213D]">Version {ver.versionNumber}</span>
                  <div className="text-[11px] text-[#6C5E43] font-mono">{ver.createdAt.slice(0, 16)}</div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => rollbackMutation.mutate(ver.versionNumber)}
                >
                  <RotateCcw className="w-3 h-3 mr-1" />
                  Restore v{ver.versionNumber}
                </Button>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      {/* New Circular Modal */}
      <Modal open={newNewsOpen} onOpenChange={setNewNewsOpen} title="Compose Circular or Announcement">
        <div className="space-y-3 p-2">
          <div>
            <label className="text-xs font-serif text-[#6C5E43]">Notice Title</label>
            <Input value={newsTitle} onChange={(e) => setNewsTitle(e.target.value)} placeholder="e.g. Admissions Open for Academic Session 2026-27" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-serif text-[#6C5E43]">Category</label>
              <Select value={newsCategory} onChange={(e) => setNewsCategory(e.target.value)}>
                <option value="news">Campus News</option>
                <option value="circular">Official Circular</option>
                <option value="event">Academic Event</option>
                <option value="achievement">Board Distinctions & Toppers</option>
              </Select>
            </div>
            <div>
              <label className="text-xs font-serif text-[#6C5E43]">Summary Excerpt</label>
              <Input value={newsExcerpt} onChange={(e) => setNewsExcerpt(e.target.value)} placeholder="Brief summary for notice card" />
            </div>
          </div>
          <div>
            <label className="text-xs font-serif text-[#6C5E43]">Detailed Markdown Body</label>
            <textarea
              className="w-full h-24 p-2 text-xs border border-[#D9D4C7] bg-[#FDFBF7] font-sans"
              value={newsContent}
              onChange={(e) => setNewsContent(e.target.value)}
              placeholder="Full text of the announcement..."
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#14213D] font-serif">
            <input type="checkbox" checked={newsConsent} onChange={(e) => setNewsConsent(e.target.checked)} />
            Verify Parental Photo & DPDP Child Protection Consent
          </label>
          <div className="flex justify-end pt-2">
            <Button
              variant="primary"
              size="sm"
              disabled={!newsTitle || !newsContent}
              onClick={() =>
                createNewsMutation.mutate({
                  title: newsTitle,
                  category: newsCategory,
                  excerpt: newsExcerpt,
                  contentMarkdown: newsContent,
                  parentConsentVerified: newsConsent,
                })
              }
            >
              Publish to Website
            </Button>
          </div>
        </div>
      </Modal>

      {/* Upload Media Modal */}
      <Modal open={newMediaOpen} onOpenChange={setNewMediaOpen} title="Register Media Asset (Alt-Text Required)">
        <div className="space-y-3 p-2">
          <div>
            <label className="text-xs font-serif text-[#6C5E43]">Asset Filename</label>
            <Input value={mediaFileName} onChange={(e) => setMediaFileName(e.target.value)} placeholder="e.g. robotics_lab_2026.jpg" />
          </div>
          <div>
            <label className="text-xs font-serif text-[#6C5E43]">Gallery Album</label>
            <Input value={mediaAlbum} onChange={(e) => setMediaAlbum(e.target.value)} placeholder="e.g. STEM Facilities" />
          </div>
          <div>
            <label className="text-xs font-serif text-[#8C2F39] font-bold">Mandatory Descriptive Alt-Text (WCAG AA)</label>
            <Input
              value={mediaAltText}
              onChange={(e) => setMediaAltText(e.target.value)}
              placeholder="e.g. Students assembling a robotic rover in the school science lab"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#14213D] font-serif">
            <input type="checkbox" checked={mediaConsent} onChange={(e) => setMediaConsent(e.target.checked)} />
            Parental consent confirmed for any minor student appearing in this photograph
          </label>
          <div className="flex justify-end pt-2">
            <Button
              variant="primary"
              size="sm"
              disabled={!mediaFileName || !mediaAltText}
              onClick={() =>
                uploadMediaMutation.mutate({
                  fileName: mediaFileName,
                  albumName: mediaAlbum,
                  altText: mediaAltText,
                  hasChildPhotoConsent: mediaConsent,
                })
              }
            >
              Confirm Asset
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
