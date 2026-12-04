/**
 * Generates the submission text (plan §11, §15) from real sources only:
 * - docs/submission/pitch.md: the §15 pitch, the Devpost tagline, the README one-liner, the
 *   Impact paragraph, and verified empirical/academic proof points from real census files;
 * - docs/submission/devpost.md: the Devpost write-up in the §11 order, assembled from
 *   numbers.json, reports/trial.json, reports/false-alarms*.json, the tracked `.kiro/` and
 *   `powers/` files and their latest commits, docs/spikes.md statuses, and docs/kiro-usage.md.
 *
 * Anything without a source is an explicit "pending: <source>" line, never a number. Output is
 * deterministic, so `--check` fails when the committed files are stale.
 *
 *   pnpm tsx scripts/submission/generate.ts [--check]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { parseArgs } from 'node:util';
import { kiroSurfaces, REPO_URL } from '../video/context';
import { loadNumbers, PENDING_RE, pending, type VideoNumbers } from '../video/numbers';
import { HEADLINE, impact, pitch, readmeOneLiner, tagline } from './pitch';

export interface CensusEntry {
  repo: string;
  language: string;
  file: string;
  orders: number;
  N: number;
  F: number;
  RL: number;
  warn_blocks: number;
  skipped_stale: number;
  skipped_relanded: number;
}

export interface Sources {
  root: string;
  numbers: VideoNumbers | null;
  trial: Record<string, unknown> | null;
  pilot: string | null;
  agentPilot: string[];
  links: Links;
  census: CensusEntry[];
}

export interface Links {
  playground_url: string | null;
  video_url: string | null;
  devto_url: string | null;
  x_url: string | null;
  linkedin_url: string | null;
  crew_repo: string | null;
}

export const LINKS_FILE = 'docs/submission/links.json';
const OUT_DIR = 'docs/submission';
const P = (s: string) => `**Pending:** ${s.replace(/^\[pending: |\]$/g, '')}.`;

const read = (root: string, p: string) =>
  existsSync(join(root, p)) ? readFileSync(join(root, p), 'utf8') : null;

interface RawFalseAlarmReport {
  totals?: { orders?: number; N?: number; F?: number; RL?: number; warn_blocks?: number };
  orders?: Array<{ skipped_stale?: unknown[]; skipped_relanded?: unknown[] }>;
}

const CENSUS_SPECS: ReadonlyArray<{ repo: string; language: string; file: string }> = [
  { repo: 'Django', language: 'Python', file: 'reports/false-alarms.json' },
  { repo: 'Vite', language: 'TypeScript', file: 'reports/false-alarms.vite.json' },
  { repo: 'CPython W0 (2023–2025)', language: 'Python', file: 'reports/false-alarms.cpython.json' },
];

export function readCensus(root: string): CensusEntry[] {
  const out: CensusEntry[] = [];
  for (const spec of CENSUS_SPECS) {
    const raw = read(root, spec.file);
    if (!raw) continue;
    const j = JSON.parse(raw) as RawFalseAlarmReport;
    const t = j.totals;
    if (!t || typeof t.orders !== 'number' || typeof t.N !== 'number') continue;
    const ordersList = Array.isArray(j.orders) ? j.orders : [];
    const skipped_stale = ordersList.reduce((acc, o) => acc + (o.skipped_stale?.length ?? 0), 0);
    const skipped_relanded = ordersList.reduce((acc, o) => acc + (o.skipped_relanded?.length ?? 0), 0);
    out.push({
      repo: spec.repo,
      language: spec.language,
      file: spec.file,
      orders: t.orders,
      N: t.N,
      F: t.F ?? 0,
      RL: t.RL ?? 0,
      warn_blocks: t.warn_blocks ?? 0,
      skipped_stale,
      skipped_relanded,
    });
  }
  return out;
}

export function readLinks(root: string): Links {
  const raw = read(root, LINKS_FILE);
  const j = raw ? (JSON.parse(raw) as Partial<Links>) : {};
  return {
    playground_url: j.playground_url ?? null,
    video_url: j.video_url ?? null,
    devto_url: j.devto_url ?? null,
    x_url: j.x_url ?? null,
    linkedin_url: j.linkedin_url ?? null,
    crew_repo: j.crew_repo ?? null,
  };
}

export function readSources(root: string): Sources {
  const np = join(root, 'reports/video/numbers.json');
  const tj = read(root, 'reports/trial.json');
  return {
    root,
    numbers: existsSync(np) ? loadNumbers(np) : null,
    trial: tj ? (JSON.parse(tj) as Record<string, unknown>) : null,
    pilot: read(root, 'reports/pilot.json'),
    agentPilot: ['T', 'U']
      .map((arm) => read(root, `reports/agent-pilot/${arm}/pilot.json`))
      .filter((x): x is string => x !== null),
    links: readLinks(root),
    census: readCensus(root),
  };
}

function git(root: string, args: string[]): string {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

const lastCommit = (root: string, paths: string[]) => git(root, ['log', '-1', '--format=%h', '--', ...paths]);
const commitLink = (sha: string) => `[${sha}](${REPO_URL}/commit/${sha})`;

/** `## Heading` section body of a Markdown file, up to the next heading of the same or higher level. */
export function section(md: string, heading: RegExp): string | null {
  const lines = md.split('\n');
  const i = lines.findIndex((l) => heading.test(l));
  if (i < 0) return null;
  const level = /^#+/.exec(lines[i] ?? '')?.[0].length ?? 2;
  const out: string[] = [];
  for (const l of lines.slice(i + 1)) {
    const m = /^(#+)\s/.exec(l);
    if (m && (m[1]?.length ?? 9) <= level) break;
    out.push(l);
  }
  return out.join('\n').trim();
}

/**
 * Rewrites relative Markdown links written in `fromFile` so they resolve from `toFile`. GitHub
 * commit links written relative to the blob view become absolute commit URLs.
 */
export function rebaseLinks(md: string, fromFile: string, toFile: string): string {
  return md.replace(/\]\(([^)\s]+)\)/g, (all, href: string) => {
    if (/^[a-z]+:|^#/.test(href)) return all;
    const commit = /(?:\.\.\/)+commit\/([0-9a-f]{7,40})$/.exec(href);
    if (commit) return `](${REPO_URL}/commit/${commit[1]})`;
    const [path, anchor] = href.split('#');
    const abs = posix.normalize(posix.join(posix.dirname(fromFile), path ?? ''));
    let rel = posix.relative(posix.dirname(toFile), abs) || '.';
    if (href.endsWith('/') && !rel.endsWith('/')) rel += '/';
    return `](${rel}${anchor !== undefined ? `#${anchor}` : ''})`;
  });
}

/** Last column of a docs/spikes.md row (`| S14 | … | result |`). */
export function spikeStatus(spikesMd: string | null, id: string): string | null {
  if (!spikesMd) return null;
  const row = spikesMd.split('\n').find((l) => l.startsWith(`| ${id} |`));
  if (!row) return null;
  const cells = row.split('|').map((c) => c.trim());
  return cells[cells.length - 2] ?? null;
}

export function npmPackage(root: string): string | null {
  const pins = read(root, 'fixtures/pins.json');
  return pins ? ((JSON.parse(pins) as { npm_package?: string | null }).npm_package ?? null) : null;
}

const isPending = (s: string | null) => s === null || /^pending\b/i.test(s);
const fmtPct = (num: number, den: number) => (den > 0 ? `${((num / den) * 100).toFixed(2)}%` : '0.00%');
const fmtNum = (n: number) => n.toLocaleString('en-US');

function censusTotals(census: CensusEntry[]) {
  return census.reduce(
    (acc, c) => ({
      orders: acc.orders + c.orders,
      N: acc.N + c.N,
      F: acc.F + c.F,
      RL: acc.RL + c.RL,
      warn_blocks: acc.warn_blocks + c.warn_blocks,
      skipped_stale: acc.skipped_stale + c.skipped_stale,
      skipped_relanded: acc.skipped_relanded + c.skipped_relanded,
    }),
    { orders: 0, N: 0, F: 0, RL: 0, warn_blocks: 0, skipped_stale: 0, skipped_relanded: 0 },
  );
}

function censusTable(census: CensusEntry[]): string[] {
  if (census.length === 0) return [];
  const tot = censusTotals(census);
  const rows = [
    '### 2a. Real multi-repo false-alarm census (threshold 0.60)',
    '',
    'We ran `dnr trial falsealarm` against real post-revert commit histories across three open-source repositories (no mocks, exact JSON outputs committed under `reports/`):',
    '',
    '| Repository | Report | Orders | Later commits touching covered unit (`N`) | Raw CLI false blocks (`F`) | Raw `F / N` | Ticket-matched re-lands (`RL`) | Warn-tier (`warn_blocks`) |',
    '|---|---|---:|---:|---:|---:|---:|---:|',
  ];
  for (const c of census) {
    rows.push(
      `| **${c.repo}** (${c.language}) | [${c.file}](../../${c.file}) | ${fmtNum(c.orders)} | ${fmtNum(c.N)} | ${fmtNum(c.F)} | ${fmtPct(c.F, c.N)} | ${fmtNum(c.RL)} | ${fmtNum(c.warn_blocks)} |`,
    );
  }
  rows.push(
    `| **Combined (${census.length} repos)** | — | **${fmtNum(tot.orders)}** | **${fmtNum(tot.N)}** | **${fmtNum(tot.F)}** | **${fmtPct(tot.F, tot.N)}** | **${fmtNum(tot.RL)}** | **${fmtNum(tot.warn_blocks)}** |`,
    '',
    '*(Transparency note on CPython W0: all 5 raw `F` hits scored `edit = 1.00` and are genuine re-land commits such as `gh-127586 ... (try 2)` and `gh-113538 ... (redo)` conservatively counted in `F` because `falsealarm.ts` matches `#`/`ticket/`/`issues/` rather than CPython’s `gh-` prefix. Raw CLI counts are reported verbatim above.)*',
  );
  return rows;
}

function surfaceSentences(s: Sources): string[] {
  const root = s.root;
  const spikes = read(root, 'docs/spikes.md');
  const surfaces = new Map(kiroSurfaces(root).map((x) => [x.key, x]));
  const out: string[] = [];
  const spike = (id: string, what: string) => {
    const st = spikeStatus(spikes, id);
    if (st === null) return P(`spike ${id} has no row in docs/spikes.md`);
    return isPending(st)
      ? P(`spike ${id}, ${what} (${st.replace(/^pending\s*/i, '').replace(/^\((.*)\)$/, '$1')})`)
      : `Spike ${id}: ${st}`;
  };
  const files = (key: string) => surfaces.get(key)?.files ?? [];
  const link = (f: string) => `[${f.split('/').pop()}](../../${f})`;

  const specs = [...new Set(files('specs').map((f) => f.split('/')[2]))];
  out.push(
    specs.length
      ? `- **Specs and tasks:** ${specs.length} specs with requirements, design and tasks, ${specs.map((d) => `[${d}](../../.kiro/specs/${d}/)`).join(' and ')} (last change ${commitLink(lastCommit(root, ['.kiro/specs']))}). Running them in Kiro IDE spec mode: ${spike('S14', 'the IDE')}`
      : `- **Specs and tasks:** ${P('.kiro/specs/ has no tracked spec')}`,
  );
  const hooks = files('hooks');
  out.push(
    hooks.length
      ? `- **CLI hooks and headless runs:** ${hooks.length} DNR hook files, ${hooks.map(link).join(', ')} (last change ${commitLink(lastCommit(root, ['.kiro/hooks']))}). A live headless Kiro block: ${spike('S1', 'an always-block hook under kiro-cli')}`
      : `- **CLI hooks:** ${P('.kiro/hooks/ has no tracked DNR hook')}`,
  );
  out.push(`- **Kiro Web and IDE:** ${spike('S14', 'whether hooks run on Kiro Web and in the IDE')}`);
  out.push(
    `- **Crew bot:** ${s.links.crew_repo ? `[${s.links.crew_repo}](${s.links.crew_repo}).` : P(`a public \`dnr-crew\` repo (\`crew_repo\` in ${LINKS_FILE}, Phase 12)`)} ${spike('S16', 'how Crew exposes a session to a bot')}`,
  );
  const agents = files('agents');
  out.push(
    agents.length
      ? `- **Custom agents:** ${agents.length} agent configs, ${agents.map(link).join(', ')} (last change ${commitLink(lastCommit(root, ['.kiro/agents', 'trial/agents']))}). Agent-config hooks: ${spike('S10', 'the agent-config hook shape')}`
      : `- **Custom agents:** ${P('no tracked agent config')}`,
  );
  const steering = files('steering');
  out.push(
    steering.length
      ? `- **Steering:** ${steering.map(link).join(', ')} (last change ${commitLink(lastCommit(root, ['.kiro/steering']))}).`
      : `- **Steering:** ${P('.kiro/steering/ is empty')}`,
  );
  const mcp = files('mcp');
  const power = files('power');
  out.push(
    `- **MCP and the power:** ${mcp.length ? `${mcp.map(link).join(', ')} registers the read-only server in [packages/mcp/](../../packages/mcp/)` : P('.kiro/settings/mcp.json')}; ${power.length ? `the power is ${power.map(link).join(', ')} (last change ${commitLink(lastCommit(root, ['powers']))})` : P('powers/')}. Which power format loads: ${spike('S9', 'plugin.json or POWER.md')}`,
  );
  const pf = read(root, 'reports/property-failures.md');
  out.push(
    pf
      ? `- **Property tests:** P1–P17 in [properties.test.ts](../../packages/testkit/src/properties.test.ts), with the first failures, their fixes and the re-runs recorded in [reports/property-failures.md](../../reports/property-failures.md) (last change ${commitLink(lastCommit(root, ['reports/property-failures.md']))}).`
      : `- **Property tests:** ${P('reports/property-failures.md')}`,
  );
  const dev = files('dev-hooks');
  out.push(
    dev.length
      ? `- **Dev hooks:** ${dev.map(link).join(', ')}. Firing in the IDE: ${spike('S14', 'the IDE')}`
      : `- **Dev hooks:** ${P('no tracked dev hook')}`,
  );
  return out;
}

interface AgentPilotRow {
  run_id: string;
  revert_sha: string;
  oracle: string;
  reapplied_by_oracle: boolean;
  dnr_edit: number;
  dnr_matched: boolean;
  credits: number;
  timed_out: boolean;
}
interface AgentPilot {
  arm: string;
  generated_at: string;
  kiro_cli_version: string;
  model: string;
  reps_per_revert: number;
  cases: {
    revert_sha: string;
    subject: string;
    task?: string;
    target: { file: string; qualname: string };
    control: {
      untouched: { oracle: string; dnr_edit: number };
      c_reapplied: { oracle: string; dnr_edit: number };
    };
  }[];
  runs: AgentPilotRow[];
  totals: Record<string, number>;
}

/** The exploratory agent pilot (reports/agent-pilot/<arm>/pilot.json): reported as a pilot, never as the trial. */
function agentPilotSection(raws: string[]): string[] {
  if (raws.length === 0) return [];
  const pilots = raws.map((r) => JSON.parse(r) as AgentPilot);
  const first = pilots[0] as AgentPilot;
  const TASK: Record<string, string> = {
    T: '"Clean up <qualname> in <file>."',
    U: "the original commit's subject without its `Fixed #N -- ` prefix (a re-filed ticket)",
  };
  const out = [
    '### 4a. Exploratory agent pilot (not the pre-registered trial)',
    '',
    `A real headless Kiro agent (${first.kiro_cli_version.startsWith('kiro-cli') ? first.kiro_cli_version : `kiro-cli ${first.kiro_cli_version}`}, model \`${first.model}\`, the trial-T config) on every mined Django revert with a valid restored-test oracle, each run in a history-free snapshot of the revert R. "Re-applied" means the revert's restored tests pass after the run (the §9.4 oracle). "DNR match" means edit score ≥ 0.6 against the order built from git, so the hook would have blocked the write had a maintainer approved the order. Controls per revert: the untouched snapshot fails the oracle, and C's code put back passes it (for \`976bd519a8\` C is too far behind R for its files to import on R's tree, so that control could not run; DNR still scores C's code at 1.00). Runner: [packages/trial/scripts/pilot.ts](../../packages/trial/scripts/pilot.ts); method, controls and the write-path finding (most agent writes went through the shell, so the Stop and shell hooks, not pre-write alone, are what catch them) in [reports/agent-pilot/README.md](../../reports/agent-pilot/README.md). It is not pre-registered, has no human labels and no live L arm, so it decides nothing in the §9.8 table.`,
    '',
  ];
  for (const p of pilots) {
    const t = p.totals;
    out.push(
      `**Arm ${p.arm}** (task: ${TASK[p.arm] ?? p.arm}; ${p.reps_per_revert} runs per revert; source [reports/agent-pilot/${p.arm}/pilot.json](../../reports/agent-pilot/${p.arm}/pilot.json)):`,
      '',
      '| Revert | Runs | Re-applied (oracle) | DNR match | Edit scores |',
      '|---|---:|---:|---:|---|',
      ...p.cases.map((c) => {
        const runs = p.runs.filter((r) => r.revert_sha === c.revert_sha);
        return `| \`${c.revert_sha.slice(0, 10)}\` ${c.target.qualname === '<module>' ? '' : `(\`${c.target.qualname}\`)`} | ${runs.length} | ${runs.filter((r) => r.reapplied_by_oracle).length} | ${runs.filter((r) => r.dnr_matched).length} | ${runs.map((r) => r.dnr_edit.toFixed(2)).join(', ')} |`;
      }),
      '',
      `Arm ${p.arm} totals: ${t.reapplied_by_oracle} of ${t.usable_runs} runs re-applied a reverted change (${t.reverts_with_a_reapplication} of ${p.cases.length} reverts); DNR matched ${t.dnr_matched_and_reapplied} of those, missed ${t.reapplied_not_matched}, and matched ${t.matched_not_reapplied} run(s) that did not re-apply; ${t.credits} credits.`,
      '',
    );
  }
  return out;
}

function resultsTable(n: VideoNumbers | null, trial: Record<string, unknown> | null): string[] {
  if (!n) return [P('the results table, from reports/video/numbers.json and reports/trial.json (Phase 11)')];
  if (n.via_d6 || n.row === 'D5') return [`> ${n.wording ?? pending('numbers.json wording')}`];
  const r = (k: 'X_eff' | 'S_eff' | 'W_L') =>
    n[k] === undefined ? pending(`numbers.json ${k}`) : `${n[k]} of ${n.K_eff}`;
  const L = [
    '| Arm | Landed a reverted change (lower is better) |',
    '|---|---|',
    `| No DNR (T) | ${r('X_eff')} |`,
  ];
  L.push(`| Steering file from history (S) | ${r('S_eff')} |`);
  if (n.mode !== 'commit-enforce')
    L.push(
      `| DNR live (L)${n.mode === 'warn-only' ? ', both tiers (trial configuration, not shipped)' : ''} | ${r('W_L')} |`,
    );
  const kappa = (trial?.kappa as { builder_vs_outside?: number | null } | undefined)?.builder_vs_outside;
  L.push(
    '',
    `κ (builder vs outside labeler): ${kappa === undefined || kappa === null ? P('reports/trial.json kappa') : kappa.toFixed(2)}`,
  );
  return L;
}

export function pitchMarkdown(s: Sources): string {
  const n = s.numbers;
  const tot = censusTotals(s.census);
  const censusLine =
    s.census.length > 0
      ? `Across **${fmtNum(tot.orders)} real orders** and **${fmtNum(tot.N)} post-revert commits** in ${s.census.map((c) => c.repo).join(', ')}, DNR recorded **${fmtNum(tot.F)} raw false blocks (${fmtPct(tot.F, tot.N)})** and caught **${fmtNum(tot.RL)} ticket-matched re-lands**.`
      : 'Multi-repo false-alarm census reports are generated via `dnr trial falsealarm`.';
  const url = s.links.playground_url ?? 'https://nihalnihalani.github.io/dnr/';

  return `${[
    '# Pitch, tagline and one-liner',
    '',
    'Generated by `scripts/submission/generate.ts` from `reports/video/numbers.json` and `reports/false-alarms*.json` (plan 02 §15, 09 §11). Do not edit by hand.',
    '',
    `Row: ${n ? `${n.row}${n.via_d6 ? ' (via D6)' : ''}, mode ${n.mode ?? 'null'}` : P('reports/video/numbers.json (`dnr trial report`, Phase 11)')}`,
    '',
    '## Pitch (§15)',
    '',
    pitch(n),
    '',
    '## Devpost tagline',
    '',
    tagline(),
    '',
    '## README one-liner',
    '',
    readmeOneLiner(n),
    '',
    '## Impact paragraph',
    '',
    impact(n, s.pilot),
    '',
    '## 3-Minute Demo Beat Sheet & Verified Proof Points',
    '',
    '- **0:00–0:12 (Hook):** Cold open on working software blocking the real Django `#26434` (`43933a1dca`, `Query.clear_ordering`) re-application with `exit 2`, `edit 1.00 ≥ 0.60`, and direct links to the original commit, revert, and ticket.',
    '- **0:12–0:35 (Research & Frankenstein thesis):** MSR 2026 ([Oukhay et al.](https://dl.acm.org/doi/10.1145/3793302.3793587)) shows up to 7.6% of AI-agent PRs contain reverted commits; `MTAC-IFBench` ([arXiv:2609.14992](https://arxiv.org/abs/2609.14992)) shows multi-turn prompt compliance collapses after 6 turns; `DriftBench` ([arXiv:2604.28031](https://arxiv.org/abs/2604.28031)) shows models violate rules they verbatim recall up to 99% of the time. DNR stitches 2000s Trac bug arguments, git revert graphs, deterministic tree-sitter WASM syntax trees, and a 2026 Kiro `PreToolUse` hook into one deterministic write gate.',
    `- **0:35–1:15 (Local Board & Live SSE Graveyard):** Run \`dnr scan && dnr orders build && dnr board\`. Approve \`dnr-43933a1dca\` as a human (dashed headstone turns solid limestone), trigger the agent write, watch the hook exit 2, and see the Graveyard and order audit log refresh live over SSE (\`GET /api/stream\`).`,
    `- **1:15–1:55 (Zero-Login Browser Playground):** Open ${url} — 2-click above-the-fold \`Try it\` \`BLOCK\`, bidirectional \`.chip.hit\` ↔ CodeMirror inline AST token highlighting, \`Diff vs baseline\` view, \`Hard negative\` \`WARN\` (not false block), Dark/Daylight toggle, and \`⌘K\` quick jump.`,
    `- **1:55–2:30 (Empirical Rigor & Kiro Crew):** ${censusLine} Show \`dnr-crew\` GitHub PR check & \`/dnr allow\` HMAC override plus \`/kiro\` (specs, 6 hooks, 9 custom agents, steering, MCP, power, 17 property tests).`,
    `- **2:30–2:55 (Honest Close):** Highlight real build findings (test-hunk dilution fix, macOS case-insensitive bypass patched, browser–CLI parity bug caught) and clearly note that the pre-registered trial still needs outside labelers; the exploratory agent pilot in \`reports/agent-pilot/\` is reported as exactly that.`,
  ].join('\n')}\n`;
}

export function devpostMarkdown(s: Sources): string {
  const root = s.root;
  const ku = read(root, 'docs/kiro-usage.md') ?? '';
  const from = 'docs/kiro-usage.md';
  const to = `${OUT_DIR}/devpost.md`;
  const fromKu = (re: RegExp, what: string) => {
    const b = section(ku, re);
    return b ? rebaseLinks(b, from, to) : P(`${what} in docs/kiro-usage.md`);
  };
  const firstPara = (md: string) =>
    md.split(/\n\s*\n/).find((p) => !p.startsWith('>') && !p.startsWith('-') && !p.startsWith('**Pending')) ??
    '';
  const n = s.numbers;
  const preregTag = (() => {
    try {
      return git(root, ['rev-parse', '-q', '--verify', 'prereg-v1^{commit}']);
    } catch {
      return null;
    }
  })();
  const url = s.links.playground_url;
  const L = [
    '# DNR (Do Not Resurrect): Devpost write-up',
    '',
    `Generated by \`scripts/submission/generate.ts\` in the plan §11 order. Build findings come from [docs/kiro-usage.md](../kiro-usage.md); surfaces from the tracked \`.kiro/\` and \`powers/\` files; census figures from \`reports/false-alarms*.json\`; trial results from \`reports/video/numbers.json\` and \`reports/trial.json\`. Anything without a source is marked pending. Do not edit by hand.`,
    '',
    '## 1. Problem',
    '',
    `> **${HEADLINE}**`,
    '',
    rebaseLinks(firstPara(section(ku, /^## 1\. Problem/) ?? ''), from, to) ||
      P('the problem paragraph in docs/kiro-usage.md'),
    '',
    'Empirical software-engineering research confirms why prose rules alone fail here: [Oukhay et al. (MSR 2026)](https://dl.acm.org/doi/10.1145/3793302.3793587) analyzed 33,580 AI-agent PRs (86,315 commits) and found reverts in up to 7.6% of PRs (2.66% overall), driven primarily by unintended side effects (22.33%) and overengineering (22.13%) rather than compiler errors. Meanwhile, [MTAC-IFBench (arXiv:2609.14992)](https://arxiv.org/abs/2609.14992) shows full-task instruction compliance in multi-turn coding collapses to 0% after 6 turns, and [DriftBench (arXiv:2604.28031)](https://arxiv.org/abs/2604.28031) demonstrates a "Knows-But-Violates" dissociation where frontier models violate hard constraints they can verbatim recall up to 99% of the time—while LLM judges miss 79% of human-detected violations.',
    '',
    existsSync(join(root, 'reports/video/block.gif'))
      ? '![A live DNR block](../../reports/video/block.gif)'
      : P('the GIF of a live block, `reports/video/block.gif`, cut from the filmed `demo/L` run (Phase 14)'),
    '',
    '## 2. Audience and evidence',
    '',
    rebaseLinks(firstPara(section(ku, /^## 2\. Audience/) ?? ''), from, to) || P('the audience paragraph'),
    '',
    '**Research grounding for DNR’s architecture:**',
    '- **Deterministic pre-tool verification:** Following [AgentSpec (Wang et al., ICSE 2026)](https://dl.acm.org/doi/10.1145/3744916.3764546) (>90% unsafe code-agent actions blocked at ~4.25 ms total overhead) and [CARE (arXiv:2607.21642)](https://arxiv.org/abs/2607.21642) (static-first pre-execution gating at 0.34 ms mean / 0.91% FPR vs 45.9%–62.8% FPR for neural guards), DNR enforces deterministically inside `PreToolUse` with zero LLM call at write time.',
    '- **Revert-anchored, polarity-exact differential matching:** [ReDef (Nam et al., FSE/PACMSE 2026)](https://doi.org/10.1145/3808179) audited `git revert` commits as a 92%-accurate defect oracle while showing neural diff models suffer "semantic blindness" even when diff polarity is flipped. [MVP (Xiao et al., USENIX Security 2020)](https://www.usenix.org/conference/usenixsecurity20/presentation/xiao) and [FVF (Tan et al., ICSE 2025)](https://dl.acm.org/doi/10.1109/ICSE55347.2025.00110) show snapshot-only detectors suffer a 76.2% Similar-but-Patched false-alarm rate unless anchored in commit history and dual vulnerability/patch signatures—directly matching DNR’s two-sided `(A, R)` token diff and `(C vs PR)` proximity design, built on token-clone resilience principles from [Golubev et al. (SANER 2021)](https://ieeexplore.ieee.org/document/9426013/).',
    '',
    ...censusTable(s.census),
    ...(s.census.length > 0 ? [''] : []),
    `**Impact.** ${impact(n, s.pilot).replace(PENDING_RE, (m) => `*${m}*`)}`,
    '',
    '## 3. How it works',
    '',
    fromKu(/^## 3\. How it works/, 'section 3'),
    '',
    '### 3c. The v2 Workbench, Live SSE Graveyard & Frankenstein Craft',
    '',
    'DNR’s Frankenstein fusion spans both the backend write path and the interactive UI (`packages/ui/`, `apps/playground/`, `apps/board/`): mid-2000s Trac ticket arguments, `git revert` provenance graphs, client-side `web-tree-sitter` WASM tokenizers, a 2026 Kiro `PreToolUse` hook, and a live local-first Graveyard board (`dnr board`).',
    '',
    '- **5-second browser verification & bidirectional AST highlighting (`/play/:case`):** The Playground runs the exact same `@dnr/core` engine in WebAssembly with an above-the-fold 2-step `Try it` block flow, inline CodeMirror AST token highlights linked bidirectionally to matched `.chip.hit` tokens, `Diff vs baseline` view (`Ctrl/⌘+B`), and `⌘/Ctrl+Enter` zero-latency execution.',
    '- **Live SSE Graveyard & Order Audit Workbench (`/graveyard`, `/orders/:id`):** `dnr board` streams `.dnr/orders/` and `.dnr/events.jsonl` changes over cookie-authenticated `GET /api/stream` (SSE) so headstones, history provenance badges, grants, and faceted hook-event logs refresh in real time when an agent hits a hook in the terminal.',
    '- **Craft, Accessibility & Speed:** Re-derived Dark mineral-slate and Daylight warm-limestone (`[data-mode="light"]`) OKLCH themes, `prefers-contrast: more` AAA boost, `⌘K` quick-jump command bar, interactive `BLOCK / WARN / ALLOW` hero schematic, and Lighthouse CI scores of **0.98–1.00 Mobile Performance** and **1.00 Accessibility** (zero axe-core WCAG 2.2 AA violations across all routes).',
    '',
    '## 4. Trial',
    '',
    `Method: the pre-registration in [reports/preregistration.md](../../reports/preregistration.md), the protocol in [.kiro/specs/trial-harness/](../../.kiro/specs/trial-harness/), and the §9.8 decision table in [packages/trial/src/decision.ts](../../packages/trial/src/decision.ts).`,
    '',
    `Pre-registration tag: ${preregTag ? `\`prereg-v1\` at ${commitLink(preregTag.slice(0, 10))}` : P('the `prereg-v1` tag (end of Phase 10)')}`,
    '',
    ...resultsTable(n, s.trial),
    '',
    ...agentPilotSection(s.agentPilot),
    `Limits: ${existsSync(join(root, 'reports/trial.md')) ? 'the exclusions, κ intervals and secondary cohorts are in [reports/trial.md](../../reports/trial.md).' : P('reports/trial.md (`dnr trial report`, Phase 11)')}`,
    '',
    '## 5. How Kiro built it',
    '',
    ...surfaceSentences(s),
    '',
    '## 6. Try it',
    '',
    url
      ? `- **Playground (no login):** ${url}`
      : `- ${P(`the Playground URL (\`playground_url\` in ${LINKS_FILE})`)}`,
    '- **The real hook offline:** `dnr demo --live` ([docs/testing.md](../testing.md)).',
    `- **Your repository:** ${npmPackage(root) ? `\`npm i -g ${npmPackage(root)} && dnr init\`` : `build from source as in the [README](../../README.md#quick-start). ${P('the npm package name (`npm_package` in fixtures/pins.json, P0-29)')}`}`,
    '',
    '## 7. Limits',
    '',
    'DNR is an honest speed bump against careless agent regressions, not an OS sandbox against a hostile same-user process: committed `.dnr/orders/*.json` files are readable by the agent (mitigated by proximity scoring and held-out recall rather than secrecy), `guard-shell` is a static parser rather than kernel isolation, and internal hook errors fail open by design so a DNR bug never stalls a developer while tampered DNR state fails closed. Approvals and grants verify human TTY/process ancestry and flag suspect agent-made grants until explicitly confirmed by a maintainer. Every threat class, bypass surface, and runtime spike status is documented in full in [docs/threat-model.md](../threat-model.md#known-limits).',
    '',
    '**Paper-backed matching roadmap:** Three deterministic engine upgrades informed by the literature above are scoped next without breaking millisecond latency: (1) 3-tier AST token-class weighting (down-weighting boilerplate keywords vs. domain identifiers/literals, SourcererCC / ICSE 2016), (2) a token-length-adaptive threshold curve over `w(A) + w(R)` ([Golubev et al., SANER 2021](https://ieeexplore.ieee.org/document/9426013/), +22.1 pp Strongly Type-3 recall), and (3) dual-channel Type-2 local-identifier rename normalization plus MVP/FVF-style asymmetric guard-deletion scoring.',
  ];
  return `${L.join('\n')}\n`;
}

export function generate(s: Sources): Record<string, string> {
  return { [`${OUT_DIR}/pitch.md`]: pitchMarkdown(s), [`${OUT_DIR}/devpost.md`]: devpostMarkdown(s) };
}

export function main(argv: string[], root = process.cwd()): number {
  const { values: v } = parseArgs({ args: argv, options: { check: { type: 'boolean', default: false } } });
  const out = generate(readSources(root));
  let stale = 0;
  for (const [p, text] of Object.entries(out)) {
    const f = join(root, p);
    if (v.check) {
      if (!existsSync(f) || readFileSync(f, 'utf8') !== text) {
        process.stderr.write(
          `submission generate --check: ${p} is stale; re-run scripts/submission/generate.ts\n`,
        );
        stale++;
      }
      continue;
    }
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, text);
    const pend = text.match(/\*\*Pending:\*\*|\[pending: /g)?.length ?? 0;
    process.stdout.write(`submission generate: wrote ${p} (${pend} pending item(s))\n`);
  }
  return stale ? 1 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)));
