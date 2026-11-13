import { z } from 'zod';

export const NoticeAudienceEnum = z.enum([
  'all',
  'class',
  'section',
  'role',
  'individual',
]);
export type NoticeAudience = z.infer<typeof NoticeAudienceEnum>;

export const NoticePriorityEnum = z.enum(['normal', 'important', 'urgent']);
export type NoticePriority = z.infer<typeof NoticePriorityEnum>;

export const NoticePublishSchema = z.object({
  title: z.string().min(3),
  content: z.string().min(5),
  audienceType: NoticeAudienceEnum.default('all'),
  targetId: z.string().optional(),
  priority: NoticePriorityEnum.default('normal'),
  attachmentUrl: z.string().optional(),
});
export type NoticePublishInput = z.infer<typeof NoticePublishSchema>;

export const MessageSendSchema = z.object({
  recipientUserId: z.string().min(1),
  studentId: z.string().optional(),
  threadId: z.string().optional(),
  body: z.string().min(1),
});
export type MessageSendInput = z.infer<typeof MessageSendSchema>;

export const PtmSlotCreateSchema = z.object({
  teacherId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  meetingMode: z.enum(['in_person', 'video_link']).default('in_person'),
  notes: z.string().optional(),
});
export type PtmSlotCreateInput = z.infer<typeof PtmSlotCreateSchema>;

export const PtmSlotBookSchema = z.object({
  studentId: z.string().min(1),
  notes: z.string().optional(),
});
export type PtmSlotBookInput = z.infer<typeof PtmSlotBookSchema>;

export const EventCreateSchema = z.object({
  title: z.string().min(3),
  description: z.string().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  location: z.string().optional(),
  targetAudience: z.enum(['all', 'students', 'parents', 'staff']).default('all'),
  rsvpEnabled: z.boolean().default(true),
});
export type EventCreateInput = z.infer<typeof EventCreateSchema>;

export const EventRsvpSchema = z.object({
  status: z.enum(['attending', 'declined', 'tentative']),
  notes: z.string().optional(),
});
export type EventRsvpInput = z.infer<typeof EventRsvpSchema>;

