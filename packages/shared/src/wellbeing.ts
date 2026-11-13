import { z } from 'zod';

export const StudentConductCreateSchema = z.object({
  studentId: z.string().min(1),
  type: z.enum(['achievement', 'disciplinary']),
  title: z.string().min(3),
  description: z.string().min(5),
  severityOrLevel: z.string().min(2), // e.g. 'minor', 'major' or 'school', 'national'
  actionTaken: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type StudentConductCreate = z.infer<typeof StudentConductCreateSchema>;

