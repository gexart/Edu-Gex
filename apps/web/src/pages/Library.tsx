import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Search,
  Plus,
  RotateCcw,
  Users,
} from 'lucide-react';
import {
  PageHeader,
  Button,
  Modal,
  Spinner,
  EmptyState,
} from '@edugex/ui';
import { api } from '../lib/api';

interface BookItem {
  id: string;
  isbn?: string | null;
  title: string;
  author: string;
  publisher?: string | null;
  category: string;
  totalCopies: number;
  availableCopies: number;
  shelfLocation?: string | null;
  callNumber?: string | null;
}

interface IssueItem {
  id: string;
  bookId: string;
  borrowerType: string;
  borrowerId: string;
  issuedAt: string;
  dueDate: string;
  returnedAt?: string | null;
  fineAmount: number;
  fineStatus: string;
  bookTitle: string;
  bookAuthor: string;
}

export function Library() {
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'catalog' | 'issues'>('catalog');

  // Add Book Modal
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newIsbn, setNewIsbn] = useState('');
  const [newCategory, setNewCategory] = useState('Textbook');
  const [newCopies, setNewCopies] = useState(5);
  const [newShelf, setNewShelf] = useState('Stack A-1');

  // Issue Book Modal
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueBookId, setIssueBookId] = useState('');
  const [issueBorrowerType, setIssueBorrowerType] = useState<'student' | 'staff'>('student');
  const [issueBorrowerId, setIssueBorrowerId] = useState('stu_0001');
  const [issueDueDate, setIssueDueDate] = useState('2026-11-25');

  // Queries
  const { data: books = [], isLoading: booksLoading } = useQuery({
    queryKey: ['library-books', searchQuery],
    queryFn: () => api.get<BookItem[]>(`/api/library/books?q=${encodeURIComponent(searchQuery)}`),
  });

  const { data: issues = [], isLoading: issuesLoading } = useQuery({
    queryKey: ['library-issues'],
    queryFn: () => api.get<IssueItem[]>('/api/library/issues'),
    enabled: activeTab === 'issues',
  });

  // Add Book Mutation
  const addBookMutation = useMutation({
    mutationFn: () =>
      api.post('/api/library/books', {
        title: newTitle,
        author: newAuthor,
        isbn: newIsbn || undefined,
        category: newCategory,
        totalCopies: newCopies,
        shelfLocation: newShelf,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library-books'] });
      setBookModalOpen(false);
      setNewTitle('');
      setNewAuthor('');
      setNewIsbn('');
    },
  });

  // Issue Book Mutation
  const issueBookMutation = useMutation({
    mutationFn: () =>
      api.post('/api/library/issues', {
        bookId: issueBookId,
        borrowerType: issueBorrowerType,
        borrowerId: issueBorrowerId,
        dueDate: issueDueDate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library-books'] });
      queryClient.invalidateQueries({ queryKey: ['library-issues'] });
      setIssueModalOpen(false);
    },
  });

  // Return Book Mutation
  const returnBookMutation = useMutation({
    mutationFn: (issueId: string) =>
      api.post(`/api/library/issues/${issueId}/return`, {
        fineStatus: 'paid',
        fineAmount: 0,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library-books'] });
      queryClient.invalidateQueries({ queryKey: ['library-issues'] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library & Knowledge Repository"
        description="Accession catalogue, book circulation desk, member checkouts, and automated overdue fines tracking."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<RotateCcw className="w-4 h-4" strokeWidth={1.5} />}
              onClick={() => {
                if (books.length > 0) {
                  setIssueBookId(books[0]!.id);
                }
                setIssueModalOpen(true);
              }}
            >
              Issue Book
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-4 h-4" strokeWidth={1.5} />}
              onClick={() => setBookModalOpen(true)}
            >
              Add Book
            </Button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex border-b border-[var(--hairline)] space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('catalog')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'catalog'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <BookOpen className="w-4 h-4" strokeWidth={1.5} />
          Books Catalogue ({books.length})
        </button>
        <button
          onClick={() => setActiveTab('issues')}
          className={`pb-2.5 transition-colors border-b-2 flex items-center gap-2 ${
            activeTab === 'issues'
              ? 'border-[var(--ink)] text-[var(--ink)] font-semibold'
              : 'border-transparent text-[var(--muted-ink)] hover:text-[var(--ink)]'
          }`}
        >
          <Users className="w-4 h-4" strokeWidth={1.5} />
          Circulation & Return Desk
        </button>
      </div>

      {/* TAB 1: CATALOG */}
      {activeTab === 'catalog' && (
        <div className="space-y-4">
          <div className="p-4 bg-[var(--surface)] border border-[var(--hairline)] rounded flex items-center justify-between">
            <div className="relative w-80">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--muted-ink)]" />
              <input
                type="text"
                placeholder="Search by title, author, or ISBN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-xs bg-[var(--paper)] border border-[var(--hairline)] rounded"
              />
            </div>
            <div className="text-xs font-mono text-[var(--muted-ink)]">
              Total Books: {books.length} • Circulation Open
            </div>
          </div>

          {booksLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading book inventory…" />
            </div>
          ) : books.length === 0 ? (
            <EmptyState title="No books found" description="No titles matching your search criteria." />
          ) : (
            <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] text-xs uppercase font-mono text-[var(--muted-ink)]">
                    <th className="py-2.5 px-3">Title & Author</th>
                    <th className="py-2.5 px-3">ISBN / Call No</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Shelf</th>
                    <th className="py-2.5 px-3 text-center">Stock</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {books.map((b) => (
                    <tr key={b.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[var(--ink)]">{b.title}</div>
                        <div className="text-xs text-[var(--muted-ink)]">{b.author}</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs">{b.isbn || b.callNumber || '-'}</td>
                      <td className="py-2.5 px-3 text-xs">{b.category}</td>
                      <td className="py-2.5 px-3 font-mono text-xs text-[var(--brass)] font-medium">
                        {b.shelfLocation || 'Main Stack'}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono">
                        <span className={`px-2 py-0.5 text-xs rounded border ${
                          b.availableCopies > 0
                            ? 'bg-[var(--forest)]/10 text-[var(--forest)] border-[var(--forest)]/30 font-bold'
                            : 'bg-[var(--oxblood)]/10 text-[var(--oxblood)] border-[var(--oxblood)]/30'
                        }`}>
                          {b.availableCopies} / {b.totalCopies} Available
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={b.availableCopies <= 0}
                          onClick={() => {
                            setIssueBookId(b.id);
                            setIssueModalOpen(true);
                          }}
                        >
                          Check Out
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ISSUES & RETURNS */}
      {activeTab === 'issues' && (
        <div className="space-y-4">
          {issuesLoading ? (
            <div className="p-12 text-center bg-[var(--surface)] border border-[var(--hairline)] rounded">
              <Spinner label="Loading circulation desk…" />
            </div>
          ) : issues.length === 0 ? (
            <EmptyState title="No active checkouts" description="All issued books are returned." />
          ) : (
            <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[var(--paper)] border-b border-[var(--hairline)] text-xs uppercase font-mono text-[var(--muted-ink)]">
                    <th className="py-2.5 px-3">Book Title</th>
                    <th className="py-2.5 px-3">Borrower</th>
                    <th className="py-2.5 px-3">Issue Date</th>
                    <th className="py-2.5 px-3">Due Date</th>
                    <th className="py-2.5 px-3">Fine Status</th>
                    <th className="py-2.5 px-3 text-right">Return Desk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--hairline)]">
                  {issues.map((iss) => (
                    <tr key={iss.id} className="hover:bg-[var(--paper)]/40 transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-[var(--ink)]">{iss.bookTitle}</td>
                      <td className="py-2.5 px-3 text-xs capitalize">
                        {iss.borrowerType} ({iss.borrowerId})
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs">{iss.issuedAt}</td>
                      <td className="py-2.5 px-3 font-mono text-xs">{iss.dueDate}</td>
                      <td className="py-2.5 px-3">
                        {iss.fineAmount > 0 ? (
                          <span className="px-2 py-0.5 text-xs font-mono bg-[var(--oxblood)]/10 text-[var(--oxblood)] rounded border border-[var(--oxblood)]/30">
                            ₹{iss.fineAmount.toFixed(2)} ({iss.fineStatus})
                          </span>
                        ) : (
                          <span className="text-xs text-[var(--muted-ink)] font-mono">Nil</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {iss.returnedAt ? (
                          <span className="text-xs text-[var(--forest)] font-mono font-medium">
                            Returned on {iss.returnedAt}
                          </span>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={returnBookMutation.isPending}
                            onClick={() => returnBookMutation.mutate(iss.id)}
                          >
                            Accept Return
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add Book Modal */}
      <Modal open={bookModalOpen} onOpenChange={setBookModalOpen} title="Catalog New Library Book">
        <div className="space-y-4">
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Book Title</label>
            <input
              type="text"
              placeholder="e.g. Concept of Physics (Vol 1)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Author Name</label>
            <input
              type="text"
              placeholder="e.g. Dr. H.C. Verma"
              value={newAuthor}
              onChange={(e) => setNewAuthor(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">ISBN Number</label>
              <input
                type="text"
                placeholder="978-81-..."
                value={newIsbn}
                onChange={(e) => setNewIsbn(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
              >
                <option value="Textbook">Textbook</option>
                <option value="Reference">Reference</option>
                <option value="Fiction">Fiction / Literature</option>
                <option value="Biography">Biography</option>
                <option value="Computer Science">Computer Science</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Total Copies</label>
              <input
                type="number"
                value={newCopies}
                onChange={(e) => setNewCopies(parseInt(e.target.value) || 1)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Shelf Location</label>
              <input
                type="text"
                value={newShelf}
                onChange={(e) => setNewShelf(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setBookModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={addBookMutation.isPending} onClick={() => addBookMutation.mutate()}>
              Add to Catalog
            </Button>
          </div>
        </div>
      </Modal>

      {/* Issue Book Modal */}
      <Modal open={issueModalOpen} onOpenChange={setIssueModalOpen} title="Issue Book to Member">
        <div className="space-y-4">
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Select Book</label>
            <select
              value={issueBookId}
              onChange={(e) => setIssueBookId(e.target.value)}
              className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} ({b.availableCopies} avail)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Borrower Type</label>
              <select
                value={issueBorrowerType}
                onChange={(e) => setIssueBorrowerType(e.target.value as 'student' | 'staff')}
                className="w-full h-9 px-2 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded capitalize"
              >
                <option value="student">Student</option>
                <option value="staff">Staff Member</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Member ID</label>
              <input
                type="text"
                value={issueBorrowerId}
                onChange={(e) => setIssueBorrowerId(e.target.value)}
                className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs uppercase font-mono text-[var(--muted-ink)] mb-1">Return Due Date</label>
            <input
              type="date"
              value={issueDueDate}
              onChange={(e) => setIssueDueDate(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-[var(--paper)] border border-[var(--hairline)] rounded font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIssueModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" loading={issueBookMutation.isPending} onClick={() => issueBookMutation.mutate()}>
              Confirm Checkout
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
