import { clsx, type ClassValue } from 'clsx';
import { Loader2 } from 'lucide-react';
import {
  forwardRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { twMerge } from 'tailwind-merge';

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

type Variant = 'primary' | 'brass' | 'secondary' | 'ghost' | 'destructive' | 'outline';
type Size = 'sm' | 'md' | 'lg' | 'icon';

const buttonVariants: Record<Variant, string> = {
  primary: 'bg-[var(--ink)] text-[var(--surface)] hover:opacity-90 active:scale-[0.99] border border-[var(--ink)]',
  brass: 'bg-[var(--brass)] text-white hover:opacity-90 active:scale-[0.99] border border-[var(--brass)]',
  secondary: 'bg-[var(--paper)] text-[var(--ink)] border border-[var(--hairline)] hover:bg-[var(--surface)] active:scale-[0.99]',
  outline: 'bg-[var(--surface)] text-[var(--ink)] border border-[var(--hairline)] hover:bg-[var(--paper)] active:scale-[0.99]',
  ghost: 'bg-transparent text-[var(--ink)] hover:bg-[var(--hairline)]/30 active:scale-[0.99]',
  destructive: 'bg-[var(--oxblood)] text-white hover:opacity-90 active:scale-[0.99] border border-[var(--oxblood)]',
};

const buttonSizes: Record<Size, string> = {
  sm: 'h-8 px-2.5 text-xs gap-1.5 font-medium rounded-[var(--radius-sm)]',
  md: 'h-9 px-3.5 text-sm gap-2 font-medium rounded-[var(--radius-sm)]',
  lg: 'h-11 px-5 text-base gap-2.5 font-medium rounded-[var(--radius-md)]',
  icon: 'h-9 w-9 justify-center rounded-[var(--radius-sm)]',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex select-none items-center justify-center font-sans transition-all duration-150 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brass)]/40',
        buttonVariants[variant],
        buttonSizes[size],
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin text-current" aria-hidden /> : icon}
      {children}
    </button>
  );
});

const fieldBase =
  'w-full rounded-[var(--radius-sm)] border border-[var(--hairline)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--muted-ink)] transition-colors focus:border-[var(--brass)] focus:outline-none focus:ring-1 focus:ring-[var(--brass)] disabled:opacity-50 aria-[invalid=true]:border-[var(--oxblood)]';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  prefixNode?: ReactNode;
  suffixNode?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, prefixNode, suffixNode, ...rest },
  ref
) {
  if (prefixNode || suffixNode) {
    return (
      <div className="relative flex items-center w-full">
        {prefixNode && <div className="absolute left-3 text-[var(--muted-ink)] pointer-events-none">{prefixNode}</div>}
        <input
          ref={ref}
          className={cn(
            fieldBase,
            'h-9',
            prefixNode ? 'pl-9' : '',
            suffixNode ? 'pr-9' : '',
            className
          )}
          {...rest}
        />
        {suffixNode && <div className="absolute right-3 text-[var(--muted-ink)] pointer-events-none">{suffixNode}</div>}
      </div>
    );
  }

  return <input ref={ref} className={cn(fieldBase, 'h-9', className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...rest }, ref) {
    return <textarea ref={ref} className={cn(fieldBase, 'min-h-24 py-2', className)} {...rest} />;
  }
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  function Select({ className, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cn(fieldBase, 'h-9 pr-8 cursor-pointer appearance-none bg-[var(--surface)]', className)} {...rest}>
        {children}
      </select>
    );
  }
);

export function Label({
  className,
  ...rest
}: HTMLAttributes<HTMLLabelElement> & { htmlFor?: string }) {
  return (
    <label
      className={cn('text-xs font-semibold uppercase tracking-wider text-[var(--muted-ink)]', className)}
      {...rest}
    />
  );
}

export function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {label}
        {required && (
          <span className="ml-0.5 text-[var(--oxblood)]" aria-hidden>
            *
          </span>
        )}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-[var(--oxblood)] font-medium">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-[var(--muted-ink)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-sm)] border border-[var(--hairline)] bg-[var(--surface)]',
        className
      )}
      {...rest}
    />
  );
}

export function CardHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] px-5 py-3.5 bg-[var(--surface)]">
      <div>
        <h3 className="text-base font-serif font-medium text-[var(--ink)]">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-[var(--muted-ink)]">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

type Tone = 'neutral' | 'brass' | 'forest' | 'oxblood' | 'outline';
const badgeTones: Record<Tone, string> = {
  neutral: 'bg-[var(--paper)] text-[var(--muted-ink)] border border-[var(--hairline)]',
  brass: 'bg-[var(--brass-soft)] text-[var(--brass)] border border-[var(--brass)]/30',
  forest: 'bg-[var(--forest-soft)] text-[var(--forest)] border border-[var(--forest)]/30',
  oxblood: 'bg-[var(--oxblood-soft)] text-[var(--oxblood)] border border-[var(--oxblood)]/30',
  outline: 'bg-transparent text-[var(--ink)] border border-[var(--hairline)]',
};

export function Badge({
  tone = 'neutral',
  className,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-mono font-medium tracking-tight',
        badgeTones[tone],
        className
      )}
      {...rest}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-[var(--radius-sm)] bg-[var(--hairline)]/60', className)} aria-hidden />;
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-xs text-[var(--muted-ink)]">
      <Loader2 className="h-4 w-4 animate-spin text-[var(--brass)]" aria-hidden />
      {label}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center border border-dashed border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--paper)]/40 my-2">
      {icon && (
        <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--hairline)]/50 text-[var(--muted-ink)]">
          {icon}
        </div>
      )}
      <div>
        <p className="font-serif text-base font-medium text-[var(--ink)]">{title}</p>
        {description && <p className="mx-auto mt-1 max-w-sm text-xs text-[var(--muted-ink)] leading-relaxed">{description}</p>}
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  breadcrumb?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--hairline)] pb-4">
      <div>
        {breadcrumb && <div className="mb-1 text-xs text-[var(--muted-ink)]">{breadcrumb}</div>}
        <h1 className="text-2xl font-serif font-medium text-[var(--ink)] tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-xs text-[var(--muted-ink)]">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatBlock({
  label,
  value,
  subtext,
  icon,
  trend,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: ReactNode;
  trend?: { direction: 'up' | 'down' | 'neutral'; text: string };
}) {
  return (
    <div className="border border-[var(--hairline)] rounded-[var(--radius-sm)] bg-[var(--surface)] p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between text-xs text-[var(--muted-ink)] uppercase tracking-wider font-semibold">
        <span>{label}</span>
        {icon && <span className="text-[var(--brass)]">{icon}</span>}
      </div>
      <div className="my-2">
        <span className="text-2xl font-mono font-semibold text-[var(--ink)] tabular-nums">{value}</span>
      </div>
      {(subtext || trend) && (
        <div className="text-xs text-[var(--muted-ink)] flex items-center gap-1.5 font-sans">
          {trend && (
            <span
              className={cn(
                'font-mono font-medium',
                trend.direction === 'up'
                  ? 'text-[var(--forest)]'
                  : trend.direction === 'down'
                    ? 'text-[var(--oxblood)]'
                    : 'text-[var(--muted-ink)]'
              )}
            >
              {trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '•'} {trend.text}
            </span>
          )}
          {subtext && <span>{subtext}</span>}
        </div>
      )}
    </div>
  );
}

export function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="mb-8">
      <div className="border-b border-[var(--hairline)] pb-2 mb-4">
        <h3 className="font-serif text-lg font-medium text-[var(--ink)]">{title}</h3>
        {description && <p className="text-xs text-[var(--muted-ink)] mt-0.5">{description}</p>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>
    </div>
  );
}

export function Breadcrumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav className="flex items-center space-x-1.5 text-xs text-[var(--muted-ink)] font-mono mb-2">
      {items.map((item, idx) => (
        <span key={idx} className="flex items-center gap-1.5">
          {item.href ? (
            <a href={item.href} className="hover:text-[var(--ink)] hover:underline">
              {item.label}
            </a>
          ) : (
            <span className="text-[var(--ink)] font-medium">{item.label}</span>
          )}
          {idx < items.length - 1 && <span className="text-[var(--hairline)]">/</span>}
        </span>
      ))}
    </nav>
  );
}

export const DatePicker = forwardRef<HTMLInputElement, InputProps>(function DatePicker(
  { className, ...rest },
  ref
) {
  return (
    <input
      type="date"
      ref={ref}
      className={cn(
        fieldBase,
        'h-9 font-mono tabular-nums cursor-pointer bg-[var(--surface)]',
        className
      )}
      {...rest}
    />
  );
});
