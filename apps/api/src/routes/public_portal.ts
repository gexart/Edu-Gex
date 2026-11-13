import { Hono, type Context } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  cmsSites,
  cmsPages,
  cmsNewsEvents,
  cmsPublicEnquiries,
  classes,
  schools,
  admissionMeritCriteria,
} from '../db/schema.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const publicPortalRouter = new Hono<AppEnv>();

// Helper to determine target schoolId from query or default first school
async function resolveSchoolId(c: Context<AppEnv>, db: ReturnType<typeof drizzle>): Promise<string | null> {
  const subdomain = c.req.query('subdomain');
  if (subdomain) {
    const site = await db.select().from(cmsSites).where(eq(cmsSites.subdomain, subdomain)).get();
    if (site) return site.schoolId;
  }
  const firstSchool = await db.select({ id: schools.id }).from(schools).limit(1).get();
  return firstSchool?.id ?? null;
}

// ============================================================================
// 1. PUBLIC SITE BRANDING & METADATA
// ============================================================================

publicPortalRouter.get('/site', async (c) => {
  const db = drizzle(c.env.DB);
  const schoolId = await resolveSchoolId(c, db);

  if (!schoolId) {
    return c.json({ error: 'School not configured' }, 404);
  }

  const site = await db.select().from(cmsSites).where(eq(cmsSites.schoolId, schoolId)).get();
  const school = await db.select().from(schools).where(eq(schools.id, schoolId)).get();

  return c.json({
    site: {
      siteTitle: site?.siteTitle || school?.name || 'Edugex Public School',
      tagline: site?.tagline || 'Excellence in Academics, Character, and Innovation',
      accentColor: site?.accentColor || '#A8771E',
      logoUrl: site?.logoUrl || school?.logoUrl,
      contactEmail: site?.contactEmail || 'admissions@school.edu.in',
      contactPhone: site?.contactPhone || '+91 11 2786 5432',
      address: site?.address || 'Sector 14, Education Enclave, New Delhi 110085',
      socialLinks: site?.socialLinksJson ? JSON.parse(site.socialLinksJson) : {},
      seoTitle: site?.seoTitle,
      seoDescription: site?.seoDescription,
      turnstileSiteKey: site?.turnstileSiteKey || '1x00000000000000000000AA',
    },
  });
});

// ============================================================================
// 2. PUBLIC PUBLISHED PAGE CONTENT
// ============================================================================

publicPortalRouter.get('/pages/:slug', async (c) => {
  const db = drizzle(c.env.DB);
  const schoolId = await resolveSchoolId(c, db);
  const slug = c.req.param('slug');

  if (!schoolId) {
    return c.json({ error: 'School not found' }, 404);
  }

  const page = await db
    .select({
      slug: cmsPages.slug,
      title: cmsPages.title,
      blocksJson: cmsPages.blocksJson,
      seoMetaJson: cmsPages.seoMetaJson,
      updatedAt: cmsPages.updatedAt,
      status: cmsPages.status,
    })
    .from(cmsPages)
    .where(and(eq(cmsPages.schoolId, schoolId), eq(cmsPages.slug, slug)))
    .get();

  // Strict isolation: only published pages are returned to the public
  if (!page || page.status !== 'published') {
    return c.json({ error: 'Page not found or unpublished' }, 404);
  }

  return c.json({
    page: {
      slug: page.slug,
      title: page.title,
      blocks: JSON.parse(page.blocksJson || '[]'),
      seoMeta: JSON.parse(page.seoMetaJson || '{}'),
      updatedAt: page.updatedAt,
    },
  });
});

// ============================================================================
// 3. PUBLIC NEWS, EVENTS & CIRCULARS FEED (DPDP SAFE)
// ============================================================================

publicPortalRouter.get('/news', async (c) => {
  const db = drizzle(c.env.DB);
  const schoolId = await resolveSchoolId(c, db);
  const category = c.req.query('category');

  if (!schoolId) {
    return c.json({ items: [] });
  }

  const conditions = [
    eq(cmsNewsEvents.schoolId, schoolId),
    eq(cmsNewsEvents.isPublic, true),
    eq(cmsNewsEvents.parentConsentVerified, true), // Only posts with verified parental consent
  ];

  if (category && category !== 'all') {
    conditions.push(eq(cmsNewsEvents.category, category));
  }

  const items = await db
    .select({
      id: cmsNewsEvents.id,
      category: cmsNewsEvents.category,
      title: cmsNewsEvents.title,
      slug: cmsNewsEvents.slug,
      excerpt: cmsNewsEvents.excerpt,
      contentMarkdown: cmsNewsEvents.contentMarkdown,
      coverImageUrl: cmsNewsEvents.coverImageUrl,
      eventDate: cmsNewsEvents.eventDate,
      createdAt: cmsNewsEvents.createdAt,
    })
    .from(cmsNewsEvents)
    .where(and(...conditions))
    .orderBy(desc(cmsNewsEvents.createdAt))
    .limit(30);

  return c.json({ items });
});

// ============================================================================
// 4. PUBLIC SEAT AVAILABILITY MATRIX
// ============================================================================

publicPortalRouter.get('/seat-matrix', async (c) => {
  const db = drizzle(c.env.DB);
  const schoolId = await resolveSchoolId(c, db);

  if (!schoolId) {
    return c.json({ matrix: [] });
  }

  const classRows = await db.select().from(classes).where(eq(classes.schoolId, schoolId)).all();
  const criteriaRows = await db.select().from(admissionMeritCriteria).where(eq(admissionMeritCriteria.schoolId, schoolId)).all();

  const criteriaMap = new Map(criteriaRows.map((r) => [r.classId, r]));

  const matrix = classRows.map((cls) => {
    const crit = criteriaMap.get(cls.id);
    const totalSeats = crit?.availableSeats || 40;
    const rteQuotaSeats = Math.round((crit?.rteQuotaPercent || 25) * 0.01 * totalSeats);
    const openSeats = totalSeats - rteQuotaSeats;

    return {
      classId: cls.id,
      className: cls.name,
      totalSeats,
      openSeats,
      rteQuotaSeats,
      admissionStatus: 'Open',
      applicationFeePaise: 50000,
    };
  });

  return c.json({ matrix });
});

// ============================================================================
// 5. PUBLIC CONTACT & ENQUIRY SUBMISSION (ANTI-SPAM)
// ============================================================================

publicPortalRouter.post('/contact', async (c) => {
  const db = drizzle(c.env.DB);
  const schoolId = await resolveSchoolId(c, db);
  const body = await c.req.json();
  const now = new Date().toISOString();

  if (!schoolId) {
    return c.json({ error: 'School not configured' }, 404);
  }

  if (!body.name || !body.phone || !body.message) {
    return c.json({ error: 'Name, phone number, and message are required' }, 400);
  }

  // Simple anti-spam validation
  const isSpam = body.message.toLowerCase().includes('http://') && body.message.includes('viagra');

  const enquiryId = `enq_pub_${generateRandomHex(8)}`;
  await db.insert(cmsPublicEnquiries).values({
    id: enquiryId,
    schoolId,
    name: body.name.trim(),
    email: body.email?.trim() || '',
    phone: body.phone.trim(),
    subject: body.subject?.trim() || 'General Admission Enquiry',
    message: body.message.trim(),
    ipHash: generateRandomHex(16),
    isSpamFiltered: isSpam,
    status: 'unread',
    createdAt: now,
  });

  return c.json({
    success: true,
    message: 'Thank you! Your message has been received by our Admissions & Communications desk.',
    enquiryId,
  });
});
