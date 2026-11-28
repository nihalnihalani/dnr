import type { Order } from '@dnr/schemas';
import { Link } from '../app/router';
import { DRIFT_INFO, STATE_INFO, stateLabel } from '../model/states';
import type { OrderRow } from '../model/types';
import { pluralize } from './common';
import '../routes/showcase.css';

const short = (sha: string | null) => (sha ? sha.slice(0, 10) : 'none');

function safeDay(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function orderName(order: Order): string {
  const named = (u: Order['units'][number]) => !u.qualname.startsWith('<');
  const first =
    order.units.find((u) => u.kind === 'modified' && named(u)) ?? order.units.find(named) ?? order.units[0];
  const more = order.units.length - 1;
  return `${first?.qualname ?? order.id}${more > 0 ? ` +${more}` : ''}`;
}

function CrackOverlay() {
  return (
    <svg
      className="stone-crack-svg"
      viewBox="0 0 268 320"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M212 18 L196 42 L214 58 L198 84 L206 96"
        fill="none"
        stroke="var(--stone-crack)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14 232 L36 248 L24 270 L42 308"
        fill="none"
        stroke="var(--stone-crack)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M254 166 L232 184 L246 202"
        fill="none"
        stroke="var(--stone-crack)"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Candle() {
  return (
    <svg className="candle-svg" viewBox="0 0 28 68" aria-hidden="true" focusable="false">
      <title>candle</title>
      <ellipse cx="14" cy="63" rx="12" ry="3.2" fill="var(--surface-2)" />
      <rect x="8" y="28" width="12" height="34" rx="2.5" fill="var(--stone-hi)" />
      <path
        d="M10 28c0 6 2 8 2 12"
        stroke="var(--stone-lo)"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <rect x="13.3" y="21" width="1.4" height="7.5" fill="var(--engrave)" />
      <path
        className="flame"
        d="M14 4 C19.2 11.5 18.2 18.5 14 22 C9.8 18.5 8.8 11.5 14 4 Z"
        fill="var(--accent)"
      />
      <path
        className="flame"
        d="M14 10.5 C16.2 14.5 16 17.8 14 20 C12 17.8 11.8 14.5 14 10.5 Z"
        fill="var(--moon)"
      />
    </svg>
  );
}

/** One order as a headstone. Every visual signal also has a text label (A11Y-01). */
export function Headstone({
  row,
  headingLevel = 2,
  linkName = true,
}: {
  row: OrderRow;
  headingLevel?: 2 | 3;
  linkName?: boolean;
}) {
  const { order, effective, drift } = row;
  const info = STATE_INFO[effective];
  const label = stateLabel(row);
  const original = order.links.find((l) => l.rel === 'original')?.url;
  const revert = order.links.find((l) => l.rel === 'revert')?.url;
  const ticket = order.tickets[0]?.url ?? order.links.find((l) => l.rel === 'ticket')?.url;
  const H = headingLevel === 2 ? 'h2' : 'h3';
  const cls = ['stone', info.visual, drift ? 'drift' : ''].filter(Boolean).join(' ');
  const trimmedReason = order.reason?.trim() ?? '';
  const epitaphTitle = trimmedReason || 'No reason recorded';
  const createdDay = safeDay(order.created_at);
  const violationDay = safeDay(row.violation?.at);
  const unitCount = order.units.length;
  const tokenCount = order.units.reduce((sum, u) => sum + u.A.length + u.R.length, 0);

  return (
    <article
      className={cls}
      aria-label={`Order ${order.id}: ${label}${drift ? `, ${DRIFT_INFO.label}` : ''}`}
      data-state={effective}
      data-drift={drift ? 'true' : 'false'}
    >
      {effective === 'stale' && <CrackOverlay />}
      <span className="state" data-testid="state-label">
        {label}
      </span>
      {drift && (
        <span className="drift-label" data-testid="drift-label">
          {DRIFT_INFO.label}
        </span>
      )}
      <p className="rip" aria-hidden="true">
        R.I.P.
      </p>
      <div className="stone-rule" aria-hidden="true" />
      <H className="name">
        {linkName ? <Link to={`/orders/${order.id}`}>{orderName(order)}</Link> : orderName(order)}
      </H>
      <p className="epitaph" title={epitaphTitle}>
        <span className="sr-only">Epitaph (reason): </span>
        {trimmedReason ? `“${trimmedReason}”` : 'No reason recorded'}
      </p>
      <p className="stone-scope">
        {pluralize(unitCount, 'unit')}, {pluralize(tokenCount, 'token')}
      </p>
      <p className="dates">
        <span>
          Born (commit):{' '}
          {original ? <a href={original}>{short(order.original_sha)}</a> : short(order.original_sha)}
        </span>
        <span>
          Died (revert): {revert ? <a href={revert}>{short(order.revert_sha)}</a> : short(order.revert_sha)}
          {createdDay && (
            <>
              {' '}
              <time dateTime={order.created_at}>({createdDay})</time>
            </>
          )}
        </span>
        {ticket && (
          <span>
            Ticket: <a href={ticket}>{order.tickets[0]?.id ? `#${order.tickets[0].id}` : 'link'}</a>
          </span>
        )}
        <span className="stone-id">{order.id}</span>
      </p>
      {effective === 'violated' && (
        <span className="violation" data-testid="violation">
          Re-applied in commit {row.violation ? short(row.violation.commit) : 'unknown'}
          {violationDay ? ` (${violationDay})` : ''}
        </span>
      )}
      {effective === 'relanded' && <Candle />}
    </article>
  );
}
