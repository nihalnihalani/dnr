import { useState } from 'react';
import { useConfig } from '../app/context';
import { Link } from '../app/router';
import {
  CopyButton,
  EmptyState,
  ErrorBanner,
  Icon,
  Loading,
  PageHeader,
  pluralize,
  SectionHeader,
  StatusBadge,
  useAsync,
  useTitle,
} from '../components/common';
import './data-views.css';

interface KiroRow {
  surface: string;
  file: string;
  what: string;
  history: string[];
}

function slugify(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function splitCommit(entry: string): { sha: string | null; subject: string } {
  const m = entry.match(/^([0-9a-f]{7,40})\s+(.+)$/);
  return m ? { sha: m[1] ?? null, subject: m[2] ?? entry } : { sha: null, subject: entry };
}

function matchesQuery(row: KiroRow, needle: string): boolean {
  if (!needle) return true;
  return (
    row.file.toLowerCase().includes(needle) ||
    row.surface.toLowerCase().includes(needle) ||
    row.what.toLowerCase().includes(needle) ||
    row.history.some((h) => h.toLowerCase().includes(needle))
  );
}

export function Kiro() {
  useTitle('How Kiro built it');
  const cfg = useConfig();
  const [query, setQuery] = useState('');
  const q = useAsync(async () => {
    const res = await fetch(cfg.kiroUrl);
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return null;
    return (await res.json()) as { rows: KiroRow[] };
  }, []);

  const rows = q.data?.rows ?? [];
  const needle = query.trim().toLowerCase();
  const filteredRows = needle ? rows.filter((r) => matchesQuery(r, needle)) : rows;
  const surfaces = [...new Set(filteredRows.map((r) => r.surface))];
  const allSurfacesCount = new Set(rows.map((r) => r.surface)).size;
  const repoBase = cfg.repoUrl ? cfg.repoUrl.replace(/\/$/, '') : '';

  return (
    <div className="stack-md">
      <PageHeader
        title="How Kiro built it"
        lede={
          <>
            Each Kiro surface, the file in this repository that uses it, and what it does. Generated from{' '}
            <code>.kiro/</code> and <code>powers/</code> at build time, with each file’s latest commits.
          </>
        }
        meta={
          q.data ? (
            <>
              <StatusBadge tone="neutral">{pluralize(allSurfacesCount, 'surface')}</StatusBadge>
              <StatusBadge tone="neutral">{pluralize(rows.length, 'artifact')}</StatusBadge>
            </>
          ) : undefined
        }
      />

      {q.loading && <Loading what="Kiro artifacts" variant="table" />}
      {q.error !== undefined && <ErrorBanner error={q.error} />}

      {!q.loading && !q.data && q.error === undefined && (
        <EmptyState
          icon="terminal"
          title="No Kiro artifact index in this build"
          testId="empty-kiro"
          description={
            <p>
              Run <code>pnpm -F @dnr/playground build</code> from the repository to generate the Kiro artifact
              index from <code>.kiro/</code> and <code>powers/</code>.
            </p>
          }
          action={
            <CopyButton text="pnpm -F @dnr/playground build" label="Copy build command" compact={false} />
          }
        />
      )}

      {rows.length > 0 && (
        <div className="kiro-filter-bar">
          <div className="field">
            <label htmlFor="kiro-filter">Filter artifacts</label>
            <div className="kiro-filter-row">
              <input
                id="kiro-filter"
                className="kiro-filter-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by file path, surface, or description"
              />
              {needle && (
                <button type="button" className="btn btn-sm" onClick={() => setQuery('')}>
                  Clear filter
                </button>
              )}
              {needle && (
                <span className="muted-note tabular" role="status" aria-live="polite">
                  Showing {pluralize(filteredRows.length, 'artifact')}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {surfaces.length > 0 && (
        <nav aria-label="Kiro surfaces" className="kiro-jump">
          {surfaces.map((s) => {
            const count = filteredRows.filter((r) => r.surface === s).length;
            return (
              <a key={s} href={`#k-${slugify(s)}`} className="kiro-jump-link">
                <span>{s}</span>
                <span className="muted-note tabular">{count}</span>
              </a>
            );
          })}
        </nav>
      )}

      {rows.length > 0 && filteredRows.length === 0 && (
        <EmptyState
          icon="info"
          title="No matching Kiro artifacts"
          description={
            <p>
              No files match <code>{query.trim()}</code>.
            </p>
          }
          action={
            <button type="button" className="btn" onClick={() => setQuery('')}>
              Clear filter
            </button>
          }
        />
      )}

      <div className="stack-lg">
        {surfaces.map((s) => {
          const surfaceRows = filteredRows.filter((r) => r.surface === s);
          const headingId = `k-${slugify(s)}`;
          return (
            <section key={s} aria-labelledby={headingId} className="stack-sm">
              <SectionHeader
                id={headingId}
                level={2}
                title={s}
                actions={<StatusBadge>{pluralize(surfaceRows.length, 'file')}</StatusBadge>}
                className="section-head--flush"
              />
              <div className="table-wrap">
                <table className="data-table">
                  <caption className="sr-only">{s} files</caption>
                  <thead>
                    <tr>
                      <th scope="col">File</th>
                      <th scope="col">What it does</th>
                      <th scope="col">What changed (git)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {surfaceRows.map((r) => (
                      <tr key={r.file}>
                        <td>
                          <div className="kiro-file-cell">
                            <span className="kiro-file-path">
                              {repoBase ? (
                                <a href={`${repoBase}/blob/main/${r.file}`} className="meta-link-anchor">
                                  <code>{r.file}</code>
                                  <Icon name="external" size={14} />
                                </a>
                              ) : (
                                <code>{r.file}</code>
                              )}
                            </span>
                            <div className="kiro-file-actions">
                              <CopyButton text={r.file} label="Copy" />
                              {r.file === '.kiro/hooks/dnr-pre-write.json' && (
                                <Link to="/replay?example=original-change" className="btn btn-sm primary">
                                  <Icon name="play" size={14} />
                                  <span>Try in /replay</span>
                                </Link>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>{r.what}</td>
                        <td>
                          {r.history.length > 0 ? (
                            <ul className="list-reset kiro-commits">
                              {r.history.map((entry, idx) => {
                                const c = splitCommit(entry);
                                return (
                                  // biome-ignore lint/suspicious/noArrayIndexKey: ordered git log entries
                                  <li key={idx} className="kiro-commit-item">
                                    {c.sha && <code className="kiro-commit-sha">{c.sha}</code>}
                                    <span>{c.subject}</span>
                                  </li>
                                );
                              })}
                            </ul>
                          ) : (
                            <span className="muted-note">Not committed yet</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
