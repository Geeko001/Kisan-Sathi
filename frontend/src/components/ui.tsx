import type { ReactNode } from 'react';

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
      <h2 className="page-title">{title}</h2>
      {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      {children}
    </section>
  );
}

/** Card used across features for grouped content. */
export function Card({ children }: { children: ReactNode }) {
  return <div className="card">{children}</div>;
}

/** Honest placeholder for features landing in a later milestone. */
export function ComingSoon({ feature, milestone }: { feature: string; milestone: string }) {
  return (
    <Card>
      <p className="coming-soon">
        <strong>{feature}</strong> — {milestone} में आ रहा है।
        <span className="coming-soon-en"> (arrives in {milestone})</span>
      </p>
    </Card>
  );
}

/** Loading state. */
export function Loading({ label = 'लोड हो रहा है…' }: { label?: string }) {
  return (
    <div className="state state-loading" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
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
  return (
    <div className="state state-error" role="alert">
      <p>{message}</p>
      {onRetry ? (
        <button type="button" className="btn" onClick={onRetry}>
          दोबारा कोशिश करें · Retry
        </button>
      ) : null}
    </div>
  );
}

/** Empty state. */
export function EmptyState({ message }: { message: string }) {
  return (
    <div className="state state-empty" role="status">
      <p>{message}</p>
    </div>
  );
}
