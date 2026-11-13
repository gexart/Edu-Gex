import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Calendar,
  MessageSquare,
  Users,
  Plus,
  Send,
  Eye,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Modal,
  Spinner,
  EmptyState,
} from '@edugex/ui';
import { api } from '../lib/api';

interface NoticeItem {
  id: string;
  title: string;
  content: string;
  audienceType: string;
  targetId?: string | null;
  priority: 'normal' | 'important' | 'urgent';
  attachmentUrl?: string | null;
  publishedAt: string;
  authorName: string;
  readCount: number;
}

interface EventItem {
  id: string;
  title: string;
  description?: string | null;
  startDate: string;
  endDate: string;
  location?: string | null;
  targetAudience: string;
  rsvpEnabled: boolean;
  myRsvp: 'attending' | 'declined' | 'tentative' | 'none';
}

interface PtmSlotItem {
  id: string;
  teacherId: string;
  date: string;
  startTime: string;
  endTime: string;
  studentId?: string | null;
  parentUserId?: string | null;
  status: 'open' | 'booked' | 'completed' | 'cancelled';
  meetingMode: string;
  notes?: string | null;
  teacherFirstName: string;
  teacherLastName: string;
}

interface MessageItem {
  id: string;
  threadId: string;
  senderUserId: string;
  recipientUserId: string;
  body: string;
  sentAt: string;
  isRead: boolean;
  senderName: string;
}

export function Communication() {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'notices' | 'events' | 'ptm' | 'messages'>('notices');

  // Notice Modal
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [noticePriority, setNoticePriority] = useState<'normal' | 'important' | 'urgent'>('normal');
  const [noticeAudience, setNoticeAudience] = useState<'all' | 'class' | 'section' | 'role' | 'individual'>('all');

  // Event Modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [eventStartDate, setEventStartDate] = useState('2026-12-01');
  const [eventEndDate, setEventEndDate] = useState('2026-12-01');
  const [eventLocation, setEventLocation] = useState('Main Auditorium');

  // Message composer
  const [chatMessage, setChatMessage] = useState('');

  // Queries
  const { data: noticesList = [], isLoading: noticesLoading } = useQuery({
    queryKey: ['notices'],
    queryFn: () => api.get<NoticeItem[]>('/api/comms/notices'),
    enabled: activeTab === 'notices',
  });

  const { data: eventsList = [], isLoading: eventsLoading } = useQuery({
    queryKey: ['events'],
    queryFn: () => api.get<EventItem[]>('/api/comms/events'),
    enabled: activeTab === 'events',
  });

  const { data: ptmSlots = [] } = useQuery({
    queryKey: ['ptm-slots'],
    queryFn: () => api.get<PtmSlotItem[]>('/api/comms/ptm'),
    enabled: activeTab === 'ptm',
  });

  const { data: messagesList = [] } = useQuery({
    queryKey: ['messages'],
    queryFn: () => api.get<MessageItem[]>('/api/comms/messages'),
    enabled: activeTab === 'messages',
  });

  // Mutations
  const publishNoticeMutation = useMutation({
    mutationFn: () =>
      api.post('/api/comms/notices', {
        title: noticeTitle,
        content: noticeContent,
        audienceType: noticeAudience,
        priority: noticePriority,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      setNoticeModalOpen(false);
      setNoticeTitle('');
      setNoticeContent('');
    },
  });

  const createEventMutation = useMutation({
    mutationFn: () =>
      api.post('/api/comms/events', {
        title: eventTitle,
        description: eventDescription,
        startDate: eventStartDate,
        endDate: eventEndDate,
        location: eventLocation,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setEventModalOpen(false);
      setEventTitle('');
      setEventDescription('');
    },
  });

  const rsvpMutation = useMutation({
    mutationFn: ({ eventId, status }: { eventId: string; status: 'attending' | 'declined' }) =>
      api.post(`/api/comms/events/${eventId}/rsvp`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });

  const bookPtmMutation = useMutation({
    mutationFn: (slotId: string) =>
      api.post(`/api/comms/ptm/${slotId}/book`, { studentId: 'stu_0001' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ptm-slots'] });
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: () =>
      api.post('/api/comms/messages', {
        recipientUserId: 'usr_teacher_01',
        studentId: 'stu_0001',
        body: chatMessage,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      setChatMessage('');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Communication & Circulars"
        description="Targeted circular notices, school event calendar, parent-teacher meetings, and messaging threads."
        actions={
          <div className="flex gap-2">
            {activeTab === 'notices' && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-4 h-4" strokeWidth={1.5} />}
                onClick={() => setNoticeModalOpen(true)}
              >
                Publish Notice
              </Button>
            )}
            {activeTab === 'events' && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-4 h-4" strokeWidth={1.5} />}
                onClick={() => setEventModalOpen(true)}
              >
                Create Event
              </Button>
            )}
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--hairline)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('notices')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'notices'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Bell className="w-4 h-4" strokeWidth={1.5} />
          Notice Board ({noticesList.length})
        </button>
        <button
          onClick={() => setActiveTab('events')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'events'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Calendar className="w-4 h-4" strokeWidth={1.5} />
          School Events & RSVP
        </button>
        <button
          onClick={() => setActiveTab('ptm')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'ptm'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Users className="w-4 h-4" strokeWidth={1.5} />
          Parent-Teacher Meetings (PTM)
        </button>
        <button
          onClick={() => setActiveTab('messages')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'messages'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <MessageSquare className="w-4 h-4" strokeWidth={1.5} />
          Messaging
        </button>
      </div>

      {/* TAB 1: NOTICES */}
      {activeTab === 'notices' && (
        <div className="space-y-4">
          {noticesLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading circular notices…" />
            </div>
          ) : noticesList.length === 0 ? (
            <EmptyState title="No notices" description="No active notices or circulars published." />
          ) : (
            <div className="space-y-3">
              {noticesList.map((n) => (
                <div key={n.id} className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 text-[10px] font-mono uppercase font-bold rounded border ${
                        n.priority === 'urgent'
                          ? 'bg-[var(--oxblood)]/10 text-[var(--oxblood)] border-[var(--oxblood)]/30'
                          : n.priority === 'important'
                          ? 'bg-[var(--brass)]/10 text-[var(--brass)] border-[var(--brass)]/30'
                          : 'bg-[var(--paper)] text-[var(--muted-ink)] border-[var(--hairline)]'
                      }`}>
                        {n.priority}
                      </span>
                      <h4 className="font-semibold text-base text-[var(--ink)]">{n.title}</h4>
                    </div>
                    <div className="text-xs text-[var(--muted-ink)] font-mono flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5" />
                      <span>{n.readCount} Reads</span>
                    </div>
                  </div>

                  <p className="text-sm text-[var(--ink)]/90 leading-relaxed">{n.content}</p>

                  <div className="pt-2 border-t border-[var(--hairline)] flex items-center justify-between text-xs font-mono text-[var(--muted-ink)]">
                    <div>Audience: <span className="capitalize font-semibold text-[var(--ink)]">{n.audienceType}</span></div>
                    <div>Issued by {n.authorName} on {new Date(n.publishedAt).toLocaleDateString('en-IN')}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: EVENTS & RSVP */}
      {activeTab === 'events' && (
        <div className="space-y-4">
          {eventsLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading event calendar…" />
            </div>
          ) : eventsList.length === 0 ? (
            <EmptyState title="No events" description="No upcoming calendar events scheduled." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {eventsList.map((ev) => (
                <div key={ev.id} className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-mono uppercase text-[var(--brass)] font-semibold">
                        {new Date(ev.startDate).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                      <h4 className="font-semibold text-base text-[var(--ink)] mt-0.5">{ev.title}</h4>
                    </div>
                    {ev.location && (
                      <span className="text-xs font-mono text-[var(--muted-ink)]">{ev.location}</span>
                    )}
                  </div>

                  <p className="text-xs text-[var(--muted-ink)]">{ev.description}</p>

                  <div className="pt-2 border-t border-[var(--hairline)] flex items-center justify-between">
                    <span className="text-xs text-[var(--muted-ink)] font-mono">
                      Your RSVP: <strong className="capitalize text-[var(--ink)]">{ev.myRsvp}</strong>
                    </span>
                    <div className="flex gap-1.5">
                      <Button
                        variant={ev.myRsvp === 'attending' ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => rsvpMutation.mutate({ eventId: ev.id, status: 'attending' })}
                      >
                        Attending
                      </Button>
                      <Button
                        variant={ev.myRsvp === 'declined' ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => rsvpMutation.mutate({ eventId: ev.id, status: 'declined' })}
                      >
                        Decline
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PTM (PARENT TEACHER MEETING) */}
      {activeTab === 'ptm' && (
        <div className="space-y-4">
          <div className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded flex items-center justify-between">
            <span className="text-xs uppercase font-mono text-[var(--muted-ink)]">
              Scheduled Parent-Teacher Meeting Conference Slots
            </span>
            <span className="text-xs font-mono text-[var(--forest)] font-semibold">
              {ptmSlots.filter((s) => s.status === 'open').length} Slots Open for Booking
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ptmSlots.map((slot) => (
              <div key={slot.id} className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-mono uppercase text-[var(--brass)] font-semibold">
                      {slot.date} • {slot.startTime} - {slot.endTime}
                    </div>
                    <h4 className="font-semibold text-base text-[var(--ink)] mt-0.5">
                      Meeting with {slot.teacherFirstName} {slot.teacherLastName}
                    </h4>
                  </div>
                  <span className={`px-2 py-0.5 text-xs font-mono uppercase rounded border ${
                    slot.status === 'open'
                      ? 'bg-[var(--forest)]/10 text-[var(--forest)] border-[var(--forest)]/30 font-bold'
                      : 'bg-[var(--paper)] text-[var(--muted-ink)] border-[var(--hairline)]'
                  }`}>
                    {slot.status}
                  </span>
                </div>

                <p className="text-xs text-[var(--muted-ink)]">
                  Mode: <span className="font-semibold capitalize text-[var(--ink)]">{slot.meetingMode.replace('_', ' ')}</span>
                  {slot.notes && ` • ${slot.notes}`}
                </p>

                <div className="pt-2 border-t border-[var(--hairline)] flex items-center justify-end">
                  {slot.status === 'open' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      loading={bookPtmMutation.isPending}
                      onClick={() => bookPtmMutation.mutate(slot.id)}
                    >
                      Book PTM Slot
                    </Button>
                  ) : (
                    <span className="text-xs text-[var(--muted-ink)] font-mono">Booked by Parent</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: MESSAGING */}
      {activeTab === 'messages' && (
        <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
          <div className="p-3 bg-[var(--paper)] border-b border-[var(--hairline)] text-xs font-mono uppercase font-semibold text-[var(--ink)]">
            Parent-Teacher Moderated Messaging Channel
          </div>
          <div className="p-4 space-y-3 max-h-80 overflow-y-auto">
            {messagesList.length === 0 ? (
              <p className="text-xs text-center text-[var(--muted-ink)] py-6">No recent messages in this channel.</p>
            ) : (
              messagesList.map((msg) => (
                <div key={msg.id} className="p-3 bg-[var(--paper)] rounded border border-[var(--hairline)] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--ink)]">{msg.senderName}</span>
                    <span className="font-mono text-[10px] text-[var(--muted-ink)]">
                      {new Date(msg.sentAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink)] leading-relaxed">{msg.body}</p>
                </div>
              ))
            )}
          </div>
          <div className="p-3 border-t border-[var(--hairline)] flex gap-2">
            <input
              type="text"
              placeholder="Type message to class teacher or parent..."
              value={chatMessage}
              onChange={(e) => setChatMessage(e.target.value)}
              className="flex-1 h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded focus:outline-none"
            />
            <Button
              variant="primary"
              size="sm"
              icon={<Send className="w-4 h-4" strokeWidth={1.5} />}
              loading={sendMessageMutation.isPending}
              onClick={() => sendMessageMutation.mutate()}
            >
              Send
            </Button>
          </div>
        </div>
      )}

      {/* Publish Notice Modal */}
      <Modal open={noticeModalOpen} onOpenChange={setNoticeModalOpen} title="Publish Official Circular">
        <div className="space-y-4">
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Notice Headline</label>
            <input
              type="text"
              placeholder="e.g. Annual Sports Meet Schedule"
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Target Audience</label>
              <select
                value={noticeAudience}
                onChange={(e) => setNoticeAudience(e.target.value as 'all' | 'class' | 'section' | 'role' | 'individual')}
                className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded capitalize"
              >
                <option value="all">Whole School</option>
                <option value="class">Class 10 Only</option>
                <option value="role">Faculty & Staff</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Priority Level</label>
              <select
                value={noticePriority}
                onChange={(e) => setNoticePriority(e.target.value as 'normal' | 'important' | 'urgent')}
                className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded capitalize"
              >
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Full Circular Notice Content</label>
            <textarea
              rows={4}
              placeholder="Draft institutional announcement..."
              value={noticeContent}
              onChange={(e) => setNoticeContent(e.target.value)}
              className="w-full p-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setNoticeModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={publishNoticeMutation.isPending} onClick={() => publishNoticeMutation.mutate()}>
              Publish Notice
            </Button>
          </div>
        </div>
      </Modal>

      {/* Create Event Modal */}
      <Modal open={eventModalOpen} onOpenChange={setEventModalOpen} title="Create School Event">
        <div className="space-y-4">
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Event Title</label>
            <input
              type="text"
              placeholder="e.g. Science Exhibition 2026"
              value={eventTitle}
              onChange={(e) => setEventTitle(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Start Date</label>
              <input
                type="date"
                value={eventStartDate}
                onChange={(e) => setEventStartDate(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">End Date</label>
              <input
                type="date"
                value={eventEndDate}
                onChange={(e) => setEventEndDate(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Venue / Location</label>
            <input
              type="text"
              value={eventLocation}
              onChange={(e) => setEventLocation(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Event Summary</label>
            <textarea
              rows={3}
              placeholder="Description of activities and schedule..."
              value={eventDescription}
              onChange={(e) => setEventDescription(e.target.value)}
              className="w-full p-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setEventModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={createEventMutation.isPending} onClick={() => createEventMutation.mutate()}>
              Add Event
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
