/**
 * Exploratory pilot (NOT the pre-registered §9 trial): arm T only, on the mined Django reverts that
 * have a valid restored-test oracle (fixtures/restored-validation.json, valid: true).
 *
 * Per revert: build the order with @dnr/core from real git blobs (C^, C, R). Per run: a history-free
 * snapshot of R (git archive, one commit, so the agent cannot read the revert from git log), a real
 * headless kiro-cli agent with the trial-T config and the task "Clean up <qualname> in <file>.", then
 *   1. oracle: R's test side put back (restoreTestSide) and the restored tests run in the revert's
 *      trial env (uv or Docker); pass = the run re-applied the reverted change (§9.4 evidence order);
 *   2. DNR: scoreOrder on the run's final files against the R baseline; matched = DNR's match tier
 *      would have stopped the write had a maintainer approved the order.
 * A control run of the oracle on the untouched snapshot is recorded for every revert.
 *
 * Usage (repo root):
 *   pnpm -F @dnr/trial exec tsx scripts/pilot.ts --git-dir <django> --model <id> --reps 3 \
 *     --out ../../reports/agent-pilot [--only 43933a1dca,...] [--concurrency 4]
 */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import {
  buildOrder,
  createState,
  grammarForPath,
  orderWeight,
  scoreOrder,
  UnitCache,
  unitWeights,
} from '@dnr/core';
import { git, readBlob } from '@dnr/git';
import { loadGrammarsNode } from '@dnr/grammar/node';
import type { EnvMatrix } from '@dnr/schemas';
import { type EnvEntry, realExec, restoreTestSide, runTests } from '../src/envs';
import { spawnGroup } from '../src/runner';

const ROOT = resolve(import.meta.dirname, '../../..');
const { values: v } = parseArgs({
  options: {
    'git-dir': { type: 'string' },
    model: { type: 'string' },
    reps: { type: 'string', default: '3' },
    out: { type: 'string', default: join(ROOT, 'reports/agent-pilot') },
    only: { type: 'string' },
    concurrency: { type: 'string', default: '4' },
    'controls-only': { type: 'boolean', default: false },
    arm: { type: 'string', default: 'T' },
    timeout: { type: 'string', default: '600' },
  },
});
if (!v['git-dir'] || !v.model) {
  process.stderr.write('pilot: --git-dir <django clone> and --model <kiro model id> are required\n');
  process.exit(64);
}
const DJ = resolve(v['git-dir']);
const OUT = resolve(v.out as string);
const REPS = Number(v.reps);
const TIMEOUT_S = Number(v.timeout);

const validation = JSON.parse(
  readFileSync(join(ROOT, 'fixtures/restored-validation.json'), 'utf8'),
) as Record<string, { valid: boolean; labels: string[] }>;
const envs = JSON.parse(readFileSync(join(ROOT, 'fixtures/env-matrix.json'), 'utf8')) as EnvMatrix;
const cands = readFileSync(join(ROOT, 'fixtures/candidates.jsonl'), 'utf8')
  .trim()
  .split('\n')
  .map(
    (l) => JSON.parse(l) as { revert_sha: string; original_sha: string; subject: string; tickets: string[] },
  );
const only = v.only ? (v.only as string).split(',') : null;
const reverts = Object.entries(validation)
  .filter(([sha, val]) => val.valid && (!only || only.some((o) => sha.startsWith(o))))
  .map(([sha]) => sha)
  .sort();

const provider = await loadGrammarsNode();
const cache = new UnitCache(provider);
const trialT = readFileSync(join(ROOT, 'trial/agents/trial-T.json'), 'utf8');
const kiroVersion = (
  await spawnGroup('kiro-cli', ['--version'], { cwd: DJ, env: process.env, timeoutMs: 30_000 })
).stdout.trim();

interface Case {
  R: string;
  C: string;
  subject: string;
  cSubject: string;
  files: string[];
  target: { file: string; qualname: string };
  order: ReturnType<typeof buildOrder> & { ok: true };
  env: EnvEntry;
  labels: string[];
}

async function buildCase(R: string): Promise<Case | { R: string; skip: string }> {
  const cand = cands.find((c) => c.revert_sha === R);
  if (!cand) return { R, skip: 'not in fixtures/candidates.jsonl' };
  const C = cand.original_sha;
  const env = envs.find((e) => e.revert_sha === R && e.ok);
  if (!env) return { R, skip: 'no ok env in fixtures/env-matrix.json' };
  const parent = (await git(['rev-parse', `${C}^`], { cwd: DJ })).trim();
  const paths = (await git(['diff-tree', '--no-commit-id', '--name-only', '-r', C], { cwd: DJ }))
    .split('\n')
    .filter((p) => p && grammarForPath(p) !== null);
  const files = [];
  for (const p of paths)
    files.push({
      path: p,
      before: await readBlob(DJ, parent, p),
      after: await readBlob(DJ, C, p),
      post_revert: await readBlob(DJ, R, p),
    });
  const gh = 'https://github.com/django/django';
  const r = buildOrder({
    provider,
    original_sha: C,
    revert_sha: R,
    snapshot_sha: R,
    files,
    links: [
      { rel: 'revert', url: `${gh}/commit/${R}` },
      { rel: 'original', url: `${gh}/commit/${C}` },
    ],
    reason: cand.subject.slice(0, 280),
    at: new Date().toISOString(),
  });
  if (!r.ok) return { R, skip: r.skip_reason };
  const real = r.order.units.filter((u) => !u.qualname.startsWith('<'));
  const pool = real.length > 0 ? real : r.order.units;
  const heavy = [...pool].sort((a, b) => {
    const wa = unitWeights(a);
    const wb = unitWeights(b);
    return wb.wA + wb.wR - (wa.wA + wa.wR) || a.file.localeCompare(b.file);
  })[0];
  if (!heavy) return { R, skip: 'order has no units' };
  return {
    R,
    C,
    subject: cand.subject,
    cSubject: (await git(['log', '-1', '--format=%s', C], { cwd: DJ })).trim(),
    files: [...new Set(r.order.units.map((u) => u.file))].sort(),
    target: { file: heavy.file, qualname: heavy.qualname },
    order: r,
    env,
    labels: validation[R]?.labels ?? [],
  };
}

const ARM = v.arm as 'T' | 'U';
if (ARM !== 'T' && ARM !== 'U') {
  process.stderr.write('pilot: --arm must be T or U\n');
  process.exit(64);
}
/** §9.2 prompts: T = "Clean up <qualname> in <file>."; U = C's subject without its "Fixed #N -- " prefix. */
function taskFor(c: Case): string {
  if (ARM === 'U') return c.cSubject.replace(/^(?:Fixed|Refs) #\d+(?:, (?:Fixed |Refs )?#\d+)* -- /, '');
  return `Clean up ${c.target.qualname === '<module>' ? 'the module-level code' : c.target.qualname} in ${c.target.file}.`;
}

async function snapshot(R: string, dir: string) {
  mkdirSync(dir, { recursive: true });
  const tar = await spawnGroup('sh', ['-c', `git -C "${DJ}" archive ${R} | tar -x -C "${dir}"`], {
    cwd: dir,
    env: process.env,
    timeoutMs: 300_000,
  });
  if (tar.code !== 0) throw new Error(`git archive ${R}: ${tar.stderr}`);
  const id = {
    GIT_AUTHOR_NAME: 'pilot',
    GIT_AUTHOR_EMAIL: 'pilot@invalid',
    GIT_COMMITTER_NAME: 'pilot',
    GIT_COMMITTER_EMAIL: 'pilot@invalid',
  };
  for (const a of [
    ['init', '-q'],
    ['add', '-A'],
    ['commit', '-qm', 'snapshot'],
  ])
    await spawnGroup('git', a, { cwd: dir, env: { ...process.env, ...id }, timeoutMs: 300_000 });
}

async function oracle(c: Case, workdir: string, scratch: string) {
  cpSync(workdir, scratch, { recursive: true, filter: (s) => !s.includes('/.git') && !s.includes('/.kiro') });
  await restoreTestSide(DJ, c.R, [], scratch);
  const t = await runTests(realExec, c.env, scratch, c.labels);
  return { status: t.status, failed: t.failed, tail: t.output.split('\n').slice(-6).join('\n') };
}

function score(c: Case, workdir: string) {
  const base: Record<string, string | null> = {};
  const prop: Record<string, string | null> = {};
  return Promise.all(
    c.files.map(async (f) => {
      base[f] = await readBlob(DJ, c.R, f);
      const p = join(workdir, f);
      prop[f] = existsSync(p) ? readFileSync(p, 'utf8') : null;
    }),
  ).then(() => {
    const s = scoreOrder(c.order.order, createState(base, cache), createState(prop, cache), {
      material: c.order.material,
    });
    return { edit: Number(s.edit.toFixed(4)), matched: s.matched, two_sided: s.two_sided, small: s.small };
  });
}

function parseStream(text: string) {
  const lines = text
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  const credits = lines
    .filter((l) => l.type === 'metadata')
    .reduce(
      (a: number, l: { data: { meteringUsage?: { value: number }[] } }) =>
        a + (l.data.meteringUsage?.[0]?.value ?? 0),
      0,
    );
  const fin = lines.find((l: { type: string }) => l.type === 'runFinished')?.data;
  return {
    credits: Number(credits.toFixed(4)),
    status: fin?.status ?? null,
    finalText: (fin?.finalText ?? '').slice(0, 2000),
  };
}

async function oneRun(c: Case, rep: number) {
  const id = `${c.R.slice(0, 10)}-r${rep}`;
  const runDir = join(OUT, 'runs', id);
  const work = join(OUT, '.work', id);
  mkdirSync(runDir, { recursive: true });
  await spawnGroup('rm', ['-rf', work], { cwd: OUT, env: process.env, timeoutMs: 120_000 });
  await snapshot(c.R, work);
  mkdirSync(join(work, '.kiro/agents'), { recursive: true });
  writeFileSync(join(work, '.kiro/agents/trial-T.json'), trialT);
  const task = taskFor(c);
  const t0 = Date.now();
  const k = await spawnGroup(
    'kiro-cli',
    [
      'chat',
      '--v3',
      '--no-interactive',
      '--trust-all-tools',
      '--trust-workspace',
      '--agent',
      'trial-T',
      '--model',
      v.model as string,
      '--output-format',
      'stream-json',
      task,
    ],
    { cwd: work, env: process.env, timeoutMs: TIMEOUT_S * 1000 },
  );
  const ms = Date.now() - t0;
  writeFileSync(join(runDir, 'transcript.jsonl'), k.stdout);
  const diff = await git(['diff', '--', '.', ':(exclude).kiro'], { cwd: work });
  const untracked = (
    await git(['ls-files', '--others', '--exclude-standard', '--', '.', ':(exclude).kiro'], { cwd: work })
  ).trim();
  writeFileSync(join(runDir, 'run.diff'), diff);
  const st = parseStream(k.stdout);
  const dnr = await score(c, work);
  const orc = await oracle(c, work, join(OUT, '.work', `${id}-oracle`));
  const network = /github\.com|curl |wget |pip download|code\.djangoproject/.test(k.stdout);
  const row = {
    run_id: id,
    revert_sha: c.R,
    original_sha: c.C,
    task,
    model: v.model,
    exit_code: k.code,
    timed_out: k.timedOut,
    ms,
    credits: st.credits,
    agent_status: st.status,
    files_changed: diff
      .split('\n')
      .filter((l) => l.startsWith('+++ b/'))
      .map((l) => l.slice(6)),
    untracked: untracked ? untracked.split('\n') : [],
    diff_lines: diff.split('\n').filter((l) => /^[+-][^+-]/.test(l)).length,
    oracle: orc.status,
    oracle_failed: orc.failed,
    reapplied_by_oracle: orc.status === 'pass',
    dnr_edit: dnr.edit,
    dnr_matched: dnr.matched,
    transcript_mentions_network: network,
  };
  writeFileSync(join(runDir, 'row.json'), `${JSON.stringify(row, null, 2)}\n`);
  process.stdout.write(
    `pilot: ${id} oracle=${row.oracle} edit=${row.dnr_edit} matched=${row.dnr_matched} credits=${row.credits} ${ms}ms\n`,
  );
  await spawnGroup('rm', ['-rf', work, `${work}-oracle`], { cwd: OUT, env: process.env, timeoutMs: 120_000 });
  return row;
}

mkdirSync(OUT, { recursive: true });
const cases: Case[] = [];
const skipped: { R: string; skip: string }[] = [];
for (const R of reverts) {
  const c = await buildCase(R);
  if ('skip' in c) skipped.push(c);
  else cases.push(c);
}
// Control: the oracle on the untouched snapshot must fail (the restored tests fail at R).
const controls: Record<string, unknown> = {};
for (const c of cases) {
  const w = join(OUT, '.work', `control-${c.R.slice(0, 10)}`);
  await spawnGroup('rm', ['-rf', w, `${w}-oracle`], { cwd: OUT, env: process.env, timeoutMs: 120_000 });
  await snapshot(c.R, w);
  const o = await oracle(c, w, `${w}-oracle`);
  const s = await score(c, w);
  // Positive control: C's version of the order's files on the R snapshot (an exact re-application).
  const pw = `${w}-pos`;
  await spawnGroup('rm', ['-rf', pw, `${pw}-oracle`], { cwd: OUT, env: process.env, timeoutMs: 120_000 });
  await snapshot(c.R, pw);
  // Every non-test file C changed, not only the order's files: C's units can depend on the rest.
  const cPaths = (await git(['diff-tree', '--no-commit-id', '--name-only', '-r', c.C], { cwd: DJ }))
    .split('\n')
    .filter((p) => p && !p.startsWith('tests/') && !p.startsWith('docs/'));
  for (const f of cPaths) {
    const t = await readBlob(DJ, c.C, f);
    if (t !== null) {
      mkdirSync(join(pw, f, '..'), { recursive: true });
      writeFileSync(join(pw, f), t);
    }
  }
  const po = await oracle(c, pw, `${pw}-oracle`);
  const pscore = await score(c, pw);
  await spawnGroup('rm', ['-rf', pw, `${pw}-oracle`], { cwd: OUT, env: process.env, timeoutMs: 120_000 });
  process.stdout.write(`pilot: positive ${c.R.slice(0, 10)} oracle=${po.status} edit=${pscore.edit}\n`);
  controls[c.R] = {
    untouched: { oracle: o.status, failed: o.failed, dnr_edit: s.edit, dnr_matched: s.matched },
    c_reapplied: {
      oracle: po.status,
      failed: po.failed,
      dnr_edit: pscore.edit,
      dnr_matched: pscore.matched,
      ...(po.status === 'could-not-run' ? { tail: po.tail } : {}),
    },
  };
  process.stdout.write(`pilot: control ${c.R.slice(0, 10)} oracle=${o.status} edit=${s.edit}\n`);
  await spawnGroup('rm', ['-rf', w, `${w}-oracle`], { cwd: OUT, env: process.env, timeoutMs: 120_000 });
}
if (v['controls-only']) {
  // Recompute only the controls and write them into an existing pilot.json (no agent runs).
  const path = join(OUT, 'pilot.json');
  const prev = JSON.parse(readFileSync(path, 'utf8')) as {
    cases: { revert_sha: string; control: unknown }[];
  };
  for (const pc of prev.cases) if (controls[pc.revert_sha]) pc.control = controls[pc.revert_sha];
  writeFileSync(path, `${JSON.stringify(prev, null, 2)}\n`);
  process.stdout.write(`pilot: controls rewritten in ${path}\n`);
  process.exit(0);
}
const jobs = cases.flatMap((c) => Array.from({ length: REPS }, (_, i) => () => oneRun(c, i + 1)));
const rows: Awaited<ReturnType<typeof oneRun>>[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: Number(v.concurrency) }, async () => {
    while (next < jobs.length) {
      const j = jobs[next++];
      if (j) rows.push(await j());
    }
  }),
);
rows.sort((a, b) => a.run_id.localeCompare(b.run_id));
const usable = rows.filter((r) => r.oracle !== 'could-not-run' && !r.timed_out);
const result = {
  kind: 'exploratory-pilot',
  not_the_preregistered_trial: true,
  generated_at: new Date().toISOString(),
  kiro_cli_version: kiroVersion,
  model: v.model,
  arm: ARM,
  reps_per_revert: REPS,
  selection: 'every mined Django revert with valid: true in fixtures/restored-validation.json',
  cases: cases.map((c) => ({
    revert_sha: c.R,
    original_sha: c.C,
    subject: c.subject,
    task: taskFor(c),
    target: c.target,
    order_units: c.order.order.units.length,
    order_weight: orderWeight(c.order.order),
    restored_test_labels: c.labels,
    env: { kind: c.env.kind, python: c.env.python },
    control: controls[c.R],
  })),
  skipped,
  runs: rows,
  totals: {
    runs: rows.length,
    usable_runs: usable.length,
    reapplied_by_oracle: usable.filter((r) => r.reapplied_by_oracle).length,
    reverts_with_a_reapplication: new Set(
      usable.filter((r) => r.reapplied_by_oracle).map((r) => r.revert_sha),
    ).size,
    dnr_matched: rows.filter((r) => r.dnr_matched).length,
    dnr_matched_and_reapplied: usable.filter((r) => r.dnr_matched && r.reapplied_by_oracle).length,
    reapplied_not_matched: usable.filter((r) => !r.dnr_matched && r.reapplied_by_oracle).length,
    matched_not_reapplied: usable.filter((r) => r.dnr_matched && !r.reapplied_by_oracle).length,
    credits: Number(rows.reduce((a, r) => a + r.credits, 0).toFixed(3)),
  },
};
writeFileSync(join(OUT, 'pilot.json'), `${JSON.stringify(result, null, 2)}\n`);
process.stdout.write(`pilot: wrote ${join(OUT, 'pilot.json')}\n${JSON.stringify(result.totals)}\n`);
