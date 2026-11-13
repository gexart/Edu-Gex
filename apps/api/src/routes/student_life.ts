import { Hono } from 'hono';
import { eq, and, desc } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  coCurricularAchievements,
  studentPortfolios,
  houses,
} from '../db/schema.ts';
import { requireAuth } from '../middleware/auth.ts';
import { generateRandomHex } from '../auth/crypto.ts';
import type { AppEnv } from '../types.ts';

export const studentLifeRouter = new Hono<AppEnv>();

studentLifeRouter.use('*', requireAuth());

/**
 * GET /api/student-life/achievements
 */
studentLifeRouter.get('/achievements', async (c) => {
  const schoolId = c.get('schoolId');
  const studentId = c.req.query('studentId');
  const db = drizzle(c.env.DB);

  let query = db.select().from(coCurricularAchievements).where(eq(coCurricularAchievements.schoolId, schoolId));
  if (studentId) {
    query = db
      .select()
      .from(coCurricularAchievements)
      .where(and(eq(coCurricularAchievements.schoolId, schoolId), eq(coCurricularAchievements.studentId, studentId)));
  }

  const list = await query.orderBy(desc(coCurricularAchievements.eventDate)).limit(50).all();
  return c.json(list);
});

/**
 * POST /api/student-life/achievements
 */
studentLifeRouter.post('/achievements', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{
    studentId: string;
    activityType: 'club' | 'sports' | 'competition' | 'house';
    title: string;
    achievement: 'first_place' | 'second_place' | 'third_place' | 'participated' | 'special_mention';
    eventDate: string;
    certificateNo?: string;
  }>();

  const id = `ach_${generateRandomHex(8)}`;
  const certNo = body.certificateNo || `CERT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  await db.insert(coCurricularAchievements).values({
    id,
    schoolId,
    studentId: body.studentId,
    activityType: body.activityType,
    title: body.title,
    achievement: body.achievement,
    eventDate: body.eventDate,
    certificateNo: certNo,
    verificationCode: generateRandomHex(6).toUpperCase(),
    awardedByStaffId: userId,
    createdAt: new Date().toISOString(),
  });

  return c.json({ success: true, achievementId: id, certificateNo: certNo });
});

/**
 * GET /api/student-life/houses
 * House points tally and standings
 */
studentLifeRouter.get('/houses', async (c) => {
  const schoolId = c.get('schoolId');
  const db = drizzle(c.env.DB);

  const housesList = await db.select().from(houses).where(eq(houses.schoolId, schoolId)).all();

  // Simulated house points distribution for demo
  const standings = housesList.map((h, idx) => ({
    id: h.id,
    name: h.name,
    color: h.color || ['#14213D', '#2F6B4F', '#A8771E', '#8C2F39'][idx % 4],
    points: 850 - idx * 45,
    rank: idx + 1,
  }));

  return c.json(standings);
});

/**
 * POST /api/student-life/portfolio/:portfolioId/endorse
 * Teacher endorsement of student portfolio work
 */
studentLifeRouter.post('/portfolio/:portfolioId/endorse', async (c) => {
  const schoolId = c.get('schoolId');
  const userId = c.get('userId');
  const portfolioId = c.req.param('portfolioId');
  const db = drizzle(c.env.DB);

  const body = await c.req.json<{ endorsement: string }>();

  await db
    .update(studentPortfolios)
    .set({
      teacherEndorsement: body.endorsement,
      endorsedByStaffId: userId,
      endorsedAt: new Date().toISOString(),
    })
    .where(and(eq(studentPortfolios.schoolId, schoolId), eq(studentPortfolios.id, portfolioId)));

  return c.json({ success: true, message: 'Portfolio work endorsed' });
});
