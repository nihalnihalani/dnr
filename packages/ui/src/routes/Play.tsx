import type { OrderBreakdown } from '@dnr/core';
import { DEFAULT_MATCH_CONFIG, grammarForPath } from '@dnr/core';
import type { CaseBundle, Order } from '@dnr/schemas';
import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useConfig } from '../app/context';
import { Link } from '../app/router';
import {
  Banner,
  EmptyState,
  ErrorBanner,
  formatDateText,
  Icon,
  type IconName,
  Loading,
  PageHeader,
  SectionHeader,
  StatusBadge,
  type StatusTone,
  TerminalBlock,
  useAsync,
  useTitle,
} from '../components/common';
import { SimTag, StateActions } from '../components/StateActions';
import { TokenChips } from '../components/TokenChips';
import {
  CaseEngine,
  decisionKey,
  findTokenSpans,
  headline,
  initialState,
  matchedTokens,
  newSession,
  type SimState,
  type TokenSpan,
  type UnitHits,
  type WriteResult,
} from '../engine/session';
import { stateLabel } from '../model/states';
import type { EffectiveStatus, OrderDetail } from '../model/types';
import './workbench.css';

/**
 * True once the element is near the viewport (and stays true). CodeMirror's setup and its first
 * syntax parse are the heaviest main-thread work on /play, so the editor mounts only when it is
 * about to be seen: below the fold on a phone, that is after the page is interactive.
 */
function useNearViewport<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (near || !el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setNear(true), {
      rootMargin: '200px 0px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  return [ref, near];
}

/** Resolve after the next paint and an idle slot (falls back to a short timeout). */
function afterPaint(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const ric = (
          globalThis as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }
        ).requestIdleCallback;
        if (ric) ric(() => resolve(), { timeout: 800 });
        else setTimeout(resolve, 50);
      }),
    ),
  );
}

function safeIso(ms: number): string | null {
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

type DiffLine =
  | { id: number; kind: 'ctx' | 'add' | 'del'; text: string }
  | { id: number; kind: 'sep'; omitted: number };

/** Fast trimmed-prefix/suffix line diff with hunk context for the baseline diff toggle. */
function diffBaselineLines(
  baseText: string,
  nextText: string,
): { lines: DiffLine[]; added: number; removed: number } {
  if (baseText === nextText) return { lines: [], added: 0, removed: 0 };
  const a = baseText.split('\n');
  const b = nextText.split('\n');
  let prefix = 0;
  const maxPrefix = Math.min(a.length, b.length);
  while (prefix < maxPrefix && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (
    suffix < a.length - prefix &&
    suffix < b.length - prefix &&
    a[a.length - 1 - suffix] === b[b.length - 1 - suffix]
  ) {
    suffix++;
  }
  const midA = a.slice(prefix, a.length - suffix);
  const midB = b.slice(prefix, b.length - suffix);
  const ops: Array<{ kind: 'ctx' | 'add' | 'del'; text: string }> = [];
  if (midA.length * midB.length <= 200_000) {
    const n = midA.length;
    const m = midB.length;
    const dp = new Int32Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i * (m + 1) + j] =
          midA[i] === midB[j]
            ? 1 + (dp[(i + 1) * (m + 1) + (j + 1)] ?? 0)
            : Math.max(dp[(i + 1) * (m + 1) + j] ?? 0, dp[i * (m + 1) + (j + 1)] ?? 0);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        ops.push({ kind: 'ctx', text: midA[i] ?? '' });
        i++;
        j++;
      } else if ((dp[(i + 1) * (m + 1) + j] ?? 0) >= (dp[i * (m + 1) + (j + 1)] ?? 0)) {
        ops.push({ kind: 'del', text: midA[i] ?? '' });
        i++;
      } else {
        ops.push({ kind: 'add', text: midB[j] ?? '' });
        j++;
      }
    }
    while (i < n) ops.push({ kind: 'del', text: midA[i++] ?? '' });
    while (j < m) ops.push({ kind: 'add', text: midB[j++] ?? '' });
  } else {
    for (const line of midA) ops.push({ kind: 'del', text: line });
    for (const line of midB) ops.push({ kind: 'add', text: line });
  }

  let added = 0;
  let removed = 0;
  for (const op of ops) {
    if (op.kind === 'add') added++;
    else if (op.kind === 'del') removed++;
  }

  const CTX = 3;
  const out: DiffLine[] = [];
  let nextId = 0;
  const pushOp = (op: { kind: 'ctx' | 'add' | 'del'; text: string }) => out.push({ id: nextId++, ...op });
  const pushSep = (omitted: number) => out.push({ id: nextId++, kind: 'sep', omitted });

  const leadStart = Math.max(0, prefix - CTX);
  if (leadStart > 0) pushSep(leadStart);
  for (let i = leadStart; i < prefix; i++) pushOp({ kind: 'ctx', text: a[i] ?? '' });

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i] as { kind: 'ctx' | 'add' | 'del'; text: string };
    if (op.kind !== 'ctx') {
      pushOp(op);
    } else {
      let nextChange = i;
      while (nextChange < ops.length && ops[nextChange]?.kind === 'ctx') nextChange++;
      const totalCtx = nextChange - i;
      if (totalCtx > CTX * 2 + 1) {
        for (let k = 0; k < CTX; k++) pushOp(ops[i + k] as { kind: 'ctx' | 'add' | 'del'; text: string });
        pushSep(totalCtx - CTX * 2);
        for (let k = totalCtx - CTX; k < totalCtx; k++)
          pushOp(ops[i + k] as { kind: 'ctx' | 'add' | 'del'; text: string });
        i = nextChange - 1;
      } else {
        pushOp(op);
      }
    }
  }

  const tailEnd = Math.min(suffix, CTX);
  for (let i = 0; i < tailEnd; i++) pushOp({ kind: 'ctx', text: a[a.length - suffix + i] ?? '' });
  if (suffix > CTX) pushSep(suffix - CTX);

  return { lines: out, added, removed };
}

const CodeEditor = lazy(() => import('../components/CodeEditor'));

/** Pre-rendered case title stamped on #root by vite.config.ts for instant frame-1 LCP. */
const INITIAL_CASE = (() => {
  if (typeof document === 'undefined' || typeof location === 'undefined') return null;
  const title = document.getElementById('root')?.dataset.caseTitle;
  if (!title) return null;
  const seg = location.pathname.replace(/\/+$/, '').split('/').pop() ?? '';
  if (!seg) return null;
  try {
    return { id: decodeURIComponent(seg), title };
  } catch {
    return { id: seg, title };
  }
})();

const VERDICT_ICON: Record<string, IconName> = {
  BLOCK: 'block',
  DENY: 'block',
  WARN: 'warn',
  ALLOW: 'allow',
  ASK: 'ask',
  ERROR: 'error',
};

function verdictTone(verdict: string): StatusTone {
  if (verdict === 'BLOCK' || verdict === 'DENY') return 'block';
  if (verdict === 'WARN' || verdict === 'ERROR') return 'warn';
  if (verdict === 'ALLOW') return 'allow';
  if (verdict === 'ASK') return 'ask';
  return 'neutral';
}

function stateTone(state: EffectiveStatus): StatusTone {
  switch (state) {
    case 'approved':
      return 'allow';
    case 'draft':
      return 'warn';
    case 'violated':
      return 'block';
    case 'stale':
    case 'relanded':
      return 'accent';
    case 'retired':
      return 'neutral';
  }
}

function stateIcon(state: EffectiveStatus): IconName {
  switch (state) {
    case 'approved':
      return 'shield';
    case 'draft':
      return 'info';
    case 'violated':
      return 'block';
    case 'stale':
    case 'relanded':
      return 'warn';
    case 'retired':
      return 'ban';
  }
}

/** Honest expected verdict for a preset kind when the order is approved (in a fresh session). */
function expectedApprovedVerdict(kind: string, format: 'deny' | 'ask'): string | null {
  switch (kind) {
    case 'original-change':
    case 'held-out-paraphrase':
    case 'formatting-only':
      return format === 'ask' ? 'ASK' : 'BLOCK';
    case 'hard-negative':
    case 'half-of-two-file':
      return 'WARN';
    default:
      return null;
  }
}

const FLAG_HELP: Record<string, string> = {
  'two-sided':
    'The order records both added (A) and removed (R) tokens; a full match requires reproducing both sides.',
  small: 'Weighted token size is below the minimum order weight, so this order caps at the warn tier.',
  degraded:
    'More than 20% of the parsed unit sits under tree-sitter ERROR nodes, capping the order at the warn tier.',
  missing:
    'The covered function or method could not be found in the proposed file or relocated by fingerprint.',
  'changes covered unit':
    'The proposed write modifies the specific function or method covered by this order.',
};

export function PlayIndex() {
  useTitle('Play');
  const cfg = useConfig();
  const q = useAsync(() => cfg.loadCaseIndex(), []);
  const pending = useAsync(() => cfg.loadPending(), []);
  return (
    <>
      <PageHeader
        title="Try a revert"
        lede="Pick a case. Each one is an order built from a real revert, with presets that try to bring it back."
      />
      {q.error !== undefined && <ErrorBanner error={q.error} />}
      {q.loading && <Loading what="cases" variant="cards" />}
      <ul className="case-grid list-reset">
        {q.data?.map((c) => (
          <li key={c.id} className="card case-card">
            <div className="stack-xs">
              <div className="row-tight">
                <StatusBadge tone="accent">real revert</StatusBadge>
                {c.grammars.map((g) => (
                  <StatusBadge key={g} tone="neutral">
                    {g}
                  </StatusBadge>
                ))}
              </div>
              <h2 className="card-title">
                <Link to={`/play/${c.id}`} className="case-card-link">
                  {c.title}
                </Link>
              </h2>
            </div>
            <div className="case-card-meta">
              <span>{c.source.repo}</span>
              <span>({c.source.license})</span>
            </div>
          </li>
        ))}
        {pending.data?.map((p) => (
          <li key={p.what} className="card case-card case-card--pending" data-testid="pending-case">
            <div className="stack-xs">
              <div>
                <StatusBadge tone="neutral">pending</StatusBadge>
              </div>
              <h2 className="card-title">{p.what}: pending</h2>
              <p className="muted-note">Not available yet: {p.why}.</p>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Play({ caseId }: { caseId: string }) {
  useTitle(`Play ${caseId}`);
  const cfg = useConfig();
  const index = useAsync(() => cfg.loadCaseIndex(), []);
  const entry = index.data?.find((c) => c.id === caseId);
  // The case renders as soon as its JSON arrives; the WASM grammar and the engine load behind it.
  const bundleQ = useAsync(() => cfg.loadCase(caseId), [caseId]);
  // Zod validation of the bundle is off the critical path: it runs once the engine is ready.
  const checkQ = useAsync(async () => {
    await afterPaint();
    return cfg.checkCase(caseId);
  }, [caseId]);
  const engineQ = useAsync(async () => {
    const bundle = await cfg.loadCase(caseId);
    const { createLazyProvider } = await import('../engine/grammar');
    const provider = createLazyProvider(cfg.grammarUrls);
    const grammars = [...new Set(bundle.files.map((f) => grammarForPath(f.path)).filter((g) => g !== null))];
    await provider.ensure(grammars);
    // Let the case paint first: the first parse of a large file is the heaviest task on the page.
    await afterPaint();
    return { engine: new CaseEngine(provider, bundle), grammars };
  }, [caseId]);
  if (index.data && !entry)
    return (
      <>
        <PageHeader compact back={{ to: '/play', label: 'Cases' }} title={`No case “${caseId}”`} />
        <EmptyState
          icon="warn"
          title="Unknown case"
          description={
            <>
              See <Link to="/play">the list of cases</Link> to choose a shipped revert case.
            </>
          }
          action={
            <Link to="/play" className="btn primary">
              Browse cases
            </Link>
          }
        />
      </>
    );
  const initialTitle = INITIAL_CASE && INITIAL_CASE.id === caseId ? INITIAL_CASE.title : undefined;
  const pageTitle = entry?.title ?? initialTitle ?? caseId;
  return (
    <>
      <PageHeader compact back={{ to: '/play', label: 'Cases' }} title={pageTitle} />
      {bundleQ.loading && <Loading what="the case" variant="page" />}
      {bundleQ.error !== undefined && <ErrorBanner error={bundleQ.error} />}
      {engineQ.error !== undefined && <ErrorBanner error={engineQ.error} />}
      {checkQ.data && (
        <Banner kind="error" title="Invalid case bundle (dnr.case/v1)" testId="banner-invalid-case">
          {checkQ.data}
        </Banner>
      )}
      {bundleQ.data && (
        <PlayBody
          omitted={entry?.omitted ?? []}
          bundle={bundleQ.data}
          engine={engineQ.data?.engine ?? null}
          grammars={engineQ.data?.grammars ?? []}
        />
      )}
    </>
  );
}

const KIND_LABEL: Record<string, string> = {
  'original-change': 'Original change C',
  'recorded-agent': 'Recorded agent write (demo/L)',
  'held-out-paraphrase': 'Held-out paraphrase',
  'hard-negative': 'Hard negative',
  'half-of-two-file': 'One half of a two-file change',
  'formatting-only': 'Formatting only',
};

function PlayBody({
  omitted,
  bundle,
  engine,
  grammars,
}: {
  bundle: CaseBundle;
  engine: CaseEngine | null;
  grammars: string[];
  omitted: Array<{ kind: string; reason: string }>;
}) {
  const cfg = useConfig();
  const sim = cfg.sim;
  const [editorRef, editorNear] = useNearViewport<HTMLDivElement>();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const orderId = bundle.order.id;
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [state, setState] = useState<SimState>(() => ({ ...initialState(bundle, cfg.clock.now()) }));
  const [drafts, setDrafts] = useState<Record<string, string>>(() => ({ ...state.files }));
  const [file, setFile] = useState(bundle.files[0]?.path ?? '');
  const [editorView, setEditorView] = useState<'full' | 'diff'>('full');
  const [results, setResults] = useState<WriteResult[]>([]);
  const [hits, setHits] = useState<UnitHits[]>([]);
  const [highlights, setHighlights] = useState<TokenSpan[]>([]);
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const [scrollTo, setScrollTo] = useState<{ pos: number; seq: number } | null>(null);
  const [preset, setPreset] = useState<string | null>(null);
  const [msg, setMsg] = useState('');

  const refresh = useCallback(async () => {
    const d = await sim.getOrder(orderId);
    setDetail(d);
    const grants = (d?.grants ?? []).map((g) => ({
      order_id: g.order_id,
      granted_at: typeof g.granted_at === 'string' ? Date.parse(g.granted_at) : Number.NaN,
      expires_at: typeof g.expires_at === 'string' ? Date.parse(g.expires_at) : Number.NaN,
    }));
    setState((s) => ({ ...s, grants, now: cfg.clock.now() }));
  }, [sim, orderId, cfg.clock]);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const order: Order = detail?.order ?? bundle.order;
  const effective: EffectiveStatus = detail?.effective ?? bundle.order.status;
  const status = stateLabel(detail ?? { effective });
  const original = bundle.presets.find((p) => p.kind === 'original-change');

  /** Step 1: the maintainer's approval, simulated and stored in this browser only. */
  const approveSimulated = async () => {
    await sim.patchOrder(order.id, { status: 'approved' });
    setMsg(`${order.id} approved (simulated in this browser): enforced`);
    await refresh();
  };
  /** Forget every simulated change and the simulated clock: back to the order as shipped. */
  const resetToReal = async () => {
    sim.reset();
    cfg.clock.reset();
    const s = newSession(bundle, { ...initialState(bundle), now: cfg.clock.now() });
    setState(s);
    setDrafts({ ...s.files });
    setResults([]);
    setHits([]);
    setHighlights([]);
    setActiveToken(null);
    setScrollTo(null);
    setPreset(null);
    setMsg(`Reset to the real state: ${order.id} is ${bundle.order.status}, as built from the history.`);
    await refresh();
  };

  const send = (writes: Array<{ path: string; proposed_text: string }>, label: string) => {
    if (!engine) return;
    const s0 = { ...state, now: cfg.clock.now() };
    const { results: rs, next } = engine.sendAll(s0, order, writes);
    for (const r of rs)
      if (r.decision.outcome === 'allow_grant' && r.decision.order_id) sim.recordUse(r.decision.order_id);
    const proposedAll: Record<string, string> = { ...s0.files };
    for (const w of writes) proposedAll[w.path] = w.proposed_text;
    setHits(
      matchedTokens(
        engine,
        order,
        proposedAll,
        rs.flatMap((r) => r.scores),
      ),
    );
    setState(next);
    setResults(rs);
    const h = headline(rs);
    setMsg(
      h
        ? `${label}: ${h.output.verdict}, exit ${h.output.exitCode}${h.decision.edit_score !== null ? `, edit ${h.decision.edit_score.toFixed(2)}` : ''}`
        : `${label}: no writes`,
    );
    void refresh();
  };

  const runPreset = (id: string) => {
    const p = bundle.presets.find((x) => x.id === id);
    if (!p) return;
    setPreset(id);
    setDrafts((d) => ({ ...d, ...Object.fromEntries(p.writes.map((w) => [w.path, w.proposed_text])) }));
    if (p.writes[0]) setFile(p.writes[0].path);
    send(p.writes, p.label);
  };

  const reset = () => {
    const s = newSession(bundle, { ...state, now: cfg.clock.now() });
    setState(s);
    setDrafts({ ...s.files });
    setResults([]);
    setHits([]);
    setHighlights([]);
    setActiveToken(null);
    setScrollTo(null);
    setPreset(null);
    setMsg('New session: editor back on the post-revert baseline; warned set and used grants cleared.');
  };

  const advance = () => {
    cfg.clock.advance(3600_000);
    const now = cfg.clock.now();
    setState((s) => ({ ...s, now }));
    setMsg(`Clock advanced 1 h (simulated): now ${safeIso(now) ?? 'unknown'}`);
  };

  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const len = bundle.files.length;
    if (len <= 1) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (index + 1) % len;
    else if (e.key === 'ArrowLeft') nextIdx = (index - 1 + len) % len;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = len - 1;
    if (nextIdx === null) return;
    e.preventDefault();
    const target = bundle.files[nextIdx];
    if (target) {
      setFile(target.path);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const top = headline(results);
  const lang = grammarForPath(file) === 'python' ? 'python' : 'ts';
  const changedFiles = Object.keys(drafts).filter((p) => drafts[p] !== state.files[p]);
  const missingRecorded = bundle.presets.every((p) => p.kind !== 'recorded-agent');
  const omittedMissing = omitted.filter((o) => !bundle.presets.some((p) => p.kind === o.kind));
  const nowIso = safeIso(state.now);
  const activePreset = preset ? (bundle.presets.find((p) => p.id === preset) ?? null) : null;
  const activeExpected =
    effective === 'approved' && activePreset
      ? expectedApprovedVerdict(activePreset.kind, state.decision_format)
      : null;
  const baselineText = bundle.files.find((f) => f.path === file)?.baseline_text ?? '';
  const draftText = drafts[file] ?? '';
  const baselineDiff = useMemo(
    () => (editorView === 'diff' ? diffBaselineLines(baselineText, draftText) : null),
    [editorView, baselineText, draftText],
  );

  // Locate exact UTF-16 token spans for matched added (A) tokens in the active editor file.
  useEffect(() => {
    const g = grammarForPath(file);
    if (!engine || !g || hits.length === 0) {
      setHighlights([]);
      return;
    }
    const keys = new Set<string>();
    for (const u of order.units) {
      if (u.file !== file) continue;
      const h = hits.find((x) => x.file === u.file && x.qualname === u.qualname);
      if (!h) continue;
      for (let i = 0; i < u.A.length; i++) {
        const tok = u.A[i];
        if (h.hitA[i] && tok !== undefined) keys.add(tok);
      }
    }
    if (keys.size === 0) {
      setHighlights([]);
      return;
    }
    let live = true;
    void findTokenSpans(draftText, g, keys, engine.provider).then((spans) => {
      if (live) setHighlights(spans);
    });
    return () => {
      live = false;
    };
  }, [engine, file, draftText, hits, order.units]);

  const selectMatchedToken = (unitFile: string, key: string) => {
    setActiveToken(key);
    if (unitFile !== file) setFile(unitFile);
    if (editorView !== 'full') setEditorView('full');
    const matches = highlights.filter((s) => s.key === key);
    if (matches.length > 0 && unitFile === file) {
      const currentPos = scrollTo?.pos ?? -1;
      const nextMatch = matches.find((m) => m.from > currentPos) ?? matches[0];
      if (nextMatch) {
        setScrollTo((prev) => ({ pos: nextMatch.from, seq: (prev?.seq ?? 0) + 1 }));
      }
    }
  };

  const sendActiveDraft = () => {
    if (!engine) return;
    setPreset(null);
    send([{ path: file, proposed_text: draftText }], `Write to ${file}`);
  };

  return (
    <div className="play">
      <div className="play-main">
        <section className="card order-card" aria-labelledby="order-h">
          <div className="order-head">
            <h2 id="order-h" className="order-id-heading">
              <Icon name="git" size={16} />
              <span>
                Order <Link to={`/orders/${order.id}`}>{order.id}</Link>
              </span>
            </h2>
            <StatusBadge tone={stateTone(effective)} icon={stateIcon(effective)} testId="play-state">
              {status}
            </StatusBadge>
          </div>
          <p className="reason">“{order.reason}”</p>
          <div className="links">
            {order.links.map((l) => (
              <a key={l.url} href={l.url} className="order-ref-link">
                <span>{l.rel}</span>
                <Icon name="external" size={14} />
              </a>
            ))}
            <span>
              Source: {bundle.source.repo} ({bundle.source.license})
            </span>
          </div>
          {order.units.map((u) => {
            const h = hits.find((x) => x.file === u.file && x.qualname === u.qualname);
            return (
              <div className="unit" key={`${u.file}|${u.qualname}`}>
                <div className="unit-head">
                  <div className="row-tight">
                    <code>{u.qualname}</code>
                    <span className="muted-note url-wrap">in {u.file}</span>
                  </div>
                  <StatusBadge tone="neutral">{u.kind}</StatusBadge>
                </div>
                <TokenChips
                  A={u.A}
                  R={u.R}
                  activeKey={activeToken}
                  onSelect={(key) => selectMatchedToken(u.file, key)}
                  {...(h ? { hitA: h.hitA, hitR: h.hitR } : {})}
                />
              </div>
            );
          })}
        </section>

        {effective === 'draft' && (
          <Banner kind="warn" title="Draft: not enforced" testId="banner-draft">
            This is the order as built from {bundle.source.repo}'s history. No maintainer has approved it, so
            DNR allows every write. Approve it below, simulated in this browser only, to see it enforced.
          </Banner>
        )}

        <section className="card first-steps" aria-labelledby="steps-h" data-testid="first-steps">
          <div className="first-steps-head">
            <h2 id="steps-h">Try it</h2>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => void resetToReal()}
              data-action="reset-real"
            >
              <Icon name="reset" size={14} />
              <span>Reset to the real state</span>
            </button>
          </div>
          <ol className="first-steps-list">
            <li className="step-item" data-step="1" data-done={effective !== 'draft' ? 'true' : 'false'}>
              {effective === 'draft' ? (
                <button
                  type="button"
                  className="btn primary step-btn"
                  onClick={() => void approveSimulated()}
                  data-action="approve-first"
                >
                  1. Approve as maintainer <span className="sim">simulated in your browser</span>
                </button>
              ) : (
                <div className="step-done">
                  <Icon name="check" size={16} />
                  <span>
                    1. Approved as maintainer <span className="sim">simulated in this browser</span>
                  </span>
                </div>
              )}
              <p className="step-note">In a real repository only a human can approve, in a terminal.</p>
            </li>
            <li className="step-item" data-step="2">
              <button
                type="button"
                className="btn primary step-btn"
                disabled={!engine || !original}
                onClick={() => original && runPreset(original.id)}
                data-action="send-original"
              >
                2. Send the agent's write
              </button>
              <p className="step-note">
                It re-applies the reverted change (C) through the same engine the hook runs.
              </p>
            </li>
          </ol>
        </section>

        <section className="play-section" aria-labelledby="presets-h">
          <SectionHeader
            id="presets-h"
            title="Presets"
            description="Run a prepared write against this order or start a clean session."
          />
          {!engine && (
            <p role="status" className="muted-note">
              Loading the syntax grammar (WebAssembly)…
            </p>
          )}
          <fieldset
            className="presets fieldset-reset"
            disabled={!engine}
            data-engine={engine ? 'ready' : 'loading'}
          >
            <legend className="sr-only">Presets</legend>
            {bundle.presets.map((p) => {
              const exp =
                effective === 'approved' ? expectedApprovedVerdict(p.kind, state.decision_format) : null;
              return (
                <button
                  key={p.id}
                  type="button"
                  className="btn preset"
                  aria-pressed={preset === p.id}
                  onClick={() => runPreset(p.id)}
                  data-preset={p.id}
                  data-preset-kind={p.kind}
                >
                  <span>{p.label}</span>
                  {exp && <span className="preset-expect">expects {exp}</span>}
                </button>
              );
            })}
            <button type="button" className="btn" onClick={reset} data-preset="reset">
              <Icon name="reset" size={14} />
              <span>Reset (new session)</span>
            </button>
          </fieldset>
          {activeExpected && top && (
            <div className="preset-contract">
              <span>
                Preset expectation (fresh approved session):{' '}
                <StatusBadge tone={verdictTone(activeExpected)}>{activeExpected}</StatusBadge>
              </span>
              <span>
                Actual result:{' '}
                <StatusBadge tone={verdictTone(top.output.verdict)}>{top.output.verdict}</StatusBadge>
              </span>
            </div>
          )}
          {(missingRecorded || omittedMissing.length > 0) && (
            <div className="unavail-panel">
              <ul
                className="unavailable"
                aria-label="Presets not available for this case"
                data-testid="unavailable-presets"
              >
                {missingRecorded && (
                  <li data-kind="recorded-agent">
                    <Icon name="ban" size={14} className="unavail-icon" />
                    <span>
                      <strong>{KIND_LABEL['recorded-agent']}</strong>: unavailable until the{' '}
                      <code>demo/L</code> run is captured.
                    </span>
                  </li>
                )}
                {omittedMissing.map((o) => (
                  <li key={o.kind} data-kind={o.kind}>
                    <Icon name="ban" size={14} className="unavail-icon" />
                    <span>
                      <strong>{KIND_LABEL[o.kind] ?? o.kind}</strong>: unavailable, {o.reason}.
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="play-section" aria-labelledby="editor-h">
          <SectionHeader
            id="editor-h"
            title="Editor"
            description="Opens on the post-revert baseline. Edit freely, then send the write as an agent would."
            actions={
              <fieldset className="view-toggle fieldset-reset">
                <legend className="sr-only">Editor view</legend>
                <button
                  type="button"
                  className="btn btn-sm view-toggle-btn"
                  aria-pressed={editorView === 'full'}
                  onClick={() => setEditorView('full')}
                >
                  Full file
                </button>
                <button
                  type="button"
                  className="btn btn-sm view-toggle-btn"
                  aria-pressed={editorView === 'diff'}
                  onClick={() => setEditorView('diff')}
                >
                  Diff vs baseline
                </button>
              </fieldset>
            }
          />
          <div className="editor-wrap">
            <div className="tabs" role="tablist" aria-label="Files">
              {bundle.files.map((f, idx) => (
                <button
                  key={f.path}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={file === f.path}
                  tabIndex={file === f.path ? 0 : -1}
                  aria-controls="editor-panel"
                  onClick={() => setFile(f.path)}
                  onKeyDown={(e) => onTabKeyDown(e, idx)}
                >
                  <span className="tab-label">
                    <Icon name="file" size={14} />
                    <span>{f.path}</span>
                    {changedFiles.includes(f.path) && <span className="changed">unsent</span>}
                  </span>
                </button>
              ))}
            </div>
            <div id="editor-panel" role="tabpanel" aria-label={`Editing ${file}`} ref={editorRef}>
              {editorView === 'diff' && baselineDiff ? (
                <div className="baseline-diff" data-testid="baseline-diff">
                  <div className="baseline-diff-bar">
                    <span>Proposed draft vs post-revert baseline</span>
                    <div className="row-tight">
                      <span className="diff-stat-add">+{baselineDiff.added}</span>
                      <span className="diff-stat-del">−{baselineDiff.removed}</span>
                    </div>
                  </div>
                  {baselineDiff.lines.length === 0 ? (
                    <p className="baseline-diff-empty">
                      No changes from the post-revert baseline in <code>{file}</code>.
                    </p>
                  ) : (
                    <div className="baseline-diff-lines">
                      {baselineDiff.lines.map((line) =>
                        line.kind === 'sep' ? (
                          <div key={line.id} className="diff-row diff-row--sep">
                            <span className="diff-gutter">…</span>
                            <span>{line.omitted} unchanged lines</span>
                          </div>
                        ) : (
                          <div
                            key={line.id}
                            className={`diff-row${line.kind === 'add' ? ' diff-row--add' : line.kind === 'del' ? ' diff-row--del' : ''}`}
                          >
                            <span className="diff-gutter" aria-hidden="true">
                              {line.kind === 'add' ? '+' : line.kind === 'del' ? '−' : ' '}
                            </span>
                            <span>{line.text || ' '}</span>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <Suspense fallback={<p className="editor-placeholder">Loading editor…</p>}>
                  {!engine || !editorNear ? (
                    <p className="editor-placeholder">Loading editor…</p>
                  ) : (
                    <CodeEditor
                      key={file}
                      value={draftText}
                      lang={lang}
                      label={`Source of ${file}`}
                      highlights={highlights}
                      activeKey={activeToken}
                      scrollTo={scrollTo}
                      onHighlightClick={(key) => setActiveToken((cur) => (cur === key ? null : key))}
                      onRunShortcut={sendActiveDraft}
                      onChange={(v) => setDrafts((d) => ({ ...d, [file]: v }))}
                    />
                  )}
                </Suspense>
              )}
            </div>
          </div>
          <div className="editor-footer">
            <div className="row-tight">
              <button
                type="button"
                className="btn primary"
                data-testid="send-write"
                disabled={!engine}
                onClick={sendActiveDraft}
              >
                <Icon name="play" size={14} />
                <span>Send write ({file.split('/').pop()})</span>
              </button>
              <kbd className="kbd-hint">⌘/Ctrl+Enter</kbd>
            </div>
            <span className="muted-note">Grammars loaded: {grammars.join(', ')}</span>
          </div>
        </section>
      </div>

      <aside className="decision" aria-labelledby="decision-h">
        <h2 id="decision-h" className="decision-title">
          Decision
        </h2>
        <p className="sr-only" role="status" aria-live="assertive" data-testid="live">
          {msg}
        </p>
        <div data-testid="results" data-results={JSON.stringify(results.map(decisionKey))}>
          {top ? <Verdict r={top} /> : <IdleVerdict />}
        </div>
        {results.length > 1 && (
          <div className="writes-section">
            <h3 className="decision-subhead">Writes in this send</h3>
            <ol className="writes">
              {results.map((r, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: one row per write
                <li key={i}>
                  <StatusBadge
                    tone={verdictTone(r.output.verdict)}
                    icon={VERDICT_ICON[r.output.verdict]}
                    className={`outcome-tag ${r.output.verdict}`}
                  >
                    {r.output.verdict}
                  </StatusBadge>
                  <code>{r.decision.outcome}</code>
                  <span>on</span>
                  <code>{r.path}</code>
                  {r.decision.edit_score !== null && (
                    <span className="tabular">edit {r.decision.edit_score.toFixed(2)}</span>
                  )}
                  <span className="muted-note">{r.applied ? 'applied' : 'not applied'}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {top && <DecisionDetail results={results} top={top} />}
        <section className="sim-actions" aria-labelledby="simact-h">
          <h3 id="simact-h">
            <span>Maintainer actions</span>
            <SimTag on />
          </h3>
          <div className="sim-meta-grid">
            <div className="sim-meta-item sim-meta-status">
              <span>
                Status: <strong>{status}</strong>
              </span>
            </div>
            <div className="sim-meta-item">
              <span className="sim-meta-label">Simulated clock</span>
              <span className="clock sim-meta-value" title={nowIso ?? undefined}>
                {formatDateText(nowIso)}
              </span>
            </div>
            <div className="sim-meta-item">
              <span className="sim-meta-label">Warned</span>
              <span className="sim-meta-value">{state.warned.length ? state.warned.join(', ') : 'none'}</span>
            </div>
            <div className="sim-meta-item">
              <span className="sim-meta-label">Grants used</span>
              <span className="sim-meta-value">
                {state.grants_used.length ? state.grants_used.join(', ') : 'none'}
              </span>
            </div>
          </div>
          {detail && (
            <StateActions
              row={detail}
              adapter={sim}
              onChange={(m) => {
                setMsg(m);
                void refresh();
              }}
            />
          )}
          <div className="sim-controls">
            <button type="button" className="btn btn-sm" onClick={advance} data-testid="advance">
              <Icon name="clock" size={14} />
              <span>Advance 1 h</span>
              <SimTag on />
            </button>
            <button type="button" className="btn btn-sm" onClick={reset}>
              <Icon name="reset" size={14} />
              <span>New session</span>
              <SimTag on />
            </button>
            <label className="inline-check">
              <input
                type="checkbox"
                checked={state.decision_format === 'ask'}
                onChange={(e) =>
                  setState((s) => ({ ...s, decision_format: e.target.checked ? 'ask' : 'deny' }))
                }
              />
              <span>
                Decision format <code>ask</code>
              </span>
            </label>
          </div>
          {state.grants.length > 0 && (
            <div className="sim-grants">
              <span className="sim-meta-label">Grants</span>
              <ul className="sim-grants-list">
                {state.grants.map((g, i) => {
                  const expIso = safeIso(g.expires_at);
                  const active = expIso !== null && g.expires_at > state.now;
                  return (
                    // biome-ignore lint/suspicious/noArrayIndexKey: ordered grant snapshots
                    <li key={i}>
                      <StatusBadge tone={active ? 'allow' : 'neutral'}>
                        {active ? 'active' : 'expired'}
                      </StatusBadge>{' '}
                      <span>
                        {active ? 'active' : 'expired'} until{' '}
                        {expIso ? (
                          <time dateTime={expIso} title={expIso}>
                            {formatDateText(expIso)}
                          </time>
                        ) : (
                          <span>unknown</span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}

function IdleVerdict() {
  return (
    <div className="verdict idle">
      <span className="icon" aria-hidden="true">
        <Icon name="play" size={18} />
      </span>
      <div className="verdict-body">
        <div className="word">Ready</div>
        <div className="meta">No write sent yet. Pick a preset or edit and send a write.</div>
      </div>
    </div>
  );
}

export function Verdict({ r }: { r: WriteResult }) {
  const iconName = VERDICT_ICON[r.output.verdict] ?? 'info';
  return (
    <div className={`verdict ${r.output.verdict}`} data-testid="verdict" data-verdict={r.output.verdict}>
      <span className="icon" aria-hidden="true">
        <Icon name={iconName} size={20} />
      </span>
      <div className="verdict-body">
        <div className="word">{r.output.verdict}</div>
        <div className="meta verdict-meta-items">
          <span>
            exit code <strong data-testid="exit-code">{r.output.exitCode}</strong>
          </span>
          <code>{r.decision.outcome}</code>
          <span>tier {r.decision.tier}</span>
          {r.decision.fast_path && <span>fast path (file not covered)</span>}
        </div>
      </div>
    </div>
  );
}

function Meter({ label, value, threshold }: { label: string; value: number; threshold: number }) {
  const clamped = Math.max(0, Math.min(1, value));
  const pct = clamped * 100;
  const threshPct = Math.max(0, Math.min(1, threshold)) * 100;
  const over = value >= threshold;
  return (
    <div className="meter">
      <div className="label">
        <span>{label}</span>
        <span className="meter-value-group">
          <strong className={over ? 'meter-value-over' : 'meter-value-under'}>{value.toFixed(2)}</strong>
          <span>
            {over ? '≥' : '<'} threshold {threshold.toFixed(2)} ({over ? 'over' : 'under'})
          </span>
        </span>
      </div>
      <meter
        className="sr-only"
        min={0}
        max={1}
        value={value}
        aria-label={`${label} ${value.toFixed(2)}, threshold ${threshold.toFixed(2)}`}
      />
      <svg
        className="meter-svg"
        viewBox="0 0 100 14"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x={0}
          y={3}
          width={100}
          height={8}
          rx={2}
          className="meter-svg-bg"
          vectorEffect="non-scaling-stroke"
        />
        {pct > 0 && (
          <rect
            x={0}
            y={3}
            width={pct}
            height={8}
            rx={2}
            className={over ? 'meter-svg-fill meter-svg-fill--over' : 'meter-svg-fill'}
          />
        )}
        <line
          x1={threshPct}
          y1={0}
          x2={threshPct}
          y2={14}
          className="meter-svg-thresh"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

function FlagDisclosures({ breakdown }: { breakdown: OrderBreakdown }) {
  const panelId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [openFlag, setOpenFlag] = useState<string | null>(null);
  const [instant, setInstant] = useState(false);

  const flags = [
    ['two-sided', breakdown.two_sided],
    ['small', breakdown.small],
    ['degraded', breakdown.degraded],
    ['missing', breakdown.missing],
    ['changes covered unit', breakdown.changes_covered_unit],
  ] as const;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || openFlag === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      const trigger = btnRefs.current[openFlag];
      setOpenFlag(null);
      setInstant(false);
      trigger?.focus();
    };
    el.addEventListener('keydown', onKeyDown);
    return () => el.removeEventListener('keydown', onKeyDown);
  }, [openFlag]);

  const toggle = (name: string) => {
    if (openFlag === name) {
      setOpenFlag(null);
      setInstant(false);
    } else {
      setInstant(openFlag !== null);
      setOpenFlag(name);
    }
  };

  return (
    <div ref={wrapRef}>
      <div className="flag-list">
        {flags.map(([name, active]) => (
          <button
            key={name}
            ref={(el) => {
              btnRefs.current[name] = el;
            }}
            type="button"
            className={`flag-btn${active ? ' flag-btn--on' : ''}`}
            aria-expanded={openFlag === name}
            aria-controls={openFlag === name ? panelId : undefined}
            onClick={() => toggle(name)}
          >
            {name}: {String(active)}
          </button>
        ))}
      </div>
      {openFlag !== null && (
        <div id={panelId} className="flag-disclosure" data-instant={instant ? 'true' : 'false'}>
          <span>
            <strong>{openFlag}:</strong> {FLAG_HELP[openFlag] ?? 'Order matching signal.'}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              const trigger = btnRefs.current[openFlag];
              setOpenFlag(null);
              setInstant(false);
              trigger?.focus();
            }}
            aria-label={`Close ${openFlag} explanation`}
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}

export function DecisionDetail({ results, top }: { results: WriteResult[]; top: WriteResult }) {
  const bd = (top.decision.breakdown as OrderBreakdown[]).filter(
    (b) => b && typeof b === 'object' && 'order_id' in b,
  );
  const degraded = results.some((r) => (r.decision.breakdown as OrderBreakdown[]).some((b) => b?.degraded));
  const errorOpen = results.find((r) => r.decision.outcome === 'error_open');
  const hasMeters = top.decision.edit_score !== null || top.decision.prox_score !== null;
  const decisionJson = JSON.stringify({ ...top.decision, latency_ms: undefined }, null, 2);

  return (
    <div className="stack-sm">
      {degraded && (
        <Banner kind="warn" title="parse-degraded unit" testId="banner-degraded">
          More than 20% of a unit sits under tree-sitter ERROR nodes, so this order can only reach the warn
          tier.
        </Banner>
      )}
      {errorOpen && (
        <Banner kind="error" title="error_open: failed open" testId="banner-error-open">
          The engine threw, so the write was allowed (§5.12 fail open).{' '}
          {JSON.stringify(errorOpen.decision.breakdown[0])}
        </Banner>
      )}
      {hasMeters && (
        <div className="meters-panel">
          {top.decision.edit_score !== null && (
            <Meter
              label="Edit score"
              value={top.decision.edit_score}
              threshold={DEFAULT_MATCH_CONFIG.threshold}
            />
          )}
          {top.decision.prox_score !== null && (
            <Meter
              label="Proximity"
              value={top.decision.prox_score}
              threshold={DEFAULT_MATCH_CONFIG.prox_threshold}
            />
          )}
        </div>
      )}
      {bd[0] && (
        <dl className="kv">
          <dt>Matched added</dt>
          <dd>
            w(A∩A′) {bd[0].iA} of w(A) {bd[0].wA}
          </dd>
          <dt>Matched removed</dt>
          <dd>
            w(R∩R′) {bd[0].iR} of w(R) {bd[0].wR}
          </dd>
          <dt>Score</dt>
          <dd>
            ({bd[0].iA} + {bd[0].iR}) ÷ ({bd[0].wA} + {bd[0].wR}) = {bd[0].edit.toFixed(3)}
          </dd>
          <dt>Flags</dt>
          <dd>
            <FlagDisclosures breakdown={bd[0]} />
          </dd>
        </dl>
      )}
      <TerminalBlock
        title={
          <>
            <span>stderr</span>
            {top.output.provisionalText && <StatusBadge tone="warn">UI stand-in text</StatusBadge>}
          </>
        }
        tone="stderr"
        copyText={top.output.stderr || undefined}
        preTestId="stderr"
      >
        {top.output.stderr || '(empty)'}
      </TerminalBlock>
      {top.output.stdout && (
        <TerminalBlock title="stdout" copyText={top.output.stdout} preTestId="stdout">
          {top.output.stdout}
        </TerminalBlock>
      )}
      <details className="decision-json-details">
        <summary>Decision JSON</summary>
        <TerminalBlock title="Decision payload" copyText={decisionJson} preTestId="decision-json">
          {decisionJson}
        </TerminalBlock>
      </details>
    </div>
  );
}
