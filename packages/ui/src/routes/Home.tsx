import { useState } from 'react';
import { useConfig } from '../app/context';
import { Link } from '../app/router';
import {
  CopyButton,
  Icon,
  SectionHeader,
  StatusBadge,
  TerminalBlock,
  useAsync,
  useTitle,
} from '../components/common';
import './showcase.css';

/** A real run of the built CLI, recorded by apps/playground/scripts/capture-cli.ts. */
export interface CliCapture {
  command: string;
  checkout: string;
  exit_code: number;
  stderr: string;
  stdout: string;
  captured_at: string;
  dnr_version: string;
}

type OutcomeKey = 'block' | 'warn' | 'allow';
type SetupKey = 'kiro' | 'cli' | 'gha';

const OUTCOME_INFO: Record<
  OutcomeKey,
  {
    label: string;
    rule: string;
    detail: string;
    actionLabel: string;
  }
> = {
  block: {
    label: 'BLOCK',
    rule: 'score >= 0.60, exit 2',
    detail: 'Refuses the agent write before the file changes and prints the revert reason to stderr.',
    actionLabel: 'Test BLOCK in Play',
  },
  warn: {
    label: 'WARN',
    rule: 'hard negative, warn once',
    detail: 'Flags an overlapping edit or stale/re-landed order once per session without blocking.',
    actionLabel: 'Test WARN in Play',
  },
  allow: {
    label: 'ALLOW',
    rule: 'draft or Allow once, exit 0',
    detail: 'Draft orders, unrelated edits, and active one-hour grants pass with zero friction.',
    actionLabel: 'Test ALLOW in Play',
  },
};

const SETUP_SNIPPETS: Record<SetupKey, { label: string; code: string; note: string }> = {
  kiro: {
    label: 'Kiro',
    code: 'dnr init\ndnr scan\ndnr board',
    note: 'Writes .kiro/hooks/dnr-pre-write.json, mines reverts into drafts, and opens the local board.',
  },
  cli: {
    label: 'Local CLI',
    code: 'dnr orders build\ndnr orders list\ndnr check --hook kiro < event.json',
    note: 'Runs offline against .dnr/orders/*.json committed in your repository.',
  },
  gha: {
    label: 'GitHub Actions',
    code: '- uses: nihalnihalani/dnr-crew@v1\n  with:\n    orders-dir: .dnr/orders',
    note: 'Checks pull requests against committed DNR orders and posts a signed status summary.',
  },
};

const SAMPLE_TOKENS = ['isinstance', 'self', 'group_by', 'order_by', 'extra_order_by', 'issubset'];

async function loadCapture(url: string | null): Promise<CliCapture | null> {
  if (!url) return null;
  const res = await fetch(url);
  if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return null;
  return (await res.json()) as CliCapture;
}

function safeDay(iso: string | null | undefined): string {
  if (!iso) return 'Unknown date';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms) || ms <= 0) return 'Unknown date';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function Capture({ c }: { c: CliCapture }) {
  return (
    <TerminalBlock
      testId="cli-capture"
      title={`Recorded ${safeDay(c.captured_at)}`}
      meta={`dnr ${c.dnr_version}, exit ${c.exit_code}`}
      copyText={c.command}
      caption={
        <>
          Real output of the built <code>dnr</code> CLI on {c.checkout}, captured by{' '}
          <code>apps/playground/scripts/capture-cli.ts</code>.
        </>
      }
    >
      <span className="prompt">$ {c.command}</span>
      {'\n'}
      {c.stdout}
      <span className="err">{c.stderr}</span>
    </TerminalBlock>
  );
}

/** Honest interactive architectural schematic of DNR's 3-step enforcement flow (no fake metrics, no .terminal). */
function EnforcementSchematic({ caseId }: { caseId: string }) {
  const [outcome, setOutcome] = useState<OutcomeKey>('block');
  const active = OUTCOME_INFO[outcome];

  return (
    <figure className="showcase-schematic">
      <div className="showcase-schematic-head">
        <span className="showcase-schematic-title">
          <Icon name="shield" size={16} />
          <span>PreToolUse enforcement path</span>
        </span>
        <fieldset className="schematic-tabs fieldset-reset">
          <legend className="sr-only">Inspect gate outcome</legend>
          {(['block', 'warn', 'allow'] as const).map((key) => (
            <button
              key={key}
              type="button"
              className={`schematic-tab schematic-tab--${key}`}
              aria-pressed={outcome === key}
              onClick={() => setOutcome(key)}
            >
              {OUTCOME_INFO[key].label}
            </button>
          ))}
        </fieldset>
      </div>
      <div className="showcase-schematic-canvas">
        <svg
          className="showcase-schematic-svg"
          viewBox="0 0 460 308"
          role="img"
          aria-label={`Architecture diagram highlighting ${active.label} (${active.rule}): 1. Git revert mined by dnr scan into a token fingerprint. 2. Approved order saved in .dnr/orders/. 3. Kiro PreToolUse hook scores each agent write and returns BLOCK with exit 2, WARN once, or ALLOW with exit 0.`}
        >
          <defs>
            <marker
              id="dnr-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 1 1.5 L 8.5 5 L 1 8.5" fill="none" stroke="var(--rule-hover)" strokeWidth="1.6" />
            </marker>
          </defs>

          {/* Step 1: Revert */}
          <rect
            x="16"
            y="14"
            width="428"
            height="64"
            rx="8"
            fill="var(--surface-1)"
            stroke="var(--rule-strong)"
            strokeWidth="1"
          />
          <rect x="16" y="14" width="4" height="64" rx="2" fill="var(--stone)" />
          <text
            x="34"
            y="38"
            fill="var(--ink)"
            fontSize="13.5"
            fontWeight="600"
            fontFamily="var(--font-sans)"
          >
            1. Revert in git history
          </text>
          <text x="34" y="59" fill="var(--ink-muted)" fontSize="11.5" fontFamily="var(--font-mono)">
            dnr scan: tree-sitter token diff per function
          </text>

          {/* Connector 1 -> 2 */}
          <line
            x1="230"
            y1="78"
            x2="230"
            y2="104"
            stroke="var(--rule-hover)"
            strokeWidth="1.5"
            markerEnd="url(#dnr-arrow)"
          />

          {/* Step 2: Order */}
          <rect
            x="16"
            y="108"
            width="428"
            height="64"
            rx="8"
            fill="var(--surface-1)"
            stroke="var(--accent-line)"
            strokeWidth="1"
          />
          <rect x="16" y="108" width="4" height="64" rx="2" fill="var(--accent)" />
          <text
            x="34"
            y="132"
            fill="var(--ink)"
            fontSize="13.5"
            fontWeight="600"
            fontFamily="var(--font-sans)"
          >
            2. Human-approved order
          </text>
          <text x="34" y="153" fill="var(--ink-muted)" fontSize="11.5" fontFamily="var(--font-mono)">
            .dnr/orders/dnr-&lt;sha&gt;.json: reason, links, status
          </text>

          {/* Connector 2 -> 3 */}
          <line
            x1="230"
            y1="172"
            x2="230"
            y2="198"
            stroke="var(--rule-hover)"
            strokeWidth="1.5"
            markerEnd="url(#dnr-arrow)"
          />

          {/* Step 3: Gate Container */}
          <rect
            x="16"
            y="202"
            width="428"
            height="92"
            rx="8"
            fill="var(--surface-1)"
            stroke="var(--rule-strong)"
            strokeWidth="1"
          />
          <text x="32" y="224" fill="var(--ink)" fontSize="13" fontWeight="600" fontFamily="var(--font-sans)">
            3. PreToolUse gate scores the incoming write
          </text>

          {/* BLOCK branch */}
          <g className="schematic-branch">
            <rect
              x="32"
              y="238"
              width="124"
              height="42"
              rx="6"
              fill={outcome === 'block' ? 'var(--status-block-bg)' : 'var(--surface-code)'}
              stroke={outcome === 'block' ? 'var(--status-block)' : 'var(--rule)'}
              strokeWidth={outcome === 'block' ? '2' : '1'}
            />
            <text
              x="44"
              y="256"
              fill={outcome === 'block' ? 'var(--status-block)' : 'var(--ink-2)'}
              fontSize="12"
              fontWeight="700"
              fontFamily="var(--font-mono)"
            >
              BLOCK
            </text>
            <text
              x="44"
              y="271"
              fill={outcome === 'block' ? 'var(--ink)' : 'var(--ink-muted)'}
              fontSize="10.5"
              fontFamily="var(--font-sans)"
            >
              Exit 2 + reason
            </text>
          </g>

          {/* WARN branch */}
          <g className="schematic-branch">
            <rect
              x="168"
              y="238"
              width="124"
              height="42"
              rx="6"
              fill={outcome === 'warn' ? 'var(--status-warn-bg)' : 'var(--surface-code)'}
              stroke={outcome === 'warn' ? 'var(--status-warn)' : 'var(--rule)'}
              strokeWidth={outcome === 'warn' ? '2' : '1'}
            />
            <text
              x="180"
              y="256"
              fill={outcome === 'warn' ? 'var(--status-warn)' : 'var(--ink-2)'}
              fontSize="12"
              fontWeight="700"
              fontFamily="var(--font-mono)"
            >
              WARN
            </text>
            <text
              x="180"
              y="271"
              fill={outcome === 'warn' ? 'var(--ink)' : 'var(--ink-muted)'}
              fontSize="10.5"
              fontFamily="var(--font-sans)"
            >
              Hard negative
            </text>
          </g>

          {/* ALLOW branch */}
          <g className="schematic-branch">
            <rect
              x="304"
              y="238"
              width="124"
              height="42"
              rx="6"
              fill={outcome === 'allow' ? 'var(--status-allow-bg)' : 'var(--surface-code)'}
              stroke={outcome === 'allow' ? 'var(--status-allow)' : 'var(--rule)'}
              strokeWidth={outcome === 'allow' ? '2' : '1'}
            />
            <text
              x="316"
              y="256"
              fill={outcome === 'allow' ? 'var(--status-allow)' : 'var(--ink-2)'}
              fontSize="12"
              fontWeight="700"
              fontFamily="var(--font-mono)"
            >
              ALLOW
            </text>
            <text
              x="316"
              y="271"
              fill={outcome === 'allow' ? 'var(--ink)' : 'var(--ink-muted)'}
              fontSize="10.5"
              fontFamily="var(--font-sans)"
            >
              Exit 0 or grant
            </text>
          </g>
        </svg>
      </div>
      <figcaption className="showcase-schematic-cap">
        <div className="schematic-outcome-row">
          <div className="schematic-outcome-detail">
            <strong>
              {active.label} ({active.rule}):
            </strong>{' '}
            {active.detail}
          </div>
          <Link className="schematic-outcome-link" to={`/play/${caseId}`}>
            {active.actionLabel}
          </Link>
        </div>
        <p className="schematic-honesty-note">
          Three deterministic outcomes from the same tree-sitter token scorer: switch branches above or run
          live reverts in <Link to="/play">Play</Link>.
        </p>
      </figcaption>
    </figure>
  );
}

function SetupSwitcher() {
  const [tab, setTab] = useState<SetupKey>('kiro');
  const current = SETUP_SNIPPETS[tab];

  return (
    <div className="setup-panel">
      <div className="setup-tabs">
        <fieldset className="setup-tab-group fieldset-reset">
          <legend className="sr-only">Choose integration surface</legend>
          {(['kiro', 'cli', 'gha'] as const).map((key) => (
            <button
              key={key}
              type="button"
              className="setup-tab"
              aria-pressed={tab === key}
              onClick={() => setTab(key)}
            >
              {SETUP_SNIPPETS[key].label}
            </button>
          ))}
        </fieldset>
        <CopyButton text={current.code} label="Copy snippet" />
      </div>
      <pre className="setup-code">
        <code>{current.code}</code>
      </pre>
      <div className="setup-note">{current.note}</div>
    </div>
  );
}

export function Home() {
  useTitle('Do Not Resurrect');
  const cfg = useConfig();
  const repo = (cfg.repoUrl ?? 'https://github.com/nihalnihalani/dnr').replace(/\/$/, '');
  const idx = useAsync(() => cfg.loadCaseIndex(), []);
  const cap = useAsync(() => loadCapture(cfg.captureUrl).catch(() => null), []);
  const first = idx.data?.[0]?.id ?? '43933a1dca';

  return (
    <>
      <section className="hero">
        <div className="showcase-hero-copy">
          <h1 id="page-title">Some changes should stay dead.</h1>
          <p className="lede">
            When a project reverts a change, git remembers why. An AI agent doesn’t. DNR turns each revert
            into an order with its reason and token diff, so a PreToolUse hook refuses re-applications before
            files change.
          </p>
          <div className="hero-actions">
            <Link className="btn primary" to={idx.data?.[0]?.id ? `/play/${idx.data[0].id}` : '/play'}>
              <Icon name="play" size={16} />
              <span>Try a revert</span>
            </Link>
            <Link className="btn" to="/trial">
              See the trial
            </Link>
            <Link className="btn" to="/kiro">
              How Kiro built it
            </Link>
          </div>
          <ul className="evidence" data-testid="home-evidence">
            <li data-status="proven">
              <StatusBadge tone="allow" icon="check">
                Proven
              </StatusBadge>
              <div>
                The built <code>dnr</code> hook command, run on a real Django checkout at revert{' '}
                <code>43933a1dca</code>, blocks the re-application with exit 2 and the revert’s reason (
                <a href={`${repo}/blob/main/reports/perf.md`}>reports/perf.md</a>).
              </div>
            </li>
            <li data-status="proven" data-testid="home-evidence-kiro">
              <StatusBadge tone="allow" icon="check">
                Proven
              </StatusBadge>
              <div>
                A real headless <code>kiro-cli</code> agent's write is stopped by an exit-2{' '}
                <code>PreToolUse</code> hook under <code>--trust-all-tools</code> (spike S1,{' '}
                <a href={`${repo}/blob/main/docs/spikes.md`}>docs/spikes.md</a>). In an exploratory agent
                pilot on 6 real Django reverts, DNR matched both runs that re-applied a reverted change and no
                others (<a href={`${repo}/blob/main/reports/agent-pilot/README.md`}>reports/agent-pilot</a>).
              </div>
            </li>
            <li data-status="pending">
              <StatusBadge tone="warn" icon="clock">
                Pending
              </StatusBadge>
              <div>
                A recorded live DNR block on the Django demo inside a Kiro session. It waits on a maintainer
                approving <code>dnr-43933a1dca</code> from their own terminal (
                <a href={`${repo}/blob/main/docs/spikes.md`}>docs/spikes.md</a>).
              </div>
            </li>
          </ul>
        </div>
        <EnforcementSchematic caseId={first} />
      </section>

      {cap.data && (
        <section className="showcase-section" aria-labelledby="cli-capture-h">
          <SectionHeader
            id="cli-capture-h"
            title="Recorded CLI capture"
            description="Real stdout and stderr recorded from the built dnr CLI on a real git checkout."
          />
          <Capture c={cap.data} />
        </section>
      )}

      <section className="showcase-section" aria-labelledby="compare-h">
        <SectionHeader
          id="compare-h"
          title="What git remembers vs. what DNR enforces"
          description="Grounded in real Django revert 43933a1dca (ticket #26434): git keeps prose in history; DNR turns the diff into a PreToolUse check."
        />
        <div className="showcase-compare">
          <div className="showcase-compare-col">
            <h3>What git remembers</h3>
            <ul className="showcase-compare-facts">
              <li>
                <span className="showcase-compare-label">Original commit</span>
                <span>
                  <code>ea3a71c2d0</code> modified <code>Query.clear_ordering</code> in{' '}
                  <code>django/db/models/sql/query.py</code>.
                </span>
              </li>
              <li>
                <span className="showcase-compare-label">Revert &amp; ticket</span>
                <span>
                  <code>43933a1dca</code> reverted ticket <code>#26434</code> after the change broke explicit
                  grouping behavior.
                </span>
              </li>
              <li>
                <span className="showcase-compare-label">Agent blind spot</span>
                <span>
                  Prose in git history is invisible when a future agent edits the file and proposes the same
                  fix again.
                </span>
              </li>
            </ul>
          </div>
          <div className="showcase-compare-col">
            <h3>What DNR enforces</h3>
            <p className="muted-note">
              Order <code>dnr-43933a1dca</code> stores the tree-sitter token diff per function so formatting
              and whitespace changes cannot disguise a re-application.
            </p>
            <ul className="chips" aria-label="Sample tokens from dnr-43933a1dca">
              {SAMPLE_TOKENS.map((token) => (
                <li key={token} className="chip add">
                  <span className="sign" aria-hidden="true">
                    +
                  </span>
                  {token}
                </li>
              ))}
            </ul>
            <div>
              <Link className="btn btn-sm" to="/play/43933a1dca">
                Inspect 43933a1dca in Play
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="showcase-section" aria-labelledby="how-it-works-h">
        <SectionHeader
          id="how-it-works-h"
          title="How enforcement works"
          description="Four deterministic steps from git history to a guarded write, with human approval before anything blocks."
        />
        <ol className="showcase-ledger">
          <li className="showcase-ledger-item">
            <div className="showcase-ledger-body">
              <h3>Mine the reverts</h3>
              <p>
                <code>dnr scan</code> walks git’s revert graph and extracts added and removed tokens per
                function using tree-sitter. Every revert starts as an unenforced draft order.
              </p>
            </div>
          </li>
          <li className="showcase-ledger-item">
            <div className="showcase-ledger-body">
              <h3>A human approves</h3>
              <p>
                Only approved orders are enforced. Review draft reasons, commit links, and ticket context in{' '}
                <Link to="/graveyard">the graveyard</Link> before turning enforcement on.
              </p>
            </div>
          </li>
          <li className="showcase-ledger-item">
            <div className="showcase-ledger-body">
              <h3>The write is scored</h3>
              <p>
                Each agent write is scored by matched added and removed tokens divided by order size.
                Reformatting cannot hide a re-application, while a related hard negative only warns.
              </p>
            </div>
          </li>
          <li className="showcase-ledger-item">
            <div className="showcase-ledger-body">
              <h3>One click to allow</h3>
              <p>
                When a block is legitimately wrong, open the local board with{' '}
                <code>dnr board --open &lt;id&gt;</code> and grant Allow once: scoped to one order, one
                session, and one hour.
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section className="showcase-section" aria-labelledby="explore-cases-h">
        <div className="showcase-split">
          <div className="stack-sm">
            <SectionHeader
              id="explore-cases-h"
              title="Real reverted commits"
              description="Inspect actual Django and Vite reverts in the browser playground using the same tree-sitter grammars."
              actions={
                <Link className="btn btn-sm" to="/graveyard">
                  Open graveyard
                </Link>
              }
            />
            {idx.data && idx.data.length > 0 ? (
              <ul className="showcase-case-list">
                {idx.data.map((entry) => (
                  <li key={entry.id} className="showcase-case-item">
                    <Link className="showcase-case-link" to={`/play/${entry.id}`}>
                      <span className="showcase-case-main">
                        <span className="showcase-case-title">{entry.title}</span>
                        <span className="showcase-case-meta">
                          {entry.order_id} ({entry.source.repo})
                        </span>
                      </span>
                      <span className="showcase-case-action">Open case</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted-note">
                Explore the shipped Django and Vite revert cases in <Link to="/play">Play</Link> or browse
                orders in <Link to="/graveyard">Graveyard</Link>.
              </p>
            )}
          </div>

          <div className="stack-sm">
            <SectionHeader
              title="Add DNR to your repo"
              description="Orders travel in git and the hook runs offline."
              level={2}
            />
            <SetupSwitcher />
            <dl className="kv">
              <dt>Order store</dt>
              <dd>
                <code>.dnr/orders/*.json</code> committed in git
              </dd>
              <dt>Default state</dt>
              <dd>Draft (never enforces until a human approves)</dd>
              <dt>Hook contract</dt>
              <dd>
                <code>PreToolUse</code> exits <code>2</code> on block, <code>0</code> on allow
              </dd>
              <dt>Override scope</dt>
              <dd>Allow once: 1 order, 1 session, 1 hour</dd>
            </dl>
          </div>
        </div>
      </section>
    </>
  );
}
