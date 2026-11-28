import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Inbox, Loader2, RotateCcw } from 'lucide-react';

import { useT } from '../i18n/Language';

/** Standard page wrapper with a title. */
export function Page({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <section className="page">
      <header className="page-head">
        <h2 className="page-title">{title}</h2>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </header>
      {children}
    </section>
  );
}

/** Card used across features for grouped content. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className ? `card ${className}` : 'card'}>{children}</div>;
}

/** Honest placeholder for features landing in a later milestone. */
export function ComingSoon({ feature, milestone }: { feature: string; milestone: string }) {
  const t = useT();
  return (
    <Card>
      <p className="coming-soon">
        <strong>{feature}</strong> — {milestone} {t('state.comingsoon')}
        <span className="coming-soon-en"> (arrives in {milestone})</span>
      </p>
    </Card>
  );
}

/** Loading state with live-region semantics. */
export function Loading({ label }: { label?: string }) {
  const t = useT();
  return (
    <div className="state state-loading" role="status" aria-live="polite">
      <Loader2 className="icon spinner" aria-hidden="true" />
      {label ?? t('state.loading')}
    </div>
  );
}

/** Error state with retry. */
export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const t = useT();
  return (
    <div className="state state-error" role="alert" aria-live="assertive">
      <AlertCircle className="icon" aria-hidden="true" />
      <p>{message}</p>
      {onRetry ? (
        <button type="button" className="btn btn-small" onClick={onRetry}>
          <RotateCcw className="icon icon-sm" aria-hidden="true" />
          {t('state.retry')}
        </button>
      ) : null}
    </div>
  );
}

/** Success / informational inline state. */
export function OkState({ message }: { message: string }) {
  return (
    <p className="state state-ok" role="status" aria-live="polite">
      <CheckCircle2 className="icon" aria-hidden="true" />
      {message}
    </p>
  );
}

/** Empty state — an invitation to act, not a broken screen. */
export function EmptyState({ message }: { message: string }) {
  return (
    <div className="state state-empty" role="status">
      <Inbox className="icon" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

/** Content-agnostic skeleton block (reserve space → no layout shift). */
export function Skeleton({ width, height, className }: { width?: string; height?: string; className?: string }) {
  return (
    <span
      className={className ? `skeleton ${className}` : 'skeleton'}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}

/** Skeleton list used while async lists load. */
export function SkeletonList({ rows = 4 }: { rows?: number }) {
  const t = useT();
  return (
    <div className="skeleton-list" role="status" aria-live="polite" aria-label={t('state.loading')}>
      {Array.from({ length: rows }).map((_, i) => (
        // Static placeholder rows; index key is safe here.
        // eslint-disable-next-line react/no-array-index-key
        <div key={i} className="skeleton-row">
          <Skeleton height="16px" width="40%" />
          <Skeleton height="12px" width="70%" />
        </div>
      ))}
    </div>
  );
}
