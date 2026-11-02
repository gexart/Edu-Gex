import { cn } from './primitives';

/**
 * "EduGex by Gexart" lockup. The EduGex wordmark is set in Sora; the Gexart mark is the
 * supplied brand asset (brand/gexart-logo.webp), served from /brand/gexart-logo.webp.
 */
export function EduGexLockup({
  size = 'md',
  inverted,
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
  className?: string;
}) {
  const text = { sm: 'text-lg', md: 'text-2xl', lg: 'text-4xl' }[size];
  return (
    <div className={cn('flex flex-col', className)}>
      <span
        className={cn(
          'font-display font-bold leading-none tracking-tight',
          text,
          inverted ? 'text-white' : 'text-navy dark:text-fg',
        )}
      >
        Edu<span className="text-brand">Gex</span>
      </span>
      <ByGexart inverted={inverted} />
    </div>
  );
}

export function ByGexart({ inverted, className }: { inverted?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em]',
        inverted ? 'text-white/70' : 'text-muted',
        className,
      )}
    >
      by
      <img
        src="/brand/gexart-logo.webp"
        alt="Gexart"
        className={cn('h-4 w-auto', inverted && 'rounded bg-white/90 px-0.5')}
      />
    </span>
  );
}
