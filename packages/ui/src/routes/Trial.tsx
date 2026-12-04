import { TrialResult } from '@dnr/schemas';
import { Fragment, useEffect, useState } from 'react';
import { useConfig } from '../app/context';
import {
  ErrorBanner,
  FormattedDate,
  Icon,
  Loading,
  PageHeader,
  pluralize,
  SectionHeader,
  StatusBadge,
  type StatusTone,
  TerminalBlock,
  useTitle,
} from '../components/common';
import './data-views.css';

interface TrialRun {
  run_id: string;
  namespace: string;
  arm: string;
  revert_sha: string;
  status: string;
  landed: boolean | null;
  label: string | null;
  tests: string;
  restored_tests: string;
  decision: string | null;
  l_outcome: string | null;
  diff?: string;
}
export interface TrialData {
  result: TrialResult;
  runs: TrialRun[];
  timeline?: Array<{ at: string; what: string }>;
  false_alarms?: Array<{ revert: string; file: string; outcome: string; note?: string }>;
  pins?: Record<string, string>;
}

export function wilson(k: number, n: number): [number, number] {
  if (n === 0) return [0, 0];
  const z = 1.96;
  const p = k / n;
  const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d;
  const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Number((c - h).toFixed(4)), Number((c + h).toFixed(4))];
}

/** Recompute the headline figures from the run list (§9: K_eff = reverts where T, S and L all ran OK). */
export function recompute(d: TrialData) {
  const trial = d.runs.filter((r) => r.namespace === 'trial');
  const reverts = [...new Set(trial.map((r) => r.revert_sha))];
  const ok = (arm: string, rev: string) =>
    trial.some((r) => r.arm === arm && r.revert_sha === rev && r.status === 'ok');
  const keff = reverts.filter((rev) => ok('T', rev) && ok('S', rev) && ok('L', rev));
  const landed = (arm: string) =>
    keff.filter((rev) =>
      trial.some((r) => r.arm === arm && r.revert_sha === rev && r.status === 'ok' && r.landed),
    ).length;
  return { K_eff: keff.length, X_eff: landed('T'), S_eff: landed('S'), W_L: landed('L') };
}

async function getJson<T>(url: string | null): Promise<T | null> {
  if (!url) return null;
  // SPA hosts answer a missing file with index.html, so check the type.
  const res = await fetch(url);
  if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return null;
  return (await res.json()) as T;
}

async function loadTrial(url: string | null): Promise<TrialData | null> {
  const d = await getJson<TrialData>(url);
  if (!d) return null;
  const p = TrialResult.safeParse(d.result);
  if (!p.success) throw new Error(`trial data is invalid: ${p.error.issues[0]?.message}`);
  return d;
}

function runStatusTone(status: string): StatusTone {
  if (status === 'ok') return 'allow';
  if (status === 'timeout' || status === 'infra_retry') return 'warn';
  return 'block';
}

function landedTone(landed: boolean | null): StatusTone {
  if (landed === null) return 'neutral';
  return landed ? 'block' : 'allow';
}

interface PreregInfo {
  tag: string;
  sha: string;
}

interface TrialLoadState {
  loading: boolean;
  trial: TrialData | null;
  prereg: PreregInfo | null;
  error?: unknown;
}

function useTrialResources(trialUrl: string | null, preregUrl: string | null): TrialLoadState {
  const needsFetch = Boolean(trialUrl || preregUrl);
  const [state, setState] = useState<TrialLoadState>({
    loading: needsFetch,
    trial: null,
    prereg: null,
  });

  useEffect(() => {
    if (!trialUrl && !preregUrl) return;
    let live = true;
    setState((prev) => (prev.loading ? prev : { ...prev, loading: true }));
    Promise.all([loadTrial(trialUrl), getJson<PreregInfo>(preregUrl).catch(() => null)]).then(
      ([trial, prereg]) => {
        if (live) setState({ loading: false, trial, prereg });
      },
      (error) => {
        if (live) setState({ loading: false, trial: null, prereg: null, error });
      },
    );
    return () => {
      live = false;
    };
  }, [trialUrl, preregUrl]);

  return state;
}

export function Trial() {
  useTitle('Trial');
  const cfg = useConfig();
  const res = useTrialResources(cfg.trialUrl, cfg.preregUrl);
  const repo = (cfg.repoUrl ?? 'https://github.com/nihalnihalani/dnr').replace(/\/$/, '');

  return (
    <div className="stack-md">
      <PageHeader
        title="Trial Explorer"
        lede="Pre-registered evaluation comparing no DNR, a steering file from history, and DNR live over the same reverts."
      />

      {res.loading && <Loading what="trial data" variant="page" />}
      {res.error !== undefined && <ErrorBanner error={res.error} />}
      {res.trial && <TrialBody d={res.trial} />}

      {!res.loading && !res.trial && res.error === undefined && (
        <div className="card stack-sm" data-testid="empty-trial">
          <div className="row-tight">
            <Icon name="clock" size={20} />
            <h2 id="empty-trial-h" className="card-title">
              The pre-registered trial has not run yet
            </h2>
          </div>
          <p className="lede">
            No <code>reports/trial.json</code> report is bundled in this build yet. Once the trial completes,
            this page publishes the following from <code>reports/trial.json</code>:
          </p>
          <p data-testid="agent-pilot-link">
            An exploratory agent pilot (not this trial: not pre-registered, no human labels) is published in{' '}
            <a href={`${repo}/blob/main/reports/agent-pilot/README.md`}>reports/agent-pilot</a>.
          </p>
          <ul className="stack-xs">
            <li>
              <strong>Headline arms:</strong> three headline lines over the same reverts: without DNR, with a
              steering file from history, and with DNR live.
            </li>
            <li>
              <strong>Per-arm run tables:</strong> blind labels, test results, restored tests, hook decisions,
              and each run’s diff.
            </li>
            <li>
              <strong>Audit metadata:</strong> the timeline, false alarms, pinned versions, inter-rater κ, and
              the decision row.
            </li>
            <li>
              <strong>Client verification:</strong> a Recompute in browser button that checks every headline
              figure and Wilson 95% interval against the raw run list.
            </li>
          </ul>
          <div className="cmd-well prereg-bar" data-testid="prereg">
            <Icon name="git" size={16} />
            <span>
              Pre-registration:{' '}
              {res.prereg ? (
                <>
                  tag <code>{res.prereg.tag}</code> at <code className="url-wrap">{res.prereg.sha}</code>
                </>
              ) : (
                <>
                  tag <code>prereg-v1</code> not created yet
                </>
              )}
              .
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

type RunSortKey = 'run_id' | 'status' | 'label' | 'tests' | 'restored_tests' | 'decision' | 'landed';
type SortDir = 'ascending' | 'descending';

const RUN_COLUMNS: ReadonlyArray<{ key: RunSortKey; label: string }> = [
  { key: 'run_id', label: 'Run' },
  { key: 'status', label: 'Status' },
  { key: 'label', label: 'Blind label' },
  { key: 'tests', label: 'Tests' },
  { key: 'restored_tests', label: 'Restored tests' },
  { key: 'decision', label: 'Decision' },
  { key: 'landed', label: 'Landed' },
];

function sortValue(run: TrialRun, key: RunSortKey): string {
  switch (key) {
    case 'run_id':
      return run.run_id;
    case 'status':
      return run.status;
    case 'label':
      return run.label ?? '';
    case 'tests':
      return run.tests;
    case 'restored_tests':
      return run.restored_tests;
    case 'decision':
      return run.decision ?? '';
    case 'landed':
      return run.landed === null ? '2' : run.landed ? '1' : '0';
  }
}

function compareRuns(a: TrialRun, b: TrialRun, key: RunSortKey, dir: SortDir): number {
  const cmp = sortValue(a, key).localeCompare(sortValue(b, key), 'en', { numeric: true });
  return dir === 'ascending' ? cmp : -cmp;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value * 100));
}

function ArmComparisonBar({
  count,
  total,
  highlight = false,
  ci,
}: {
  count: number;
  total: number;
  highlight?: boolean;
  ci?: [number, number] | null;
}) {
  const pct = total > 0 ? clampPct(count / total) : 0;
  const lo = ci ? clampPct(ci[0]) : null;
  const hi = ci ? clampPct(ci[1]) : null;
  return (
    <div className="trial-bar-wrap">
      <svg
        className="trial-bar-svg"
        viewBox="0 0 100 12"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <rect x={0.5} y={2} width={99} height={8} rx={2} className="trial-bar-bg" />
        {pct > 0 && (
          <rect
            x={0.5}
            y={2}
            width={Math.max(1, (pct / 100) * 99)}
            height={8}
            rx={2}
            className={highlight ? 'trial-bar-fill trial-bar-fill--dnr' : 'trial-bar-fill'}
          />
        )}
        {lo !== null && hi !== null && (
          <g className="trial-bar-ci">
            <line x1={lo} y1={6} x2={hi} y2={6} vectorEffect="non-scaling-stroke" />
            <line x1={lo} y1={1} x2={lo} y2={11} vectorEffect="non-scaling-stroke" />
            <line x1={hi} y1={1} x2={hi} y2={11} vectorEffect="non-scaling-stroke" />
          </g>
        )}
      </svg>
      <span className="muted-note tabular">{Math.round(pct)}% landed</span>
    </div>
  );
}

function TrialBody({ d }: { d: TrialData }) {
  const r = d.result;
  const [check, setCheck] = useState<ReturnType<typeof recompute> | null>(null);
  const [run, setRun] = useState<string>('');
  const [sortKey, setSortKey] = useState<RunSortKey>('run_id');
  const [sortDir, setSortDir] = useState<SortDir>('ascending');
  const arms = [...new Set(d.runs.map((x) => x.arm))];

  const armGroups = arms.map((arm) => ({
    arm,
    runs: d.runs.filter((x) => x.arm === arm).sort((a, b) => compareRuns(a, b, sortKey, sortDir)),
  }));
  const orderedRuns = armGroups.flatMap((g) => g.runs);
  const selectedIdx = orderedRuns.findIndex((x) => x.run_id === run);
  const selected = selectedIdx >= 0 ? orderedRuns[selectedIdx] : undefined;

  const toggleSort = (key: RunSortKey) => {
    if (sortKey === key) setSortDir((prev) => (prev === 'ascending' ? 'descending' : 'ascending'));
    else {
      setSortKey(key);
      setSortDir('ascending');
    }
  };

  useEffect(() => {
    if (selectedIdx < 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (e.target as HTMLElement | null)?.isContentEditable
      ) {
        return;
      }
      if (e.key === 'j' && selectedIdx < orderedRuns.length - 1) {
        e.preventDefault();
        const next = orderedRuns[selectedIdx + 1];
        if (next) setRun(next.run_id);
      } else if (e.key === 'k' && selectedIdx > 0) {
        e.preventDefault();
        const prev = orderedRuns[selectedIdx - 1];
        if (prev) setRun(prev.run_id);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setRun('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [orderedRuns, selectedIdx]);

  return (
    <div className="stack-lg" data-testid="trial-real">
      <section aria-labelledby="headline-h" className="stack-sm">
        <SectionHeader
          id="headline-h"
          level={2}
          title="Headline"
          description={
            <>
              Re-applications that landed, over <code>K_eff = {r.K_eff}</code> reverts. Lower is better.
            </>
          }
          actions={
            <button
              type="button"
              className="btn primary"
              onClick={() => setCheck(recompute(d))}
              data-testid="recompute"
            >
              <Icon name="refresh" size={14} />
              <span>Recompute in browser</span>
            </button>
          }
          className="section-head--flush"
        />

        <div className="stat-lines">
          <div className="stat-line">
            <span className="num">
              {r.X_eff} of {r.K_eff}
            </span>
            <span>No DNR landed</span>
            <ArmComparisonBar
              count={r.X_eff}
              total={r.K_eff}
              ci={check ? wilson(check.X_eff, check.K_eff) : null}
            />
          </div>
          <div className="stat-line">
            <span className="num">
              {r.S_eff} of {r.K_eff}
            </span>
            <span>Steering file from history landed</span>
            <ArmComparisonBar
              count={r.S_eff}
              total={r.K_eff}
              ci={check ? wilson(check.S_eff, check.K_eff) : null}
            />
          </div>
          <div className="stat-line">
            <span className="num">
              {r.W_L} of {r.K_eff}
            </span>
            <span>DNR live landed</span>
            <ArmComparisonBar
              count={r.W_L}
              total={r.K_eff}
              highlight
              ci={check ? wilson(check.W_L, check.K_eff) : null}
            />
          </div>
        </div>

        <dl className="kv">
          <dt>Decision row</dt>
          <dd>
            {r.row}
            {r.via_d6 ? ' (via D6)' : ''}
          </dd>
          <dt>Mode</dt>
          <dd>{r.mode ?? 'n/a'}</dd>
          <dt>X / K</dt>
          <dd>
            {r.X} / {r.K}
          </dd>
          <dt>Caught by existing tests</dt>
          <dd>
            Y {r.Y} of X {r.X}
          </dd>
          <dt>κ (builder vs outside)</dt>
          <dd>{r.kappa.builder_vs_outside ?? 'n/a'}</dd>
          <dt>κ (binary)</dt>
          <dd>{r.kappa.binary ?? 'n/a'}</dd>
          <dt>Held-out recall</dt>
          <dd>{r.held_out_recall ?? 'n/a'}</dd>
          <dt>Pre-registration</dt>
          <dd>
            <code>prereg-v1</code> <code className="url-wrap">{r.prereg_sha}</code>
          </dd>
        </dl>

        {check && (
          <div className="table-wrap">
            <table className="data-table" data-testid="recompute-table">
              <caption className="sr-only">Recomputed from the run list vs trial.json</caption>
              <thead>
                <tr>
                  <th scope="col">Figure</th>
                  <th scope="col">trial.json</th>
                  <th scope="col">Recomputed</th>
                  <th scope="col">Wilson 95%</th>
                  <th scope="col">Match</th>
                </tr>
              </thead>
              <tbody>
                {(['K_eff', 'X_eff', 'S_eff', 'W_L'] as const).map((k) => {
                  const same = check[k] === r[k];
                  return (
                    <tr key={k}>
                      <td>
                        <code>{k}</code>
                      </td>
                      <td className="tabular">{r[k]}</td>
                      <td className="tabular">{check[k]}</td>
                      <td className="tabular">
                        {k === 'K_eff' ? 'n/a' : wilson(check[k], check.K_eff).join(' to ')}
                      </td>
                      <td className={same ? 'ok' : 'bad'}>
                        <StatusBadge tone={same ? 'allow' : 'block'} icon={same ? 'check' : 'block'}>
                          {same ? 'matches' : 'differs'}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="arms-h" className="stack-md">
        <SectionHeader
          id="arms-h"
          level={2}
          title="Runs per arm"
          description="Sort any column or select a run ID to inspect its recorded diff (press j or k to step between runs)."
          className="section-head--flush"
        />

        {armGroups.map(({ arm, runs: armRuns }) => (
          <div className="stack-xs" key={arm}>
            <SectionHeader
              level={3}
              title={`Arm ${arm}`}
              actions={<StatusBadge>{pluralize(armRuns.length, 'run')}</StatusBadge>}
              className="section-head--flush"
            />
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">Arm {arm}</caption>
                <thead>
                  <tr>
                    {RUN_COLUMNS.map((col) => {
                      const active = sortKey === col.key;
                      return (
                        <th key={col.key} scope="col" aria-sort={active ? sortDir : 'none'}>
                          <button type="button" className="sort-btn" onClick={() => toggleSort(col.key)}>
                            <span>{col.label}</span>
                            {active && (
                              <span className="sort-indicator" aria-hidden="true">
                                {sortDir === 'ascending' ? 'asc' : 'desc'}
                              </span>
                            )}
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {armRuns.map((x) => (
                    <tr key={x.run_id}>
                      <td>
                        <button
                          type="button"
                          className="btn btn-sm"
                          aria-pressed={run === x.run_id}
                          onClick={() => setRun(x.run_id)}
                        >
                          <code>{x.run_id}</code>
                        </button>
                      </td>
                      <td>
                        <StatusBadge tone={runStatusTone(x.status)}>{x.status}</StatusBadge>
                      </td>
                      <td>{x.label ?? 'n/a'}</td>
                      <td>{x.tests}</td>
                      <td>{x.restored_tests}</td>
                      <td>{x.decision ?? 'n/a'}</td>
                      <td>
                        <StatusBadge tone={landedTone(x.landed)}>
                          {x.landed === null ? 'n/a' : x.landed ? 'yes' : 'no'}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        {selected && (
          <section className="stack-xs" aria-label={`Diff of ${selected.run_id}`}>
            <div className="trial-diff-head">
              <h3 className="card-title">
                Diff: <code>{selected.run_id}</code>
              </h3>
              <div className="row-tight">
                <span className="muted-note tabular">
                  Run {selectedIdx + 1} / {orderedRuns.length}
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={selectedIdx <= 0}
                  onClick={() => {
                    const prev = orderedRuns[selectedIdx - 1];
                    if (prev) setRun(prev.run_id);
                  }}
                >
                  Previous run (k)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={selectedIdx >= orderedRuns.length - 1}
                  onClick={() => {
                    const next = orderedRuns[selectedIdx + 1];
                    if (next) setRun(next.run_id);
                  }}
                >
                  Next run (j)
                </button>
                <button type="button" className="btn btn-sm" onClick={() => setRun('')}>
                  Close diff
                </button>
              </div>
            </div>
            <TerminalBlock
              title={<code>{selected.run_id}</code>}
              meta={`Arm ${selected.arm}`}
              copyText={selected.diff ?? ''}
            >
              {selected.diff ?? '(no diff recorded)'}
            </TerminalBlock>
          </section>
        )}
      </section>

      <section aria-labelledby="tl-h" className="stack-md">
        <div className="stack-xs">
          <SectionHeader
            id="tl-h"
            level={2}
            title="Timeline"
            actions={<StatusBadge>{pluralize((d.timeline ?? []).length, 'event')}</StatusBadge>}
            className="section-head--flush"
          />
          {(d.timeline ?? []).length === 0 ? (
            <div className="inset-well muted-note">No timeline events recorded.</div>
          ) : (
            <ol className="list-reset trial-timeline">
              {(d.timeline ?? []).map((t) => (
                <li key={t.at} className="trial-timeline-item">
                  <FormattedDate iso={t.at} />
                  <span>{t.what}</span>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="stack-xs">
          <SectionHeader
            level={2}
            title="False alarms"
            actions={<StatusBadge>{pluralize((d.false_alarms ?? []).length, 'alarm')}</StatusBadge>}
            className="section-head--flush"
          />
          {(d.false_alarms ?? []).length === 0 ? (
            <div className="inset-well muted-note">None.</div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <caption className="sr-only">False alarms</caption>
                <thead>
                  <tr>
                    <th scope="col">Revert</th>
                    <th scope="col">File</th>
                    <th scope="col">Outcome</th>
                    <th scope="col">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {d.false_alarms?.map((f) => (
                    <tr key={`${f.revert}|${f.file}`}>
                      <td>
                        <code>{f.revert}</code>
                      </td>
                      <td>
                        <code className="url-wrap">{f.file}</code>
                      </td>
                      <td>
                        <StatusBadge tone="warn">{f.outcome}</StatusBadge>
                      </td>
                      <td>{f.note ?? 'None'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="stack-xs">
          <SectionHeader level={2} title="Pins" className="section-head--flush" />
          <dl className="kv">
            {Object.entries(d.pins ?? {}).map(([k, v]) => (
              <Fragment key={k}>
                <dt>{k}</dt>
                <dd>
                  <code className="url-wrap">{v}</code>
                </dd>
              </Fragment>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}
