import { type ReactNode, useEffect, useState } from 'react';
import { Link } from '../app/router';
import { AdapterError } from '../model/types';

export type IconName =
  | 'block'
  | 'warn'
  | 'allow'
  | 'ask'
  | 'error'
  | 'info'
  | 'copy'
  | 'check'
  | 'terminal'
  | 'arrow-left'
  | 'external'
  | 'refresh'
  | 'clock'
  | 'shield'
  | 'file'
  | 'git'
  | 'play'
  | 'reset'
  | 'ban';

export type StatusTone = 'neutral' | 'block' | 'warn' | 'allow' | 'ask' | 'accent' | 'drift';

const ICON_PATHS: Record<IconName, ReactNode> = {
  block: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M5.5 5.5l9 9" />
    </>
  ),
  ban: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M5.5 14.5l9-9" />
    </>
  ),
  warn: (
    <>
      <path d="M10 3.2L17.4 16.5H2.6L10 3.2Z" />
      <path d="M10 8v4" />
      <circle cx="10" cy="14.2" r="0.6" fill="currentColor" stroke="none" />
    </>
  ),
  allow: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M6.8 10.2l2.1 2.1 4.3-4.6" />
    </>
  ),
  ask: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M8.1 7.6a2.1 2.1 0 0 1 3.9 1c0 1.4-2 1.7-2 3" />
      <circle cx="10" cy="14.2" r="0.6" fill="currentColor" stroke="none" />
    </>
  ),
  error: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 6.5v4.5" />
      <circle cx="10" cy="13.8" r="0.65" fill="currentColor" stroke="none" />
    </>
  ),
  info: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 9.2v4.3" />
      <circle cx="10" cy="6.5" r="0.65" fill="currentColor" stroke="none" />
    </>
  ),
  copy: (
    <>
      <rect x="7.5" y="7.5" width="9" height="9" rx="1.5" />
      <path d="M4.5 12.5H4a1.5 1.5 0 0 1-1.5-1.5V4A1.5 1.5 0 0 1 4 2.5h7A1.5 1.5 0 0 1 12.5 4v.5" />
    </>
  ),
  check: <path d="M4.5 10.5l3.5 3.5 7.5-8" />,
  terminal: (
    <>
      <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
      <path d="M6 8l2.5 2L6 12" />
      <path d="M10.5 12h3.5" />
    </>
  ),
  'arrow-left': <path d="M15.5 10H4.5M9 5.5L4.5 10 9 14.5" />,
  external: (
    <path d="M11.5 3.5h5v5M16.5 3.5L9.5 10.5M14.5 11.5v4a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h4" />
  ),
  refresh: (
    <>
      <path d="M16 10a6 6 0 1 1-1.7-4.2" />
      <path d="M16 4v3.5h-3.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 6v4.2l2.8 1.6" />
    </>
  ),
  shield: <path d="M10 2.5L16.5 5v4.5c0 3.8-2.6 6.8-6.5 8-3.9-1.2-6.5-4.2-6.5-8V5L10 2.5Z" />,
  file: (
    <>
      <path d="M5 2.5h6.5L15.5 6.5v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-14a1 1 0 0 1 1-1Z" />
      <path d="M11.5 2.5v4h4" />
    </>
  ),
  git: (
    <>
      <circle cx="6" cy="5" r="2" />
      <circle cx="6" cy="15" r="2" />
      <circle cx="14" cy="9" r="2" />
      <path d="M6 7v6M8 5h3a3 3 0 0 1 3 3v0" />
    </>
  ),
  play: <path d="M6.5 4.5l9 5.5-9 5.5v-11Z" />,
  reset: (
    <>
      <path d="M4.5 10a5.5 5.5 0 1 0 1.6-3.9" />
      <path d="M4.5 4.5v3h3" />
    </>
  ),
};

/** Crisp 1.75px-stroke geometric inline SVG icon (replaces raw emoji across DNR). */
export function Icon({
  name,
  size = 16,
  label,
  className = '',
}: {
  name: IconName;
  size?: 14 | 16 | 18 | 20 | 24;
  label?: string;
  className?: string;
}) {
  const cls = `ui-icon${className ? ` ${className}` : ''}`;
  if (label) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
        role="img"
        aria-label={label}
      >
        <title>{label}</title>
        {ICON_PATHS[name]}
      </svg>
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cls}
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

/** Sentence-case, untracked semantic badge with optional leading SVG icon. */
export function StatusBadge({
  tone = 'neutral',
  icon,
  children,
  testId,
  className = '',
}: {
  tone?: StatusTone;
  icon?: IconName;
  children: ReactNode;
  testId?: string;
  className?: string;
}) {
  return (
    <span
      className={`status-badge status-badge--${tone}${className ? ` ${className}` : ''}`}
      data-testid={testId}
    >
      {icon && <Icon name={icon} size={14} />}
      <span>{children}</span>
    </span>
  );
}

/** Copy-to-clipboard button with instant state swap and polite screen-reader announcement. */
export function CopyButton({
  text,
  label = 'Copy',
  copiedLabel = 'Copied',
  compact = true,
  className = '',
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  compact?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      className={`btn btn-copy${compact ? ' btn-sm' : ''}${className ? ` ${className}` : ''}`}
      onClick={() => void onCopy()}
      aria-label={copied ? `${copiedLabel} to clipboard` : `${label} to clipboard`}
    >
      <Icon name={copied ? 'check' : 'copy'} size={14} />
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}

/** Consistent page header with optional back link, compact title variant, and action slot. */
export function PageHeader({
  title,
  lede,
  back,
  meta,
  actions,
  compact = false,
  className = '',
}: {
  title: ReactNode;
  lede?: ReactNode;
  back?: { to: string; label: string };
  meta?: ReactNode;
  actions?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <header className={`page-head${compact ? ' page-head--compact' : ''}${className ? ` ${className}` : ''}`}>
      {back && (
        <div>
          <Link to={back.to} className="back-link">
            <Icon name="arrow-left" size={14} />
            <span>{back.label}</span>
          </Link>
        </div>
      )}
      <div className="page-head-row">
        <div className="page-head-main">
          <h1 id="page-title" className={compact ? 'page-title--compact' : undefined}>
            {title}
          </h1>
          {lede && <p className="lede">{lede}</p>}
          {meta && <div className="row-tight">{meta}</div>}
        </div>
        {actions && <div className="row">{actions}</div>}
      </div>
    </header>
  );
}

/** Section heading row with optional description and right-aligned action/count slot. */
export function SectionHeader({
  id,
  title,
  description,
  actions,
  level = 2,
  className = '',
}: {
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  level?: 2 | 3;
  className?: string;
}) {
  const Heading = level === 2 ? 'h2' : 'h3';
  return (
    <div className={`section-head${className ? ` ${className}` : ''}`}>
      <div>
        <Heading id={id}>{title}</Heading>
        {description && <p className="section-desc">{description}</p>}
      </div>
      {actions && <div className="row-tight">{actions}</div>}
    </div>
  );
}

/** Framed monospace output block (zero OS window traffic lights). */
export function TerminalBlock({
  title,
  meta,
  copyText,
  caption,
  tone = 'default',
  testId,
  preTestId,
  className = '',
  children,
}: {
  title?: ReactNode;
  meta?: ReactNode;
  copyText?: string;
  caption?: ReactNode;
  tone?: 'default' | 'stderr';
  testId?: string;
  preTestId?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <figure className={`terminal${className ? ` ${className}` : ''}`} data-testid={testId}>
      {(title || meta || copyText) && (
        <div className="bar">
          <span className="terminal-title">
            <Icon name="terminal" size={14} />
            {title}
          </span>
          <div className="row-tight">
            {meta && <span className="tabular">{meta}</span>}
            {copyText !== undefined && <CopyButton text={copyText} />}
          </div>
        </div>
      )}
      <pre className={`out${tone === 'stderr' ? ' stderr' : ''}`} data-testid={preTestId}>
        {children}
      </pre>
      {caption && <figcaption className="terminal-cap">{caption}</figcaption>}
    </figure>
  );
}

/** Structured empty state: what is empty, why it matters, and one clear action. */
export function EmptyState({
  title,
  description,
  action,
  icon = 'info',
  testId,
  className = '',
}: {
  title: string;
  description: ReactNode;
  action?: ReactNode;
  icon?: IconName;
  testId?: string;
  className?: string;
}) {
  return (
    <div className={`empty-state${className ? ` ${className}` : ''}`} data-testid={testId}>
      <span className="empty-state-icon" aria-hidden="true">
        <Icon name={icon} size={20} />
      </span>
      <h2>{title}</h2>
      <div className="lede">{description}</div>
      {action && <div className="row">{action}</div>}
    </div>
  );
}

const BANNER_ICON: Record<'info' | 'warn' | 'error' | 'sample', IconName> = {
  info: 'info',
  warn: 'warn',
  error: 'error',
  sample: 'warn',
};

export function Banner({
  kind,
  title,
  children,
  testId,
  className = '',
}: {
  kind: 'info' | 'warn' | 'error' | 'sample';
  title: string;
  children?: ReactNode;
  testId?: string;
  className?: string;
}) {
  return (
    <div
      className={`banner ${kind}${className ? ` ${className}` : ''}`}
      role={kind === 'error' ? 'alert' : 'status'}
      data-testid={testId}
    >
      <span className="banner-icon">
        <Icon name={BANNER_ICON[kind]} size={18} />
      </span>
      <div className="banner-body">
        <strong className="banner-title">{title}</strong>
        {children !== undefined && <div className="banner-content">{children}</div>}
      </div>
    </div>
  );
}

/** Error banners for adapter failures (STATE-08: 401, 409, invalid order). */
export function ErrorBanner({ error }: { error: unknown }) {
  if (error instanceof AdapterError) {
    if (error.status === 401)
      return (
        <Banner kind="error" title="401: board not unlocked" testId="banner-401">
          This page has no board session. Run <code>dnr board</code> in a terminal to unlock it.
        </Banner>
      );
    if (error.status === 409)
      return (
        <Banner kind="error" title="409: invalid transition" testId="banner-409">
          {error.message}
        </Banner>
      );
    if (error.code === 'invalid_order')
      return (
        <Banner kind="error" title="Invalid order file" testId="banner-invalid">
          {error.message}
        </Banner>
      );
    if (error.status === 403)
      return (
        <Banner kind="error" title="403: refused" testId="banner-403">
          {error.message}
        </Banner>
      );
  }
  return (
    <Banner kind="error" title="Something went wrong" testId="banner-error">
      {(error as Error)?.message ?? String(error)}
    </Banner>
  );
}

export function useAsync<T>(
  fn: () => Promise<T>,
  deps: unknown[],
): { data?: T; error?: unknown; loading: boolean; reload(): void } {
  const [state, setState] = useState<{ data?: T; error?: unknown; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: deps are passed by the caller
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    fn().then(
      (data) => live && setState({ data, loading: false }),
      (error) => live && setState({ error, loading: false }),
    );
    return () => {
      live = false;
    };
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

/** Layout-stable loading indicator with semantic status announcement. */
export function Loading({
  what,
  variant = 'inline',
}: {
  what: string;
  variant?: 'inline' | 'page' | 'cards' | 'yard' | 'table';
}) {
  if (variant === 'inline') {
    return (
      <p role="status" aria-live="polite" className="muted-note">
        Loading {what}…
      </p>
    );
  }
  return (
    <div role="status" aria-live="polite" className="skel-group">
      <span className="sr-only">Loading {what}…</span>
      {variant === 'yard' && <div className="skel skel-yard" aria-hidden="true" />}
      {variant === 'cards' && (
        <div className="steps" aria-hidden="true">
          <div className="skel skel-card" />
          <div className="skel skel-card" />
          <div className="skel skel-card" />
        </div>
      )}
      {variant === 'table' && (
        <div className="stack-xs" aria-hidden="true">
          <div className="skel skel-line" />
          <div className="skel skel-line" />
          <div className="skel skel-line skel-line--short" />
        </div>
      )}
      {variant === 'page' && (
        <div className="stack-sm" aria-hidden="true">
          <div className="skel skel-line skel-line--short" />
          <div className="skel skel-line" />
          <div className="skel skel-card" />
        </div>
      )}
    </div>
  );
}

/** Format an ISO timestamp safely for dense data tables while preserving the full ISO in title/dateTime. */
export function formatDateText(iso: string | null | undefined): string {
  if (!iso) return 'Not recorded';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms) || ms <= 0) return 'Not recorded';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

export function FormattedDate({ iso }: { iso: string | null | undefined }) {
  const formatted = formatDateText(iso);
  if (!iso || formatted === 'Not recorded') {
    return <span className="muted-note">Not recorded</span>;
  }
  return (
    <time className="date-cell" dateTime={iso} title={iso}>
      {formatted}
    </time>
  );
}

const numberFmt = new Intl.NumberFormat('en-US');
const pluralRules = new Intl.PluralRules('en-US');

/** Locale-aware count + plural label ("1 order", "1,284 orders"). */
export function pluralize(count: number, singular: string, plural?: string): string {
  const safe = Number.isFinite(count) ? count : 0;
  const form = pluralRules.select(safe);
  const word = form === 'one' ? singular : (plural ?? `${singular}s`);
  return `${numberFmt.format(safe)} ${word}`;
}

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · DNR`;
  }, [title]);
}
