import type { EventRecord, Grant, Order } from '@dnr/schemas';
import { useEffect, useRef, useState } from 'react';
import { useConfig } from '../app/context';
import { Link, useRouter } from '../app/router';
import {
  Banner,
  CopyButton,
  EmptyState,
  ErrorBanner,
  FormattedDate,
  Icon,
  type IconName,
  Loading,
  PageHeader,
  pluralize,
  SectionHeader,
  StatusBadge,
  type StatusTone,
  useAsync,
  useTitle,
} from '../components/common';
import { Headstone } from '../components/Headstone';
import { StateActions } from '../components/StateActions';
import { TokenChips } from '../components/TokenChips';
import { stateLabel } from '../model/states';
import { type EffectiveStatus, grantOrigin, type OrderDetail } from '../model/types';
import './data-views.css';

type Probe = { state: 'idle' } | { state: 'probing' } | { state: 'down'; why: string };

/** Only a loopback board origin on the probed port may be navigated to. */
export function validBoardOrigin(origin: unknown, port: string): string | null {
  if (typeof origin !== 'string') return null;
  const m = origin.match(/^http:\/\/(127\.0\.0\.1|dnr-[a-z0-9]+\.localhost):(\d{1,5})$/);
  return m && m[2] === port ? origin : null;
}

export async function probeBoard(port: string, timeoutMs = 2500): Promise<string> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
      signal: ctl.signal,
      credentials: 'omit',
    });
    if (!res.ok) throw new Error(`health answered ${res.status}`);
    const body = (await res.json()) as { origin?: unknown };
    const o = validBoardOrigin(body.origin, port);
    if (!o) throw new Error('health returned an unexpected origin');
    return o;
  } finally {
    clearTimeout(t);
  }
}

function effectiveTone(status: EffectiveStatus): StatusTone {
  switch (status) {
    case 'approved':
      return 'allow';
    case 'stale':
    case 'relanded':
      return 'warn';
    case 'violated':
      return 'block';
    default:
      return 'neutral';
  }
}

function effectiveIcon(status: EffectiveStatus): IconName {
  switch (status) {
    case 'approved':
      return 'shield';
    case 'stale':
    case 'relanded':
      return 'warn';
    case 'violated':
      return 'block';
    case 'retired':
      return 'ban';
    default:
      return 'file';
  }
}

function historyTone(action: Order['history'][number]['action']): StatusTone {
  switch (action) {
    case 'approved':
    case 'reapproved':
      return 'allow';
    case 'retired':
      return 'warn';
    case 'edited_reason':
      return 'ask';
    default:
      return 'neutral';
  }
}

function outcomeTone(outcome: EventRecord['decision']['outcome']): StatusTone {
  switch (outcome) {
    case 'block':
    case 'deny_protected':
    case 'ask_denied':
      return 'block';
    case 'warn_block':
    case 'warn_pass':
    case 'error_open':
      return 'warn';
    case 'allow':
    case 'allow_grant':
    case 'ask_approved':
      return 'allow';
    case 'ask':
      return 'ask';
    default:
      return 'neutral';
  }
}

function outcomeIcon(outcome: EventRecord['decision']['outcome']): IconName {
  switch (outcome) {
    case 'block':
    case 'deny_protected':
    case 'ask_denied':
      return 'block';
    case 'warn_block':
    case 'warn_pass':
    case 'error_open':
      return 'warn';
    case 'allow':
    case 'allow_grant':
    case 'ask_approved':
      return 'allow';
    case 'ask':
      return 'ask';
    default:
      return 'info';
  }
}

function linkRelLabel(rel: Order['links'][number]['rel']): string {
  switch (rel) {
    case 'original':
      return 'Born (commit)';
    case 'revert':
      return 'Died (revert)';
    case 'ticket':
      return 'Ticket';
    case 'discussion':
      return 'Discussion';
  }
}

export function OrderPage({ id }: { id: string }) {
  useTitle(id);
  const cfg = useConfig();
  const r = useRouter();
  const board = cfg.mode === 'playground' ? r.search.get('board') : null;
  const [probe, setProbe] = useState<Probe>(board ? { state: 'probing' } : { state: 'idle' });
  const [msg, setMsg] = useState('');
  const [staleOrderId, setStaleOrderId] = useState<string | null>(null);
  const selfActionAtRef = useRef(0);
  const q = useAsync(() => cfg.adapter.getOrder(id), [id]);
  const ev = useAsync(() => cfg.adapter.events(id).catch(() => [] as EventRecord[]), [id]);
  const reloadRef = useRef({ order: q.reload, events: ev.reload });
  reloadRef.current = { order: q.reload, events: ev.reload };
  const hasOrder = Boolean(q.data);
  const staleNotice = staleOrderId === id;

  useEffect(() => {
    if (cfg.adapter.kind !== 'api' || !cfg.adapter.subscribe || !hasOrder) return;
    return cfg.adapter.subscribe((kind) => {
      if (kind === 'events') {
        reloadRef.current.events();
        return;
      }
      if (Date.now() - selfActionAtRef.current > 1000) {
        setStaleOrderId(id);
      }
    });
  }, [cfg.adapter, hasOrder, id]);

  useEffect(() => {
    if (!board) return;
    if (!/^\d{2,5}$/.test(board)) {
      setProbe({ state: 'down', why: 'invalid port' });
      return;
    }
    let live = true;
    probeBoard(board).then(
      (origin) => {
        if (live) location.assign(`${origin}/orders/${encodeURIComponent(id)}`);
      },
      (e) => live && setProbe({ state: 'down', why: (e as Error).message || 'unreachable' }),
    );
    return () => {
      live = false;
    };
  }, [board, id]);

  const readOnly = probe.state !== 'idle';
  const openCmd = `dnr board --open ${id}`;

  if (probe.state === 'probing') {
    return (
      <div className="stack-md">
        <PageHeader
          compact
          back={{ to: '/graveyard', label: 'Graveyard' }}
          title={
            <>
              Order <code>{id}</code>
            </>
          }
        />
        <p role="status" className="lede">
          Looking for your local board on port {board}…
        </p>
        <Loading what={`local board on port ${board}`} variant="page" />
      </div>
    );
  }

  const o = q.data?.order;

  return (
    <div className="stack-md">
      <PageHeader
        compact
        back={{ to: '/graveyard', label: 'Graveyard' }}
        title={
          <>
            Order <code>{o ? o.id : id}</code>
          </>
        }
        meta={
          q.data ? (
            <>
              <StatusBadge
                tone={effectiveTone(q.data.effective)}
                icon={effectiveIcon(q.data.effective)}
                testId="order-state"
              >
                {stateLabel(q.data)}
              </StatusBadge>
              {q.data.drift && (
                <StatusBadge tone="drift" icon="warn">
                  Differs from git
                </StatusBadge>
              )}
              <StatusBadge tone="neutral">Reason source: {q.data.order.reason_source}</StatusBadge>
              {cfg.adapter.kind === 'api' && (
                <span className="live-pill">
                  <span className="live-dot" aria-hidden="true" />
                  <span>Live</span>
                </span>
              )}
            </>
          ) : undefined
        }
        actions={
          o ? (
            <Link to={`/play/${cfg.mode === 'playground' ? caseFor(o) : ''}`} className="btn">
              <Icon name="play" size={14} />
              <span>Try a re-application in /play</span>
            </Link>
          ) : undefined
        }
      />
      {probe.state === 'down' && (
        <Banner kind="warn" title="Local board not reachable" testId="banner-board-down">
          <div className="stack-xs">
            <p>
              Run <code>{openCmd}</code> to act on this order.
              {q.data ? ' Showing the bundled demo copy, read-only.' : ''}
            </p>
            <div className="row-tight">
              <CopyButton text={openCmd} label="Copy command" />
              {board && /^\d{2,5}$/.test(board) && (
                <a
                  href={`http://127.0.0.1:${board}/orders/${encodeURIComponent(id)}`}
                  data-testid="board-link"
                  className="btn btn-sm"
                >
                  <Icon name="external" size={14} />
                  <span>Open this order on the board</span>
                </a>
              )}
            </div>
            {board && /^\d{2,5}$/.test(board) && (
              <p className="muted-note">
                Some browsers (Safari) block this page from checking a local port. If <code>dnr board</code>{' '}
                is already running on port {board}, use the direct link above.
              </p>
            )}
          </div>
        </Banner>
      )}
      {q.loading && !q.data && <Loading what={`order ${id}`} variant="page" />}
      {q.error !== undefined && <ErrorBanner error={q.error} />}
      {!q.loading && !q.data && q.error === undefined && probe.state !== 'down' && (
        <EmptyState
          icon="info"
          title="Not in this graveyard"
          testId="banner-unknown-order"
          description={
            <p>
              Run <code>{openCmd}</code> to act on this order in its repository.
            </p>
          }
          action={
            <>
              <CopyButton text={openCmd} label="Copy command" compact={false} />
              <Link to="/graveyard" className="btn">
                Browse graveyard
              </Link>
            </>
          }
        />
      )}
      {q.data && (
        <OrderBody
          detail={q.data}
          events={ev.data ?? []}
          readOnly={readOnly}
          msg={msg}
          staleNotice={staleNotice}
          onRefresh={() => {
            setStaleOrderId(null);
            q.reload();
            ev.reload();
          }}
          onChange={(m) => {
            selfActionAtRef.current = Date.now();
            setStaleOrderId(null);
            setMsg(m);
            q.reload();
            ev.reload();
          }}
        />
      )}
    </div>
  );
}

function OrderBody({
  detail,
  events,
  readOnly,
  msg,
  staleNotice,
  onRefresh,
  onChange,
}: {
  detail: OrderDetail;
  events: EventRecord[];
  readOnly: boolean;
  msg: string;
  staleNotice: boolean;
  onRefresh: () => void;
  onChange: (m: string) => void;
}) {
  const cfg = useConfig();
  const o = detail.order;
  const crew = detail.grants.filter((g) => g.granted_by.startsWith('crew'));
  const openCmd = `dnr board --open ${o.id}`;
  const restoreCmd = `git checkout -- .dnr/orders/${o.id}.json`;

  return (
    <div className="stack-md">
      <p className="sr-only" role="status" aria-live="polite">
        {msg}
      </p>
      {msg && (
        <div className="order-feedback" aria-hidden="true">
          <Icon name="check" size={16} />
          <span>{msg}</span>
        </div>
      )}

      <div className="order-layout">
        <div className="order-sidebar">
          <Headstone row={detail} headingLevel={2} linkName={false} />
        </div>

        <div className="stack-md">
          {!readOnly ? (
            <section className="card stack-sm" aria-labelledby="actions-h">
              <SectionHeader
                id="actions-h"
                level={2}
                title="Maintainer actions"
                description={
                  cfg.adapter.simulated
                    ? 'Changes apply to this browser only until you run dnr board locally.'
                    : 'Changes write directly to the local order file and grant store.'
                }
                className="section-head--flush"
              />
              <StateActions row={detail} adapter={cfg.adapter} onChange={onChange} />
              {staleNotice && (
                <div className="cmd-well row-between" role="status" aria-live="polite">
                  <span className="muted-note">Updated in another session.</span>
                  <button type="button" className="btn btn-sm" onClick={onRefresh}>
                    <Icon name="refresh" size={14} />
                    <span>Refresh</span>
                  </button>
                </div>
              )}
            </section>
          ) : (
            <Banner kind="info" title="Read-only preview">
              <p>Read-only: actions need the local board.</p>
            </Banner>
          )}

          <section className="card stack-sm" aria-labelledby="summary-h">
            <SectionHeader
              id="summary-h"
              level={2}
              title="Order metadata"
              description="Epitaph, commit provenance, and local CLI commands."
              className="section-head--flush"
            />
            <p className="order-reason">{o.reason}</p>
            <dl className="kv kv--flat">
              <dt>Original commit</dt>
              <dd>
                <code className="url-wrap">{o.original_sha.slice(0, 12)}</code>
              </dd>
              <dt>Revert commit</dt>
              <dd>
                {o.revert_sha ? (
                  <code className="url-wrap">{o.revert_sha.slice(0, 12)}</code>
                ) : (
                  <span className="muted-note">Manual order (no revert SHA)</span>
                )}
              </dd>
              <dt>Snapshot SHA</dt>
              <dd>
                <code className="url-wrap">{o.snapshot_sha.slice(0, 12)}</code>
              </dd>
              <dt>Updated</dt>
              <dd>
                <FormattedDate iso={o.updated_at} />
              </dd>
            </dl>
            <div className="cmd-well stack-xs">
              <div className="cmd-row">
                <span className="muted-note">
                  Local board: <code>{openCmd}</code>
                </span>
                <CopyButton text={openCmd} label="Copy" />
              </div>
              {detail.drift && (
                <div className="cmd-row">
                  <span className="muted-note">
                    Restore file: <code>{restoreCmd}</code>
                  </span>
                  <CopyButton text={restoreCmd} label="Copy" />
                </div>
              )}
            </div>
          </section>

          <section className="card stack-sm" aria-labelledby="links-h">
            <SectionHeader
              id="links-h"
              level={2}
              title="Links"
              actions={<StatusBadge>{pluralize(o.links.length, 'link')}</StatusBadge>}
              className="section-head--flush"
            />
            <ul className="list-reset meta-link-list">
              {o.links.map((l) => (
                <li key={l.url} className="meta-link-item">
                  <StatusBadge tone="neutral">{linkRelLabel(l.rel)}</StatusBadge>
                  <a href={l.url} className="meta-link-anchor url-wrap">
                    <span>{l.url}</span>
                    <Icon name="external" size={14} />
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section className="stack-sm" aria-labelledby="units-h">
            <SectionHeader
              id="units-h"
              level={2}
              title={`Units (${o.units.length})`}
              description="AST units fingerprinted from the reverted change."
              className="section-head--flush"
            />
            {o.units.map((u) => (
              <div className="card stack-sm" key={`${u.file}|${u.qualname}`}>
                <div className="unit-head">
                  <p className="url-wrap">
                    <code>{u.qualname}</code> in <code>{u.file}</code>
                  </p>
                  <div className="unit-meta-badges">
                    <StatusBadge tone="neutral">{u.kind}</StatusBadge>
                    <StatusBadge tone="neutral">{u.tokenizer.grammar}</StatusBadge>
                  </div>
                </div>
                <TokenChips A={u.A} R={u.R} />
              </div>
            ))}
          </section>

          <AuditPanel
            order={o}
            grants={detail.grants}
            crew={crew}
            events={events}
            readOnly={readOnly}
            onChange={onChange}
          />
        </div>
      </div>
    </div>
  );
}

function caseFor(o: Order): string {
  return o.id.replace(/^dnr-/, '');
}

const EVENTS_PAGE_SIZE = 50;

type OutcomeFilter = 'all' | 'block' | 'warn' | 'allow_grant' | 'error_open';

const OUTCOME_FILTERS: ReadonlyArray<{ id: OutcomeFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'block', label: 'block' },
  { id: 'warn', label: 'warn' },
  { id: 'allow_grant', label: 'allow_grant' },
  { id: 'error_open', label: 'error_open' },
];

function parseOutcomeFilter(raw: string | null): OutcomeFilter {
  if (raw === 'block' || raw === 'warn' || raw === 'allow_grant' || raw === 'error_open') return raw;
  return 'all';
}

function matchesOutcomeFilter(outcome: EventRecord['decision']['outcome'], filter: OutcomeFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'block':
      return outcome === 'block' || outcome === 'deny_protected' || outcome === 'ask_denied';
    case 'warn':
      return outcome === 'warn_block' || outcome === 'warn_pass';
    case 'allow_grant':
      return outcome === 'allow_grant';
    case 'error_open':
      return outcome === 'error_open';
  }
}

function HistoryProvenanceCell({ origin }: { origin: Order['history'][number]['origin'] }) {
  if (!origin) return <span className="muted-note">Not recorded</span>;
  const hasMarkers = origin.markers.length > 0;
  return (
    <div className="grant-origin-cell">
      <StatusBadge tone={hasMarkers ? 'warn' : 'allow'} icon={hasMarkers ? 'warn' : 'shield'}>
        {hasMarkers ? `Agent markers (${origin.via})` : `Human (${origin.via})`}
      </StatusBadge>
      {(hasMarkers || origin.harness) && (
        <p className="grant-origin-detail">
          {hasMarkers ? origin.markers.join(', ') : null}
          {hasMarkers && origin.harness ? ', ' : null}
          {origin.harness ? `harness: ${origin.harness}` : null}
        </p>
      )}
    </div>
  );
}

function AuditPanel({
  order,
  grants,
  crew,
  events,
  readOnly,
  onChange,
}: {
  order: Order;
  grants: Grant[];
  crew: Grant[];
  events: EventRecord[];
  readOnly: boolean;
  onChange: (m: string) => void;
}) {
  const cfg = useConfig();
  const r = useRouter();
  const [error, setError] = useState<unknown>(null);
  const outcomeFilter = parseOutcomeFilter(r.search.get('outcome'));
  const pageKey = `${order.id}|${outcomeFilter}`;
  const [pageState, setPageState] = useState<{ key: string; count: number }>({
    key: pageKey,
    count: EVENTS_PAGE_SIZE,
  });
  const visibleCount = pageState.key === pageKey ? pageState.count : EVENTS_PAGE_SIZE;

  const showMoreEvents = () =>
    setPageState((prev) => ({
      key: pageKey,
      count: (prev.key === pageKey ? prev.count : EVENTS_PAGE_SIZE) + EVENTS_PAGE_SIZE,
    }));

  const setOutcomeFilter = (next: OutcomeFilter) => {
    const params = new URLSearchParams(r.search);
    if (next === 'all') params.delete('outcome');
    else params.set('outcome', next);
    const qs = params.toString();
    r.navigate(qs ? `${r.path}?${qs}` : r.path, { replace: true });
  };

  const filteredEvents = events.filter((e) => matchesOutcomeFilter(e.decision.outcome, outcomeFilter));
  const shownEvents = filteredEvents.slice(0, visibleCount);
  const remainingEvents = filteredEvents.length - shownEvents.length;

  const confirm = async (g: Grant) => {
    setError(null);
    try {
      await cfg.adapter.confirmGrant(order.id, g.session_key);
      onChange(`Grant for ${order.id} confirmed${cfg.adapter.simulated ? ' (simulated)' : ''}`);
    } catch (e) {
      setError(e);
    }
  };

  return (
    <section aria-labelledby="audit-h" className="stack-md">
      <SectionHeader
        id="audit-h"
        level={2}
        title="History and audit"
        description="Append-only status transitions, active or historical grants, Crew overrides, and hook verdicts."
      />

      <div className="stack-xs">
        <SectionHeader
          level={3}
          title="History"
          actions={<StatusBadge>{pluralize(order.history.length, 'entry', 'entries')}</StatusBadge>}
          className="section-head--flush"
        />
        <div className="table-wrap">
          <table className="data-table">
            <caption className="sr-only">Order history</caption>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Who</th>
                <th scope="col">Action</th>
                <th scope="col">Provenance</th>
              </tr>
            </thead>
            <tbody>
              {order.history.map((h, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: history is append-only
                <tr key={i}>
                  <td>
                    <FormattedDate iso={h.at} />
                  </td>
                  <td>
                    <code>{h.by}</code>
                  </td>
                  <td>
                    <StatusBadge tone={historyTone(h.action)}>{h.action}</StatusBadge>
                  </td>
                  <td>
                    <HistoryProvenanceCell origin={h.origin} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="stack-xs">
        <SectionHeader
          level={3}
          title="Grants (allow-once and ask)"
          actions={<StatusBadge>{pluralize(grants.length, 'grant')}</StatusBadge>}
          className="section-head--flush"
        />
        {grants.length === 0 ? (
          <div className="inset-well muted-note">No grants.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table" data-testid="grants">
              <caption className="sr-only">Grants</caption>
              <thead>
                <tr>
                  <th scope="col">Kind</th>
                  <th scope="col">By</th>
                  <th scope="col">Granted</th>
                  <th scope="col">Expires</th>
                  <th scope="col">Session</th>
                  <th scope="col">Uses</th>
                  <th scope="col">Origin</th>
                </tr>
              </thead>
              <tbody>
                {grants.map((g) => (
                  <tr key={`${g.granted_at}|${g.session_key}`}>
                    <td>
                      <StatusBadge tone="ask">{g.kind}</StatusBadge>
                    </td>
                    <td>
                      <code>{g.granted_by}</code>
                    </td>
                    <td>
                      <FormattedDate iso={g.granted_at} />
                    </td>
                    <td>
                      <FormattedDate iso={g.expires_at} />
                    </td>
                    <td>
                      {g.session_key ? (
                        <code className="url-wrap">{g.session_key}</code>
                      ) : (
                        <StatusBadge tone="warn">pending (next session)</StatusBadge>
                      )}
                    </td>
                    <td className="tabular">
                      {g.used.length}
                      {g.used.length > 0 && (
                        <span className="muted-note"> ({g.used.map((u) => u.kind).join(', ')})</span>
                      )}
                    </td>
                    <td data-testid="grant-origin">
                      <GrantOriginCell
                        g={g}
                        readOnly={readOnly}
                        onConfirm={() => void confirm(g)}
                        simulated={cfg.adapter.simulated}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {error !== null && <ErrorBanner error={error} />}
      </div>

      <div className="stack-xs">
        <SectionHeader
          level={3}
          title="Crew overrides"
          actions={<StatusBadge>{pluralize(crew.length, 'override')}</StatusBadge>}
          className="section-head--flush"
        />
        <div className="inset-well muted-note">
          {crew.length === 0 ? (
            'No Crew overrides recorded.'
          ) : (
            <>{pluralize(crew.length, 'Crew override')} listed in the grants table above.</>
          )}
        </div>
      </div>

      <div className="stack-xs">
        <SectionHeader
          level={3}
          title="Hook events"
          actions={<StatusBadge>{pluralize(events.length, 'event')}</StatusBadge>}
          className="section-head--flush"
        />
        {events.length === 0 ? (
          <div className="inset-well muted-note">No hook events for this order.</div>
        ) : (
          <>
            <fieldset className="events-filter-bar fieldset-reset" aria-label="Filter hook events by outcome">
              <legend className="sr-only">Filter hook events by outcome</legend>
              {OUTCOME_FILTERS.map((f) => {
                const count = events.filter((e) => matchesOutcomeFilter(e.decision.outcome, f.id)).length;
                return (
                  <button
                    key={f.id}
                    type="button"
                    className="filter-pill"
                    aria-pressed={outcomeFilter === f.id}
                    onClick={() => setOutcomeFilter(f.id)}
                  >
                    <span>{f.label}</span>
                    <span className="muted-note tabular">{count}</span>
                  </button>
                );
              })}
            </fieldset>
            {filteredEvents.length === 0 ? (
              <div className="inset-well row-between">
                <span className="muted-note">No hook events match outcome filter {outcomeFilter}.</span>
                <button type="button" className="btn btn-sm" onClick={() => setOutcomeFilter('all')}>
                  Show all events
                </button>
              </div>
            ) : (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <caption className="sr-only">Hook events</caption>
                    <thead>
                      <tr>
                        <th scope="col">When</th>
                        <th scope="col">Hook</th>
                        <th scope="col">File</th>
                        <th scope="col">Outcome</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shownEvents.map((e) => (
                        <tr key={e.event_id}>
                          <td>
                            <FormattedDate iso={e.at} />
                          </td>
                          <td>
                            <code>{e.hook}</code>
                          </td>
                          <td>
                            {e.target_rel ? (
                              <code className="url-wrap">{e.target_rel}</code>
                            ) : (
                              <span className="muted-note">Not recorded</span>
                            )}
                          </td>
                          <td>
                            <StatusBadge
                              tone={outcomeTone(e.decision.outcome)}
                              icon={outcomeIcon(e.decision.outcome)}
                            >
                              {e.decision.outcome}
                            </StatusBadge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {remainingEvents > 0 && (
                  <div className="events-footer">
                    <span className="muted-note tabular">
                      Showing {shownEvents.length} of {filteredEvents.length} matching events
                    </span>
                    <button type="button" className="btn btn-sm" onClick={showMoreEvents}>
                      Show {Math.min(EVENTS_PAGE_SIZE, remainingEvents)} more
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function GrantOriginCell({
  g,
  readOnly,
  onConfirm,
  simulated,
}: {
  g: Grant;
  readOnly: boolean;
  onConfirm: () => void;
  simulated: boolean;
}) {
  const o = grantOrigin(g);
  if (!o) return <span className="muted-note">not recorded</span>;
  const markers = o.markers.length ? ` (${o.markers.join(', ')})` : '';
  if (!o.suspect) {
    return (
      <StatusBadge tone="allow" icon="shield">
        Human ({o.via})
      </StatusBadge>
    );
  }
  if (o.confirmed_by) {
    return (
      <div className="grant-origin-cell">
        <div className="row-tight">
          <StatusBadge tone="allow" icon="check">
            Human confirmed
          </StatusBadge>
          {o.markers.length > 0 && (
            <StatusBadge tone="warn" icon="warn">
              Agent markers
            </StatusBadge>
          )}
        </div>
        <p className="grant-origin-detail">
          Made via <code>{o.via}</code>
          {markers}, confirmed by <code>{o.confirmed_by}</code>
          {o.confirmed_at ? (
            <>
              {' '}
              at <FormattedDate iso={o.confirmed_at} />
            </>
          ) : null}
        </p>
      </div>
    );
  }
  return (
    <div className="grant-origin-cell">
      <StatusBadge tone="warn" icon="warn">
        Suspect, not applied until confirmed
      </StatusBadge>
      <p className="grant-origin-detail">
        Made via <code>{o.via}</code>
        {markers}.
      </p>
      {!readOnly && (
        <button type="button" className="btn btn-sm" onClick={onConfirm} data-action="confirm-grant">
          <span>Confirm grant</span>
          {simulated && <span className="sim">simulated</span>}
        </button>
      )}
    </div>
  );
}
