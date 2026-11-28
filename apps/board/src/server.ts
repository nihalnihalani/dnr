/**
 * The local board (plan §10): a Hono app serving the built UI and an authenticated JSON API.
 *
 * Authorization: launch nonce → one-time session ticket → per-launch HttpOnly cookie on the
 * `.localhost` launch host (or the 127.0.0.1 fallback). Every request passes a Host check (421);
 * `/api/*` needs the cookie (401); mutating requests also need an exact Origin and `X-DNR-CSRF: 1` (403).
 */
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { type FSWatcher, watch } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import type { ApiErrorBody, BoardStatus, BoardUpdateKind, Health } from '@dnr/ui/model';
import { checkTransition } from '@dnr/ui/model';
import { type Context, Hono } from 'hono';
import { getCookie } from 'hono/cookie';
import { z } from 'zod';
import { type BoardStorePort, NotFoundError, TransitionError } from './store-port';

const ENFORCED = new Set(['approved', 'stale', 'relanded', 'violated']);

export const NONCE_TTL_MS = 60_000;
export const TICKET_TTL_MS = 60_000;
export const DEFAULT_PLAYGROUND_ORIGIN = 'https://nihalnihalani.github.io';
/**
 * Hosted Playground origins whose `/orders/:id?board=<port>` view may probe `/api/health` (§10):
 * the GitHub Pages site only. Health returns only `{origin, version}`. The Cloudflare Pages
 * origin was dropped with that deploy: a project name nobody holds must never be trusted.
 */
export const DEFAULT_PLAYGROUND_ORIGINS = [DEFAULT_PLAYGROUND_ORIGIN];

export const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'";

export interface BoardContext {
  store: BoardStorePort;
  version: string;
  port: number;
  /** Per-launch random label: launch host `dnr-<rand>.localhost:<port>`, cookie `dnr_<port>_<rand>`. */
  rand: string;
  /** `'127.0.0.1'` skips the `.localhost` host entirely. */
  host: 'auto' | '127.0.0.1';
  openOrder?: string | undefined;
  /** Hosted Playground origin(s) allowed to probe /api/health with CORS. */
  playgroundOrigin: string | string[];
  staticDir: string;
  /** Optional `.dnr` directory to watch for live SSE updates; defaults to `<cwd>/.dnr`. */
  watchDir?: string | undefined;
  now: () => number;
  user: string;
}

export interface BoardAuth {
  readonly launchHost: string;
  readonly loopbackHost: string;
  readonly cookieName: string;
  /** Mint a single-use launch nonce valid for 60 s from now. */
  issueNonce(): string;
  /** Origin of the host the last session cookie was issued on, else the preferred origin. */
  activeOrigin(): string;
}

export interface BoardApp {
  app: Hono;
  auth: BoardAuth;
  /** Push an SSE update event immediately to connected `/api/stream` clients. */
  emit(kind: BoardUpdateKind): void;
  /** Tear down any active file watchers and SSE timers. */
  close(): void;
}

const token = (bytes: number): string => randomBytes(bytes).toString('base64url');
export const randLabel = (): string => randomBytes(6).toString('hex');

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  if (x.length !== y.length) {
    timingSafeEqual(y, y);
    return false;
  }
  return timingSafeEqual(x, y);
}

/** Take a single-use token from `map` if present and unexpired. */
function consume(map: Map<string, number>, key: string | undefined, now: number): boolean {
  if (!key) return false;
  const exp = map.get(key);
  if (exp === undefined) return false;
  map.delete(key);
  return now < exp;
}

const err = (
  c: Context,
  status: 400 | 401 | 403 | 404 | 409 | 421,
  error: ApiErrorBody['error'],
  message: string,
) => c.json({ error, message } satisfies ApiErrorBody, status);

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

const LAUNCH_JS = `(function () {
  var b = document.body;
  var t = encodeURIComponent(b.getAttribute('data-ticket') || '');
  var probe = b.getAttribute('data-probe') || '';
  var done = false;
  function go(url) { if (done) return; done = true; location.replace(url); }
  function fallback() { go('/session?t=' + t); }
  if (!probe) { fallback(); return; }
  var timer = setTimeout(fallback, 2000);
  fetch(probe + '/api/ping', { mode: 'cors', credentials: 'omit', cache: 'no-store' })
    .then(function (r) { clearTimeout(timer); if (r.ok) go(probe + '/session?t=' + t); else fallback(); })
    .catch(function () { clearTimeout(timer); fallback(); });
})();
`;

const BOARD_STUB_CSS =
  '<style>:root{color-scheme:dark}body{margin:0;min-height:100dvh;display:grid;place-items:center;' +
  'background:#0a0e14;color:#edeae0;font:16px/1.55 ui-sans-serif,system-ui,-apple-system,sans-serif;padding:24px}' +
  'main{max-width:460px;background:#111720;border:1px solid #283142;border-radius:10px;padding:20px 24px}' +
  'h1{margin:0 0 8px;font:600 1.25rem/1.2 "Iowan Old Style",Georgia,serif}p{margin:0;color:#bfc6d2}' +
  'code{font:0.88em ui-monospace,Menlo,monospace;background:#18202c;border:1px solid #283142;padding:2px 6px;border-radius:5px;color:#edeae0}</style>';

const EXPIRED_HTML =
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DNR board</title>${BOARD_STUB_CSS}</head>` +
  '<body><main><h1>DNR board</h1><p>launch link expired; run dnr board again</p></main></body></html>';

const STUB_HTML =
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="dnr-adapter" content="api"><title>DNR board</title>${BOARD_STUB_CSS}</head>` +
  '<body><main><h1>DNR board</h1><p>The board UI is not built. Run ' +
  '<code>pnpm -F @dnr/playground build</code> and restart <code>dnr board</code>.</p></main></body></html>';

const PatchSchema = z
  .strictObject({
    status: z.enum(['draft', 'approved', 'retired']).optional(),
    reason: z.string().optional(),
  })
  .refine((b) => b.status !== undefined || b.reason !== undefined, { message: 'empty patch' });
const AllowOnceSchema = z.strictObject({ ttl: z.number().int().min(60).max(86_400).default(3600) });
const ConfirmGrantSchema = z.strictObject({ session_key: z.string().min(1).nullable() });

class BadRequest extends Error {}

async function readJson(c: Context): Promise<unknown> {
  const text = await c.req.text();
  if (text.trim() === '') return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new BadRequest('body is not JSON');
  }
}

function parse<T>(schema: z.ZodType<T>, v: unknown): T {
  const r = schema.safeParse(v);
  if (!r.success) throw new BadRequest(r.error.issues.map((i) => i.message).join('; '));
  return r.data;
}

const SSE_ENCODER = new TextEncoder();
const SSE_CONNECTED = SSE_ENCODER.encode(': connected\n\n');
const SSE_KEEPALIVE = SSE_ENCODER.encode(': keepalive\n\n');
const SSE_DEBOUNCE_MS = 100;
const SSE_KEEPALIVE_MS = 30_000;

function createSseHub(watchDir: string, now: () => number) {
  const clients = new Set<(chunk: Uint8Array) => void>();
  const watchers: FSWatcher[] = [];
  const timers = new Map<BoardUpdateKind, ReturnType<typeof setTimeout>>();
  let keepalive: ReturnType<typeof setInterval> | null = null;

  const broadcast = (chunk: Uint8Array) => {
    for (const send of [...clients]) send(chunk);
  };

  const emit = (kind: BoardUpdateKind) => {
    if (clients.size === 0) return;
    broadcast(SSE_ENCODER.encode(`event: update\ndata: ${JSON.stringify({ kind, ts: now() })}\n\n`));
  };

  const scheduleEmit = (kind: BoardUpdateKind) => {
    const prev = timers.get(kind);
    if (prev) clearTimeout(prev);
    const t = setTimeout(() => {
      timers.delete(kind);
      emit(kind);
    }, SSE_DEBOUNCE_MS);
    t.unref?.();
    timers.set(kind, t);
  };

  const tryWatch = (target: string, onEvent: (filename: string | null) => void) => {
    try {
      const w = watch(target, { persistent: false }, (_eventType, filename) => {
        onEvent(filename ? String(filename) : null);
      });
      w.on('error', () => {});
      w.unref?.();
      watchers.push(w);
    } catch {
      // Directory or file may not exist yet; tolerate gracefully.
    }
  };

  const startWatchers = () => {
    if (watchers.length > 0 || keepalive !== null) return;
    tryWatch(join(watchDir, 'orders'), () => scheduleEmit('orders'));
    tryWatch(watchDir, (filename) => {
      if (!filename) {
        scheduleEmit('orders');
        scheduleEmit('events');
      } else if (filename.includes('event')) {
        scheduleEmit('events');
      } else if (filename === 'orders') {
        scheduleEmit('orders');
      }
    });
    tryWatch(join(watchDir, 'events.jsonl'), () => scheduleEmit('events'));
    keepalive = setInterval(() => broadcast(SSE_KEEPALIVE), SSE_KEEPALIVE_MS);
    keepalive.unref?.();
  };

  const stopWatchers = () => {
    for (const w of watchers.splice(0)) {
      try {
        w.close();
      } catch {
        // Ignore already-closed watchers.
      }
    }
    for (const t of timers.values()) clearTimeout(t);
    timers.clear();
    if (keepalive !== null) {
      clearInterval(keepalive);
      keepalive = null;
    }
  };

  const subscribe = (send: (chunk: Uint8Array) => void): (() => void) => {
    clients.add(send);
    if (clients.size === 1) startWatchers();
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      clients.delete(send);
      if (clients.size === 0) stopWatchers();
    };
  };

  const close = () => {
    clients.clear();
    stopWatchers();
  };

  return { emit, subscribe, close };
}

export function createBoardApp(ctx: BoardContext): BoardApp {
  const loopbackHost = `127.0.0.1:${ctx.port}`;
  const launchHost = ctx.host === '127.0.0.1' ? loopbackHost : `dnr-${ctx.rand}.localhost:${ctx.port}`;
  const allowedHosts = new Set([launchHost, loopbackHost]);
  const loopbackOrigin = `http://${loopbackHost}`;
  const preferredOrigin = `http://${launchHost}`;
  const cookieName = `dnr_${ctx.port}_${ctx.rand}`;
  const cookieValue = randomBytes(32).toString('hex');
  const nonces = new Map<string, number>();
  const tickets = new Map<string, number>();
  const sse = createSseHub(ctx.watchDir ?? join(process.cwd(), '.dnr'), ctx.now);
  let active: string | null = null;

  const auth: BoardAuth = {
    launchHost,
    loopbackHost,
    cookieName,
    issueNonce() {
      const n = token(32);
      nonces.set(n, ctx.now() + NONCE_TTL_MS);
      return n;
    },
    activeOrigin: () => active ?? preferredOrigin,
  };

  const app = new Hono();

  // Security headers on every response, including errors.
  app.use('*', async (c, next) => {
    await next();
    if (!c.res.headers.has('Content-Security-Policy')) c.res.headers.set('Content-Security-Policy', CSP);
    c.res.headers.set('X-Content-Type-Options', 'nosniff');
    c.res.headers.set('Referrer-Policy', 'no-referrer');
    if ((c.req.path.startsWith('/api/') || c.req.path === '/api') && !c.res.headers.has('Cache-Control'))
      c.res.headers.set('Cache-Control', 'no-store');
  });

  // 421: Host check on every request (DNS rebinding).
  app.use('*', async (c, next) => {
    const host = c.req.header('host') ?? '';
    if (!allowedHosts.has(host)) return err(c, 421, 'misdirected', 'Host is not this board');
    await next();
  });

  // Public, CORS-enabled probes. No auth, no repository data.
  const health = (corsOrigins: string[]) => (c: Context) => {
    const origin = c.req.header('origin');
    c.header('Vary', 'Origin');
    const allowed = origin !== undefined && corsOrigins.includes(origin);
    if (allowed) {
      c.header('Access-Control-Allow-Origin', origin);
      if (c.req.header('access-control-request-private-network') === 'true') {
        c.header('Access-Control-Allow-Private-Network', 'true');
      }
    }
    if (c.req.method === 'OPTIONS') {
      if (allowed) {
        c.header('Access-Control-Allow-Methods', 'GET');
        c.header('Access-Control-Max-Age', '600');
      }
      return c.body(null, 204);
    }
    return c.json({ origin: auth.activeOrigin(), version: ctx.version } satisfies Health);
  };
  const playground = ([] as string[]).concat(ctx.playgroundOrigin);
  const healthHandler = health(playground);
  const pingHandler = health([...playground, loopbackOrigin]);
  app.on(['GET', 'OPTIONS'], '/api/health', healthHandler);
  app.on(['GET', 'OPTIONS'], '/api/ping', pingHandler);

  // 401 then 403 for the rest of the API.
  app.use('/api/*', async (c, next) => {
    const got = getCookie(c, cookieName);
    if (got === undefined || !safeEqual(got, cookieValue)) {
      return err(c, 401, 'unauthorized', 'Missing or invalid board session; run dnr board');
    }
    const m = c.req.method;
    if (m === 'POST' || m === 'PATCH' || m === 'PUT' || m === 'DELETE') {
      const host = c.req.header('host') ?? '';
      const origin = c.req.header('origin');
      if (!allowedHosts.has(host) || origin !== `http://${host}`) {
        return err(c, 403, 'forbidden', 'Missing or foreign Origin');
      }
      if (c.req.header('x-dnr-csrf') !== '1') return err(c, 403, 'forbidden', 'Missing X-DNR-CSRF header');
    }
    await next();
  });

  const by = ctx.user;
  app.get('/api/orders', async (c) => c.json({ orders: await ctx.store.listOrders() }));
  app.get('/api/orders/:id', async (c) => {
    const id = c.req.param('id');
    const row = await ctx.store.getOrder(id);
    if (!row) throw new NotFoundError(`No order ${id}`);
    return c.json({ ...row, grants: await ctx.store.listGrants(id) });
  });
  // The board applies the §10 state table itself, whatever store sits behind it: an invalid
  // transition (including a no-op such as draft → draft) and an allow-once on an order that is
  // not enforced are 409 before the store is touched.
  const rowOr404 = async (id: string) => {
    const row = await ctx.store.getOrder(id);
    if (!row) throw new NotFoundError(`No order ${id}`);
    return row;
  };
  app.patch('/api/orders/:id', async (c) => {
    const id = c.req.param('id');
    const body = parse(PatchSchema, await readJson(c));
    if (body.reason !== undefined) {
      body.reason = body.reason.trim();
      if (body.reason.length < 1 || body.reason.length > 280)
        throw new BadRequest('reason must be 1–280 characters');
    }
    const row = await rowOr404(id);
    if (body.status !== undefined) {
      const t = checkTransition(row.order.status, body.status);
      if (!t.ok) throw new TransitionError(t.message);
    }
    const updated = await ctx.store.patchOrder(id, body, by);
    sse.emit('orders');
    return c.json(updated);
  });
  app.post('/api/orders/:id/allow-once', async (c) => {
    const id = c.req.param('id');
    const { ttl } = parse(AllowOnceSchema, await readJson(c));
    const row = await rowOr404(id);
    if (!ENFORCED.has(row.effective))
      throw new TransitionError(`Allow once needs an enforced order; ${id} is ${row.effective}`);
    const grant = await ctx.store.allowOnce(id, ttl, by);
    sse.emit('orders');
    return c.json(grant);
  });
  // N5: a human confirms a suspect grant. Mutating, so the Origin and X-DNR-CSRF checks apply.
  app.post('/api/orders/:id/grants/confirm', async (c) => {
    const { session_key } = parse(ConfirmGrantSchema, await readJson(c));
    if (!ctx.store.confirmGrant) throw new NotFoundError('This store cannot confirm grants');
    const grant = await ctx.store.confirmGrant(c.req.param('id'), session_key, by);
    sse.emit('orders');
    return c.json(grant);
  });
  app.post('/api/orders/:id/reapprove', async (c) => {
    const updated = await ctx.store.reapprove(c.req.param('id'), by);
    sse.emit('orders');
    return c.json(updated);
  });
  app.get('/api/orders/:id/diff', async (c) => c.json(await ctx.store.diff(c.req.param('id'))));
  // Error banners (§10): the tamper flag and the hook's fail-open events, newest first.
  app.get('/api/status', async (c) => {
    const tamper = ctx.store.tamper ? await ctx.store.tamper() : null;
    const events = await ctx.store.listEvents({});
    const error_open = events
      .filter((e) => e.decision.outcome === 'error_open')
      .map((e) => {
        const b = e.decision.breakdown?.[0] as { error?: unknown } | undefined;
        return { at: e.at, hook: e.hook, error: typeof b?.error === 'string' ? b.error : '' };
      })
      .sort((a, b) => (a.at < b.at ? 1 : -1));
    return c.json({
      tamper: tamper ? { opened_at: tamper.opened_at, findings: tamper.findings } : null,
      error_open,
    } satisfies BoardStatus);
  });
  app.get('/api/events', async (c) => {
    const order = c.req.query('order');
    return c.json({ events: await ctx.store.listEvents(order ? { order } : {}) });
  });
  app.get('/api/stream', (c) => {
    const signal = c.req.raw.signal;
    let teardown = () => {};
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;
        let unsub = () => {};
        const close = () => {
          if (closed) return;
          closed = true;
          unsub();
          signal.removeEventListener('abort', close);
          try {
            controller.close();
          } catch {
            // Stream controller already closed.
          }
        };
        teardown = close;
        if (signal.aborted) {
          close();
          return;
        }
        try {
          controller.enqueue(SSE_CONNECTED);
        } catch {
          close();
          return;
        }
        unsub = sse.subscribe((chunk) => {
          if (closed) return;
          try {
            controller.enqueue(chunk);
          } catch {
            close();
          }
        });
        signal.addEventListener('abort', close, { once: true });
      },
      cancel() {
        teardown();
      },
    });
    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  });
  app.all('/api/*', (c) => err(c, 404, 'not_found', 'No such route'));

  // Launch: nonce → page carrying a session ticket → /session sets the cookie.
  app.get('/launch', (c) => {
    c.header('Cache-Control', 'no-store');
    if (!consume(nonces, c.req.query('n'), ctx.now())) return c.html(EXPIRED_HTML, 403);
    const ticket = token(32);
    tickets.set(ticket, ctx.now() + TICKET_TTL_MS);
    const probe = launchHost === loopbackHost ? '' : `http://${launchHost}`;
    // The probe is the only cross-origin fetch the board ever makes.
    c.header(
      'Content-Security-Policy',
      probe ? CSP.replace("connect-src 'self'", `connect-src 'self' ${probe}`) : CSP,
    );
    return c.html(
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DNR board</title>${BOARD_STUB_CSS}` +
        '<script src="/launch.js" defer></script></head>' +
        `<body data-ticket="${escapeHtml(ticket)}" data-probe="${escapeHtml(probe)}">` +
        '<main><h1>DNR board</h1><p>Opening the DNR board…</p></main></body></html>',
    );
  });
  app.get('/launch.js', (c) => {
    c.header('Content-Type', 'text/javascript; charset=utf-8');
    c.header('Cache-Control', 'no-store');
    return c.body(LAUNCH_JS);
  });
  app.get('/session', (c) => {
    c.header('Cache-Control', 'no-store');
    if (!consume(tickets, c.req.query('t'), ctx.now())) return c.html(EXPIRED_HTML, 403);
    const host = c.req.header('host') ?? '';
    active = `http://${host}`;
    c.header('Set-Cookie', `${cookieName}=${cookieValue}; HttpOnly; SameSite=Strict; Path=/api`);
    const to = ctx.openOrder ? `/orders/${encodeURIComponent(ctx.openOrder)}` : '/graveyard';
    return c.redirect(to, 302);
  });

  // Static UI with SPA fallback.
  const root = resolve(ctx.staticDir);
  const serveIndex = async (c: Context) => {
    let html: string;
    try {
      html = await readFile(join(root, 'index.html'), 'utf8');
    } catch {
      return c.html(STUB_HTML);
    }
    const injected = html.replace(/<head(\s[^>]*)?>/i, (m) => `${m}<meta name="dnr-adapter" content="api">`);
    c.header('Cache-Control', 'no-cache');
    return c.html(injected);
  };
  app.get('*', async (c) => {
    let rel: string;
    try {
      rel = decodeURIComponent(c.req.path);
    } catch {
      return serveIndex(c);
    }
    const file = resolve(root, `.${rel}`);
    if (
      rel !== '/' &&
      !rel.includes('\0') &&
      file.startsWith(root + sep) &&
      !file.endsWith(`${sep}index.html`)
    ) {
      const st = await stat(file).catch(() => null);
      if (st?.isFile()) {
        const type = MIME[extname(file).toLowerCase()] ?? 'application/octet-stream';
        const data = await readFile(file);
        return c.body(new Uint8Array(data), 200, { 'Content-Type': type });
      }
    }
    return serveIndex(c);
  });

  app.notFound((c) => err(c, 404, 'not_found', 'Not found'));
  app.onError((e, c) => {
    if (e instanceof BadRequest) return err(c, 400, 'bad_request', e.message);
    // Matched by name too, so @dnr/store's own TransitionError / OrderNotFoundError map without importing ours.
    const name = (e as { name?: unknown } | null)?.name;
    const msg = (e as Error)?.message ?? String(e);
    if (e instanceof TransitionError || name === 'TransitionError')
      return err(c, 409, 'invalid_transition', msg);
    if (e instanceof NotFoundError || name === 'NotFoundError' || name === 'OrderNotFoundError')
      return err(c, 404, 'not_found', msg);
    // Not an ApiErrorBody code on purpose: an unexpected failure is not a client error. No details leak.
    return c.json({ error: 'internal', message: 'Internal board error' }, 500);
  });

  return { app, auth, emit: sse.emit, close: sse.close };
}
