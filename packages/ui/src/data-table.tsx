import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, Columns3 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DropdownMenu } from './overlays';
import { Button, cn, EmptyState, Skeleton } from './primitives';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  width?: number;
  /** Hidden by default (user can enable via column controls). */
  hidden?: boolean;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
}

export interface DataTableProps<T> {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  /** Called when the user scrolls near the end (infinite keyset paging). */
  onEndReached?: () => void;
  hasMore?: boolean;
  onRowClick?: (row: T) => void;
  empty?: ReactNode;
  height?: number;
  sort?: { key: string; dir: 'asc' | 'desc' };
  onSortChange?: (s: { key: string; dir: 'asc' | 'desc' }) => void;
  storageKey?: string;
  selectable?: boolean;
  selected?: Set<string>;
  onSelectedChange?: (s: Set<string>) => void;
}

const ROW_H = 44;

/**
 * Virtualized table: renders only visible rows, so 50k-row lists stay smooth. Works with
 * keyset paging through `onEndReached`. Column visibility persists per user in localStorage.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading,
  onEndReached,
  hasMore,
  onRowClick,
  empty,
  height = 560,
  sort,
  onSortChange,
  storageKey,
  selectable,
  selected,
  onSelectedChange,
}: DataTableProps<T>) {
  const parentRef = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<Set<string>>(() => {
    try {
      const saved = storageKey ? localStorage.getItem(`dt:${storageKey}`) : null;
      if (saved) return new Set(JSON.parse(saved) as string[]);
    } catch {
      /* storage unavailable */
    }
    return new Set(columns.filter((c) => c.hidden).map((c) => c.key));
  });
  useEffect(() => {
    try {
      if (storageKey) localStorage.setItem(`dt:${storageKey}`, JSON.stringify([...hidden]));
    } catch {
      /* ignore */
    }
  }, [hidden, storageKey]);

  const visible = useMemo(() => columns.filter((c) => !hidden.has(c.key)), [columns, hidden]);
  const v = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_H,
    overscan: 12,
  });
  const items = v.getVirtualItems();
  const last = items[items.length - 1];
  useEffect(() => {
    if (last && hasMore && !loading && last.index >= rows.length - 10) onEndReached?.();
  }, [last, hasMore, loading, rows.length, onEndReached]);

  const template = [
    selectable ? '40px' : null,
    ...visible.map((c) => (c.width ? `${c.width}px` : 'minmax(120px,1fr)')),
  ]
    .filter(Boolean)
    .join(' ');
  const allSelected = selectable && rows.length > 0 && rows.every((r) => selected?.has(rowKey(r)));

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
      <div className="flex items-center justify-end border-b border-border px-3 py-2">
        <DropdownMenu
          trigger={
            <Button
              variant="ghost"
              size="sm"
              icon={<Columns3 className="h-4 w-4" />}
              aria-label="Choose columns"
            >
              Columns
            </Button>
          }
          items={columns.map((c) => ({
            label: `${hidden.has(c.key) ? '○' : '●'} ${c.header}`,
            onSelect: () =>
              setHidden((h) => {
                const n = new Set(h);
                if (n.has(c.key)) n.delete(c.key);
                else n.add(c.key);
                return n;
              }),
          }))}
        />
      </div>
      <div
        ref={parentRef}
        role="table"
        aria-rowcount={rows.length}
        className="overflow-auto"
        style={{ height: rows.length || loading ? height : undefined }}
      >
        <div
          role="row"
          className="sticky top-0 z-10 grid min-w-max border-b border-border bg-surface-2 text-xs font-semibold uppercase tracking-wide text-muted"
          style={{ gridTemplateColumns: template }}
        >
          {selectable && (
            <div role="columnheader" className="flex items-center px-3 py-2.5">
              <input
                type="checkbox"
                aria-label="Select all"
                checked={Boolean(allSelected)}
                onChange={(e) =>
                  onSelectedChange?.(e.target.checked ? new Set(rows.map(rowKey)) : new Set())
                }
              />
            </div>
          )}
          {visible.map((c) => (
            <div
              key={c.key}
              role="columnheader"
              aria-sort={
                sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined
              }
              className={cn('px-3 py-2.5', c.align === 'right' && 'text-right')}
            >
              {c.sortable && onSortChange ? (
                <button
                  className="inline-flex items-center gap-1 uppercase"
                  onClick={() =>
                    onSortChange({
                      key: c.key,
                      dir: sort?.key === c.key && sort.dir === 'asc' ? 'desc' : 'asc',
                    })
                  }
                >
                  {c.header}
                  {sort?.key === c.key &&
                    (sort.dir === 'asc' ? (
                      <ArrowUp className="h-3 w-3" />
                    ) : (
                      <ArrowDown className="h-3 w-3" />
                    ))}
                </button>
              ) : (
                c.header
              )}
            </div>
          ))}
        </div>
        {rows.length === 0 && !loading ? (
          (empty ?? (
            <EmptyState title="Nothing here yet" description="Records you add will show up here." />
          ))
        ) : (
          <div style={{ height: v.getTotalSize(), position: 'relative' }} className="min-w-max">
            {items.map((vi) => {
              const row = rows[vi.index]!;
              const k = rowKey(row);
              return (
                <div
                  key={k}
                  role="row"
                  aria-rowindex={vi.index + 2}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={() => onRowClick?.(row)}
                  onKeyDown={(e) => e.key === 'Enter' && onRowClick?.(row)}
                  className={cn(
                    'absolute left-0 grid w-full items-center border-b border-border text-sm',
                    onRowClick && 'cursor-pointer hover:bg-surface-2 focus:bg-surface-2',
                  )}
                  style={{ top: vi.start, height: ROW_H, gridTemplateColumns: template }}
                >
                  {selectable && (
                    <div role="cell" className="px-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label="Select row"
                        checked={selected?.has(k) ?? false}
                        onChange={(e) => {
                          const n = new Set(selected);
                          if (e.target.checked) n.add(k);
                          else n.delete(k);
                          onSelectedChange?.(n);
                        }}
                      />
                    </div>
                  )}
                  {visible.map((c) => (
                    <div
                      key={c.key}
                      role="cell"
                      className={cn('truncate px-3', c.align === 'right' && 'tabular text-right')}
                    >
                      {c.cell(row)}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
        {loading && (
          <div className="space-y-2 p-3">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
