import { applyTool, grammarForPath } from '@dnr/core';
import type { CaseBundle } from '@dnr/schemas';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useConfig } from '../app/context';
import { Link, useRouter } from '../app/router';
import {
  Banner,
  CopyButton,
  EmptyState,
  ErrorBanner,
  Icon,
  Loading,
  PageHeader,
  StatusBadge,
  useAsync,
  useTitle,
} from '../components/common';
import { strReplaceFor } from '../engine/replay';
import { CaseEngine, initialState, type WriteResult } from '../engine/session';
import { DecisionDetail, Verdict } from './Play';
import './workbench.css';

export function fixtureFor(bundle: CaseBundle, presetId: string): string | null {
  const p = bundle.presets.find((x) => x.id === presetId);
  const w = p?.writes[0];
  const f = bundle.files.find((x) => x.path === w?.path);
  if (!w || !f) return null;
  const sr = strReplaceFor(f.baseline_text, w.proposed_text);
  if (!sr) return null;
  return JSON.stringify(
    {
      hook_event_name: 'PreToolUse',
      session_id: 'replay-example',
      cwd: '/work/repo',
      tool_name: 'fs_write',
      tool_input: { command: 'str_replace', path: `/work/repo/${w.path}`, ...sr },
    },
    null,
    2,
  );
}

type JsonValidation =
  | { kind: 'empty' }
  | { kind: 'invalid'; message: string }
  | { kind: 'warn'; message: string }
  | { kind: 'ok'; toolName: string; path: string | null };

function validateStdinJson(raw: string): JsonValidation {
  if (!raw.trim()) return { kind: 'empty' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    const msg = e instanceof Error ? e.message.replace(/^JSON\.parse:\s*/i, '') : 'Syntax error';
    return { kind: 'invalid', message: msg };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { kind: 'warn', message: 'Expected a JSON object with tool_name and tool_input.' };
  }
  const obj = parsed as Record<string, unknown>;
  const toolName = typeof obj.tool_name === 'string' && obj.tool_name.length > 0 ? obj.tool_name : null;
  if (!toolName) {
    return { kind: 'warn', message: 'Valid JSON, missing tool_name string.' };
  }
  const input =
    obj.tool_input && typeof obj.tool_input === 'object' ? (obj.tool_input as Record<string, unknown>) : null;
  const path =
    input && typeof input.path === 'string'
      ? input.path
      : input && typeof input.file_path === 'string'
        ? input.file_path
        : null;
  return { kind: 'ok', toolName, path };
}

export function Replay() {
  useTitle('Replay');
  const cfg = useConfig();
  const router = useRouter();
  const ids = useId();
  const exampleParam = router.search.get('example');
  const appliedExampleRef = useRef<string | null>(null);
  const idx = useAsync(() => cfg.loadCaseIndex(), []);
  const [caseId, setCaseId] = useState<string>('');
  const [fixture, setFixture] = useState<string>('');
  const cid = caseId || idx.data?.[0]?.id || '';
  const eng = useAsync(async () => {
    if (!cid) return null;
    const bundle = await cfg.loadCase(cid);
    const { createLazyProvider } = await import('../engine/grammar');
    const provider = createLazyProvider(cfg.grammarUrls);
    await provider.ensure([
      ...new Set(bundle.files.map((f) => grammarForPath(f.path)).filter((g) => g !== null)),
    ]);
    return { bundle, engine: new CaseEngine(provider, bundle) };
  }, [cid]);
  const [text, setText] = useState('');
  const [result, setResult] = useState<WriteResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!exampleParam || !eng.data || appliedExampleRef.current === `${cid}:${exampleParam}`) return;
    const match = eng.data.bundle.presets.find((p) => p.id === exampleParam || p.kind === exampleParam);
    if (!match) return;
    const payload = fixtureFor(eng.data.bundle, match.id);
    if (payload) {
      appliedExampleRef.current = `${cid}:${exampleParam}`;
      setFixture(match.id);
      setText(payload);
    }
  }, [exampleParam, eng.data, cid]);

  const validation = useMemo(() => validateStdinJson(text), [text]);

  const run = async () => {
    setError(null);
    setResult(null);
    if (!eng.data) return;
    const { bundle, engine } = eng.data;
    let ev: { tool_name?: unknown; tool_input?: unknown; cwd?: unknown };
    try {
      ev = JSON.parse(text);
    } catch {
      return setError('Not JSON. Paste the raw stdin of a PreToolUse event.');
    }
    const tool = typeof ev.tool_name === 'string' ? ev.tool_name : '';
    const cwd = typeof ev.cwd === 'string' ? ev.cwd.replace(/\/$/, '') : '';
    const rel = (p: string) =>
      cwd && p.startsWith(`${cwd}/`) ? p.slice(cwd.length + 1) : p.replace(/^\.\//, '');
    const s = initialState(bundle, cfg.clock.now());
    const effect = applyTool(tool, ev.tool_input, (p) => s.files[rel(p)] ?? null);
    if (effect.kind === 'none')
      return setError(`Tool "${tool}" has no target path: nothing to check (allow).`);
    if (effect.kind === 'passthrough') return setError(`Passed through: ${effect.reason}`);
    if (effect.kind === 'unknown')
      return setError('Unknown write-tagged tool: the hook can only warn (warn tier).');
    const path = rel(effect.path);
    // The order as this browser has it: a simulated approval in /play applies here too.
    const order = (await cfg.sim.orderFor(bundle.order.id)) ?? bundle.order;
    setStatus(order.status);
    setResult(engine.send(s, order, { path, proposed_text: effect.text ?? '' }).result);
  };

  return (
    <>
      <PageHeader
        compact
        title="Replay a hook event"
        lede="Paste the raw stdin JSON of a Kiro PreToolUse event, or pick an example built from a case preset. The decision runs against the case's post-revert baseline, in a fresh session."
      />
      {idx.error !== undefined && <ErrorBanner error={idx.error} />}
      {eng.error !== undefined && <ErrorBanner error={eng.error} />}

      <div className="replay-grid">
        <section className="card replay-input-card" aria-label="Hook event input">
          <div className="split-2">
            <div className="field">
              <label htmlFor={`${ids}-case`}>Case (baseline and order)</label>
              <select
                id={`${ids}-case`}
                value={cid}
                onChange={(e) => {
                  setCaseId(e.target.value);
                  setFixture('');
                }}
              >
                {idx.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id}: {c.title.slice(0, 60)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor={`${ids}-fx`}>Example event</label>
              <select
                id={`${ids}-fx`}
                value={fixture}
                onChange={(e) => {
                  const next = e.target.value;
                  setFixture(next);
                  if (eng.data && next) setText(fixtureFor(eng.data.bundle, next) ?? '');
                }}
              >
                <option value="">Choose…</option>
                {eng.data?.bundle.presets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <div className="row-between">
              <label htmlFor={`${ids}-stdin`}>PreToolUse stdin</label>
              {text && <CopyButton text={text} label="Copy JSON" />}
            </div>
            <textarea
              id={`${ids}-stdin`}
              className="code replay-textarea"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && eng.data) {
                  e.preventDefault();
                  void run();
                }
              }}
              aria-invalid={validation.kind === 'invalid' ? true : undefined}
              aria-describedby={`${ids}-valid`}
              spellCheck={false}
              placeholder='{"hook_event_name":"PreToolUse","tool_name":"fs_write","tool_input":{...}}'
            />
            <div
              id={`${ids}-valid`}
              className={`replay-validation${validation.kind === 'ok' ? ' replay-validation--ok' : validation.kind === 'warn' ? ' replay-validation--warn' : validation.kind === 'invalid' ? ' replay-validation--error' : ''}`}
              data-testid="replay-validation"
            >
              {validation.kind === 'empty' && (
                <span>Paste PreToolUse JSON or choose an example event above.</span>
              )}
              {validation.kind === 'invalid' && (
                <>
                  <Icon name="error" size={14} />
                  <span>Invalid JSON: {validation.message}</span>
                </>
              )}
              {validation.kind === 'warn' && (
                <>
                  <Icon name="warn" size={14} />
                  <span>{validation.message}</span>
                </>
              )}
              {validation.kind === 'ok' && (
                <>
                  <Icon name="allow" size={14} />
                  <span>
                    Valid JSON: tool <code>{validation.toolName}</code>
                    {validation.path && (
                      <>
                        {' '}
                        targeting <code className="url-wrap">{validation.path}</code>
                      </>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="row-between">
            <div className="row-tight">
              <button
                type="button"
                className="btn primary"
                onClick={() => void run()}
                disabled={!eng.data}
                data-testid="replay-run"
              >
                <Icon name="play" size={14} />
                <span>Decide</span>
              </button>
              <kbd className="kbd-hint">⌘/Ctrl+Enter</kbd>
            </div>
            {eng.loading ? (
              <Loading what="grammar" variant="inline" />
            ) : (
              cid && (
                <span className="muted-note">
                  Grammar ready for <code>{cid}</code>
                </span>
              )
            )}
          </div>
        </section>

        <section className="replay-output" aria-label="Replay decision">
          <div aria-live="polite" role="status" className="stack-sm">
            {error && (
              <Banner kind="info" title="No decision" testId="replay-note">
                {error}
              </Banner>
            )}
            {result && (
              <div className="stack-sm" data-testid="replay-result">
                <div className="replay-order-bar">
                  <span>
                    Order <code>{eng.data?.bundle.order.id}</code> in this browser:
                  </span>
                  <StatusBadge
                    tone={status === 'approved' ? 'allow' : status === 'draft' ? 'warn' : 'neutral'}
                    icon={status === 'approved' ? 'shield' : 'info'}
                  >
                    {status}
                  </StatusBadge>
                  {status === 'draft' && (
                    <span className="muted-note">
                      (not enforced: approve it in <Link to={`/play/${cid}`}>/play</Link>, simulated, to see
                      enforcement)
                    </span>
                  )}
                </div>
                <Verdict r={result} />
                <DecisionDetail results={[result]} top={result} />
              </div>
            )}
            {!error && !result && (
              <EmptyState
                icon="terminal"
                title="Ready to decide"
                description="Pick an example event or paste raw PreToolUse stdin JSON, then select Decide to inspect the verdict, score meters, and hook output."
              />
            )}
          </div>
        </section>
      </div>
    </>
  );
}
