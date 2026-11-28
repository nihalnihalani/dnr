import { useEffect, useRef, useState } from 'react';
import { useConfig } from '../app/context';
import { Link } from '../app/router';
import {
  Banner,
  CopyButton,
  ErrorBanner,
  FormattedDate,
  Icon,
  Loading,
  PageHeader,
  pluralize,
  StatusBadge,
  type StatusTone,
  useAsync,
  useTitle,
} from '../components/common';
import { Headstone, orderName } from '../components/Headstone';
import { StateActions } from '../components/StateActions';
import { DRIFT_INFO, graveyardSummary, STATE_INFO, stateLabel } from '../model/states';
import type { BoardUpdateKind, EffectiveStatus, OrderRow } from '../model/types';
import './showcase.css';

type FilterKey = 'all' | EffectiveStatus | 'drift';
type ViewMode = 'yard' | 'table';
type SortColumn = 'order' | 'state' | 'file' | 'reverted';
type SortDir = 'asc' | 'desc';

const FILTER_ORDER: EffectiveStatus[] = ['approved', 'draft', 'violated', 'relanded', 'stale', 'retired'];
const VALID_FILTERS = new Set<string>(['all', 'drift', ...FILTER_ORDER]);

const FILTER_SHORT_LABEL: Record<EffectiveStatus, string> = {
  draft: 'Draft',
  approved: 'Approved',
  retired: 'Retired',
  stale: 'Stale',
  relanded: 'Re-landed',
  violated: 'Violated',
};

const STATE_TONE: Record<EffectiveStatus, StatusTone> = {
  draft: 'neutral',
  approved: 'allow',
  retired: 'neutral',
  stale: 'warn',
  relanded: 'warn',
  violated: 'block',
};

function readInitialQuery(): { filter: FilterKey; view: ViewMode } {
  try {
    const sp = new URLSearchParams(window.location.search);
    const rawState = sp.get('state') ?? 'all';
    const rawView = sp.get('view') ?? 'yard';
    return {
      filter: VALID_FILTERS.has(rawState) ? (rawState as FilterKey) : 'all',
      view: rawView === 'table' ? 'table' : 'yard',
    };
  } catch {
    return { filter: 'all', view: 'yard' };
  }
}

function writeQuery(filter: FilterKey, view: ViewMode) {
  try {
    const url = new URL(window.location.href);
    if (filter === 'all') url.searchParams.delete('state');
    else url.searchParams.set('state', filter);
    if (view === 'yard') url.searchParams.delete('view');
    else url.searchParams.set('view', view);
    const next = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(null, '', next);
  } catch {
    // Ignore history restrictions in non-browser environments.
  }
}

function primaryFile(row: OrderRow): string {
  const files = Array.from(new Set(row.order.units.map((u) => u.file).filter(Boolean)));
  if (files.length === 0) return 'No file recorded';
  return files.length > 1 ? `${files[0]} +${files.length - 1}` : (files[0] as string);
}

function rowSignature(row: OrderRow): string {
  return `${row.effective}|${row.drift ? '1' : '0'}|${row.order.updated_at}|${row.violation?.commit ?? ''}`;
}

export function Graveyard() {
  useTitle('Graveyard');
  const cfg = useConfig();
  const initial = readInitialQuery();
  const [msg, setMsg] = useState('');
  const [liveMsg, setLiveMsg] = useState('');
  const [highlighted, setHighlighted] = useState<ReadonlySet<string>>(() => new Set());
  const [filter, setFilterState] = useState<FilterKey>(initial.filter);
  const [view, setViewState] = useState<ViewMode>(initial.view);
  const [paused, setPaused] = useState(false);
  const q = useAsync(() => cfg.adapter.listOrders(), []);

  const reloadRef = useRef(q.reload);
  reloadRef.current = q.reload;
  const pendingLiveRef = useRef<BoardUpdateKind | null>(null);
  const prevSnapshotRef = useRef<Map<string, string> | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  const readyForLive = Boolean(q.data) && q.error === undefined;

  useEffect(() => {
    if (!readyForLive || !cfg.adapter.subscribe) return;
    return cfg.adapter.subscribe((kind) => {
      pendingLiveRef.current = kind;
      reloadRef.current();
    });
  }, [cfg.adapter, readyForLive]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!q.data) return;
    const nextSnapshot = new Map<string, string>();
    for (const row of q.data) nextSnapshot.set(row.order.id, rowSignature(row));

    const prev = prevSnapshotRef.current;
    const liveKind = pendingLiveRef.current;
    prevSnapshotRef.current = nextSnapshot;

    if (!prev || !liveKind) return;
    pendingLiveRef.current = null;

    const changed = q.data.filter((row) => prev.get(row.order.id) !== nextSnapshot.get(row.order.id));
    if (changed.length > 0) {
      setHighlighted(new Set(changed.map((row) => row.order.id)));
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = window.setTimeout(() => {
        setHighlighted(new Set());
        highlightTimerRef.current = null;
      }, 2200);

      const violated = changed.find((row) => row.effective === 'violated');
      if (violated) {
        setLiveMsg(`Live update: order ${violated.order.id} violated by an agent write.`);
      } else {
        setLiveMsg(`Live update: ${pluralize(changed.length, 'order')} refreshed from the local board.`);
      }
    } else if (liveKind === 'events') {
      setLiveMsg('Live update: hook event recorded on the local board.');
    }
  }, [q.data]);

  const setFilter = (next: FilterKey) => {
    setFilterState(next);
    writeQuery(next, view);
  };

  const setView = (next: ViewMode) => {
    setViewState(next);
    writeQuery(filter, next);
  };

  const onChange = (m: string) => {
    pendingLiveRef.current = null;
    setMsg(m);
    q.reload();
  };

  return (
    <>
      <PageHeader
        title="The graveyard"
        lede="Every headstone is a change that was tried and reverted. The epitaph is why. An approved order stops an agent from resurrecting it."
      />
      {cfg.adapter.simulated && (
        <Banner kind="info" title="Playground" testId="banner-simulated">
          <div className="stack-xs">
            <p>
              These are the real orders built from Django’s reverts with <code>dnr orders build</code>, in the
              status <code>dnr orders list</code> computed for them. Actions here are{' '}
              <strong>simulated</strong>: they run in this browser only and are stored in its local storage,
              never in the repository.
            </p>
            <div>
              <button
                type="button"
                className="btn btn-sm"
                data-action="reset-real"
                onClick={() => {
                  cfg.sim.reset();
                  cfg.clock.reset();
                  setFilter('all');
                  onChange('Reset to the real state: every order is back to its status as built.');
                }}
              >
                <Icon name="reset" size={14} />
                <span>Reset to the real state</span>
              </button>
            </div>
          </div>
        </Banner>
      )}
      <p className="sr-only" aria-live="polite" role="status">
        {msg}
      </p>
      <p className="sr-only" aria-live="polite">
        {liveMsg}
      </p>
      {msg && (
        <div className="yard-feedback" aria-hidden="true">
          <Icon name="check" size={14} />
          <span>{msg}</span>
        </div>
      )}
      <ul className="legend" aria-label="Legend">
        {Object.entries(STATE_INFO).map(([k, v]) => (
          <li key={k}>
            <span className={`legend-swatch legend-swatch--${v.visual}`} aria-hidden="true" />
            <span className="legend-item-text">
              <strong className="legend-item-name">{v.visual}</strong>: {v.label}
            </span>
          </li>
        ))}
        <li>
          <span className="legend-swatch legend-swatch--drift" aria-hidden="true" />
          <span className="legend-item-text">
            <strong className="legend-item-name">red border</strong>: {DRIFT_INFO.label}
          </span>
        </li>
      </ul>
      {q.loading && !q.data && <Loading what="orders" variant="yard" />}
      {q.error !== undefined && <ErrorBanner error={q.error} />}
      {q.data && (
        <Yard
          rows={q.data}
          scanFoundZero={false}
          filter={filter}
          view={view}
          paused={paused}
          isLive={cfg.adapter.kind === 'api'}
          highlighted={highlighted}
          onFilterChange={setFilter}
          onViewChange={setView}
          onTogglePaused={() => setPaused((p) => !p)}
          onChange={onChange}
        />
      )}
    </>
  );
}

function Yard({
  rows,
  scanFoundZero,
  filter,
  view,
  paused,
  isLive,
  highlighted,
  onFilterChange,
  onViewChange,
  onTogglePaused,
  onChange,
}: {
  rows: OrderRow[];
  scanFoundZero: boolean;
  filter: FilterKey;
  view: ViewMode;
  paused: boolean;
  isLive: boolean;
  highlighted: ReadonlySet<string>;
  onFilterChange: (next: FilterKey) => void;
  onViewChange: (next: ViewMode) => void;
  onTogglePaused: () => void;
  onChange: (m: string) => void;
}) {
  const cfg = useConfig();
  const [sortCol, setSortCol] = useState<SortColumn>('reverted');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const summary = graveyardSummary(rows, { scanFoundZero });
  const allRetired = rows.length > 0 && rows.every((x) => x.effective === 'retired');

  const countsByState = new Map<EffectiveStatus, number>();
  let driftCount = 0;
  for (const r of rows) {
    countsByState.set(r.effective, (countsByState.get(r.effective) ?? 0) + 1);
    if (r.drift) driftCount += 1;
  }

  const activeStates = FILTER_ORDER.filter((st) => (countsByState.get(st) ?? 0) > 0);
  const filterStillValid =
    filter === 'all' || (filter === 'drift' ? driftCount > 0 : (countsByState.get(filter) ?? 0) > 0);
  const activeFilter: FilterKey = filterStillValid ? filter : 'all';

  const visibleRows =
    activeFilter === 'all'
      ? rows
      : activeFilter === 'drift'
        ? rows.filter((r) => r.drift)
        : rows.filter((r) => r.effective === activeFilter);

  const enforcedCount = (countsByState.get('approved') ?? 0) + (countsByState.get('violated') ?? 0);

  const toggleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir(col === 'reverted' ? 'desc' : 'asc');
    }
  };

  const sortedRows = [...visibleRows].sort((a, b) => {
    const factor = sortDir === 'asc' ? 1 : -1;
    switch (sortCol) {
      case 'order':
        return a.order.id.localeCompare(b.order.id) * factor;
      case 'state':
        return a.effective.localeCompare(b.effective) * factor;
      case 'file':
        return primaryFile(a).localeCompare(primaryFile(b)) * factor;
      default: {
        const ta = Date.parse(a.order.created_at);
        const tb = Date.parse(b.order.created_at);
        return ((Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0)) * factor;
      }
    }
  });

  const ariaSortFor = (col: SortColumn): 'ascending' | 'descending' | 'none' =>
    sortCol === col ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <div className="stack-sm">
      {rows.length > 0 && (
        <div className="yard-toolbar">
          <fieldset className="filter-bar fieldset-reset">
            <legend className="sr-only">Filter headstones by state</legend>
            <button
              type="button"
              className="filter-pill"
              aria-pressed={activeFilter === 'all'}
              onClick={() => onFilterChange('all')}
            >
              <span>All</span>
              <span className="filter-pill-count">{rows.length}</span>
            </button>
            {activeStates.map((st) => (
              <button
                key={st}
                type="button"
                className="filter-pill"
                aria-pressed={activeFilter === st}
                onClick={() => onFilterChange(st)}
              >
                <span
                  className={`legend-swatch legend-swatch--${STATE_INFO[st].visual}`}
                  aria-hidden="true"
                />
                <span>{FILTER_SHORT_LABEL[st]}</span>
                <span className="filter-pill-count">{countsByState.get(st) ?? 0}</span>
              </button>
            ))}
            {driftCount > 0 && (
              <button
                type="button"
                className="filter-pill"
                aria-pressed={activeFilter === 'drift'}
                onClick={() => onFilterChange('drift')}
              >
                <span className="legend-swatch legend-swatch--drift" aria-hidden="true" />
                <span>{DRIFT_INFO.label}</span>
                <span className="filter-pill-count">{driftCount}</span>
              </button>
            )}
          </fieldset>

          <div className="yard-controls">
            {isLive && (
              <span className="live-pill" data-testid="yard-live">
                <span className="live-dot" aria-hidden="true" />
                <span>Live</span>
              </span>
            )}
            <div className="yard-summary-meta">
              <span>{pluralize(rows.length, 'order')}</span>
              <span aria-hidden="true">/</span>
              <span>{pluralize(enforcedCount, 'enforced', 'enforced')}</span>
            </div>
            <fieldset className="view-toggle fieldset-reset">
              <legend className="sr-only">Graveyard layout</legend>
              <button
                type="button"
                className="view-toggle-btn"
                aria-pressed={view === 'yard'}
                onClick={() => onViewChange('yard')}
              >
                Headstones
              </button>
              <button
                type="button"
                className="view-toggle-btn"
                aria-pressed={view === 'table'}
                onClick={() => onViewChange('table')}
              >
                Table
              </button>
            </fieldset>
            {view === 'yard' && (
              <button type="button" className="filter-pill" aria-pressed={paused} onClick={onTogglePaused}>
                <span>{paused ? 'Resume atmosphere' : 'Pause atmosphere'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {view === 'table' && summary.kind !== 'no-orders' && summary.kind !== 'no-reverts' ? (
        <section className="stack-sm" aria-label="Orders table">
          {summary.kind === 'drafts-only' && (
            <Banner kind="warn" title={summary.label} testId="banner-drafts-only">
              Nothing is enforced yet. Review drafts: approve the ones whose reason is right.
            </Banner>
          )}
          {allRetired && (
            <Banner kind="info" title="Every order is retired" testId="banner-all-retired">
              Nothing is enforced. Unretire an order to review it again.
            </Banner>
          )}
          <div className="yard-table-shell">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col" aria-sort={ariaSortFor('order')}>
                      <button type="button" className="sort-btn" onClick={() => toggleSort('order')}>
                        <span>Order</span>
                        {sortCol === 'order' && (
                          <span className="sort-ind" aria-hidden="true">
                            {sortDir === 'asc' ? '↑' : '↓'}
                          </span>
                        )}
                      </button>
                    </th>
                    <th scope="col" aria-sort={ariaSortFor('state')}>
                      <button type="button" className="sort-btn" onClick={() => toggleSort('state')}>
                        <span>State</span>
                        {sortCol === 'state' && (
                          <span className="sort-ind" aria-hidden="true">
                            {sortDir === 'asc' ? '↑' : '↓'}
                          </span>
                        )}
                      </button>
                    </th>
                    <th scope="col" aria-sort={ariaSortFor('file')}>
                      <button type="button" className="sort-btn" onClick={() => toggleSort('file')}>
                        <span>File</span>
                        {sortCol === 'file' && (
                          <span className="sort-ind" aria-hidden="true">
                            {sortDir === 'asc' ? '↑' : '↓'}
                          </span>
                        )}
                      </button>
                    </th>
                    <th scope="col" aria-sort={ariaSortFor('reverted')}>
                      <button type="button" className="sort-btn" onClick={() => toggleSort('reverted')}>
                        <span>Reverted</span>
                        {sortCol === 'reverted' && (
                          <span className="sort-ind" aria-hidden="true">
                            {sortDir === 'asc' ? '↑' : '↓'}
                          </span>
                        )}
                      </button>
                    </th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedRows.map((row) => (
                    <tr
                      key={row.order.id}
                      className={highlighted.has(row.order.id) ? 'yard-row--updated' : undefined}
                    >
                      <td>
                        <div className="yard-table-order">
                          <Link className="yard-table-name" to={`/orders/${row.order.id}`}>
                            {orderName(row.order)}
                          </Link>
                          <span className="muted-note">{row.order.id}</span>
                          <span className="yard-table-reason">
                            {row.order.reason?.trim() || 'No reason recorded'}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="stack-xs">
                          <StatusBadge tone={STATE_TONE[row.effective]}>{stateLabel(row)}</StatusBadge>
                          {row.drift && <StatusBadge tone="drift">{DRIFT_INFO.label}</StatusBadge>}
                        </div>
                      </td>
                      <td className="yard-table-file">{primaryFile(row)}</td>
                      <td>
                        <FormattedDate iso={row.order.created_at} />
                      </td>
                      <td>
                        <StateActions row={row} adapter={cfg.adapter} onChange={onChange} compact />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ) : (
        <section className={paused ? 'yard yard--paused' : 'yard'} aria-label="Headstones">
          <div className="moon" aria-hidden="true" />
          <div className="mist" aria-hidden="true" />
          {summary.kind === 'no-orders' || summary.kind === 'no-reverts' ? (
            <div className="empty-yard" data-testid={`empty-${summary.kind}`}>
              <div className="lone" aria-hidden="true" />
              <h2>{summary.label}</h2>
              <p>
                {summary.kind === 'no-reverts' ? 'Mark a commit by hand with ' : 'Next: run '}
                <code>{summary.next}</code>
              </p>
              <div className="empty-yard-actions">
                <CopyButton text={summary.next} label="Copy command" />
              </div>
            </div>
          ) : (
            <>
              {(summary.kind === 'drafts-only' || allRetired) && (
                <div className="yard-banner-slot">
                  {summary.kind === 'drafts-only' && (
                    <Banner kind="warn" title={summary.label} testId="banner-drafts-only">
                      Nothing is enforced yet. Review drafts: approve the ones whose reason is right.
                    </Banner>
                  )}
                  {allRetired && (
                    <Banner kind="info" title="Every order is retired" testId="banner-all-retired">
                      Nothing is enforced. Unretire an order to review it again.
                    </Banner>
                  )}
                </div>
              )}
              {visibleRows.length === 0 ? (
                <div className="yard-filtered-empty">
                  <p>No headstones match the current filter.</p>
                  <button type="button" className="btn btn-sm" onClick={() => onFilterChange('all')}>
                    Show all orders
                  </button>
                </div>
              ) : (
                <ul className="plots">
                  {visibleRows.map((row) => (
                    <li
                      className={highlighted.has(row.order.id) ? 'plot plot--updated' : 'plot'}
                      key={row.order.id}
                    >
                      <Headstone row={row} />
                      <div className="stone-plinth" aria-hidden="true" />
                      <div className="mound" aria-hidden="true" />
                      <StateActions row={row} adapter={cfg.adapter} onChange={onChange} compact />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
