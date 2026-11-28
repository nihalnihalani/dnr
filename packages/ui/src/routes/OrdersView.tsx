import { Order } from '@dnr/schemas';
import { type FormEvent, useEffect, useState } from 'react';
import { Link, useRouter } from '../app/router';
import {
  Banner,
  CopyButton,
  EmptyState,
  FormattedDate,
  Icon,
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
import { TokenChips } from '../components/TokenChips';
import { STATE_INFO } from '../model/states';
import './data-views.css';

export type ViewResult =
  | { ok: true; order: Order }
  | { ok: false; kind: 'missing' | 'host' | 'fetch' | 'json' | 'invalid'; message: string };

/** Only https://raw.githubusercontent.com/... is accepted (Crew comments link there). */
export function checkSrc(src: string | null): URL | { error: ViewResult } {
  if (!src)
    return {
      error: {
        ok: false,
        kind: 'missing',
        message: 'Add ?src=<raw.githubusercontent.com URL of an order file>.',
      },
    };
  let u: URL;
  try {
    u = new URL(src);
  } catch {
    return { error: { ok: false, kind: 'host', message: 'src is not a URL.' } };
  }
  if (
    u.protocol !== 'https:' ||
    u.hostname !== 'raw.githubusercontent.com' ||
    u.username ||
    u.password ||
    u.port
  )
    return {
      error: { ok: false, kind: 'host', message: 'src must be an https://raw.githubusercontent.com/ URL.' },
    };
  return u;
}

export async function loadOrderFile(src: string | null): Promise<ViewResult> {
  const u = checkSrc(src);
  if (!(u instanceof URL)) return u.error;
  let text: string;
  try {
    const res = await fetch(u, { credentials: 'omit', redirect: 'error' });
    if (!res.ok) return { ok: false, kind: 'fetch', message: `GitHub answered ${res.status}.` };
    text = await res.text();
  } catch (e) {
    return { ok: false, kind: 'fetch', message: `Could not fetch the file (${(e as Error).message}).` };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, kind: 'json', message: 'The file is not JSON.' };
  }
  const p = Order.safeParse(json);
  if (!p.success) {
    const i = p.error.issues[0];
    return { ok: false, kind: 'invalid', message: `${i?.path.join('.') || '(root)'}: ${i?.message}` };
  }
  return { ok: true, order: p.data };
}

function storedTone(status: Order['status']): StatusTone {
  if (status === 'approved') return 'allow';
  return 'neutral';
}

function recoveryHint(kind: 'host' | 'fetch' | 'json' | 'invalid'): string {
  switch (kind) {
    case 'host':
      return 'Only public HTTPS links on raw.githubusercontent.com are fetched by this viewer.';
    case 'fetch':
      return 'Check that the repository is public and the branch or commit SHA path exists.';
    case 'json':
      return 'Point src to a raw .dnr/orders/dnr-<sha10>.json file, not an HTML blob page.';
    case 'invalid':
      return 'Validate the file against schema dnr.order/v1 with dnr orders list locally.';
  }
}

export function OrdersView() {
  useTitle('Order file');
  const r = useRouter();
  const src = r.search.get('src');
  const checkedSrc = checkSrc(src);
  const safeHref = checkedSrc instanceof URL ? checkedSrc.href : null;
  const [draftSrc, setDraftSrc] = useState(src ?? '');
  const q = useAsync(() => loadOrderFile(src), [src]);

  useEffect(() => {
    setDraftSrc(src ?? '');
  }, [src]);

  const onInspect = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draftSrc.trim();
    r.navigate(trimmed ? `/orders/view?src=${encodeURIComponent(trimmed)}` : '/orders/view');
  };

  return (
    <div className="stack-md">
      <PageHeader
        compact
        back={{ to: '/graveyard', label: 'Graveyard' }}
        title="Committed order file"
        lede="Read-only inspection of a committed .dnr/orders/*.json file fetched from raw.githubusercontent.com."
      />

      <form className="card url-inspect-form" onSubmit={onInspect}>
        <div className="field">
          <label htmlFor="order-src-url">Raw GitHub order URL</label>
          <div className="url-inspect-row">
            <input
              id="order-src-url"
              className="url-inspect-input"
              type="url"
              value={draftSrc}
              onChange={(e) => setDraftSrc(e.target.value)}
              placeholder="https://raw.githubusercontent.com/owner/repo/main/.dnr/orders/dnr-0123456789.json"
              spellCheck={false}
              autoComplete="off"
              aria-describedby="order-src-hint"
            />
            <button type="submit" className="btn primary">
              <Icon name="file" size={14} />
              <span>Inspect order</span>
            </button>
          </div>
          <p id="order-src-hint" className="muted-note url-inspect-hint">
            Paste any public <code>https://raw.githubusercontent.com/</code> link to a committed{' '}
            <code>dnr.order/v1</code> JSON file.
          </p>
        </div>
      </form>

      {src && (
        <div className="source-bar">
          <div className="source-bar-main">
            <span className="source-bar-label">
              <Icon name="file" size={14} />
              <span>Source</span>
            </span>
            {safeHref ? (
              <a href={safeHref} className="url-wrap">
                {safeHref}
              </a>
            ) : (
              <code className="url-wrap">{src}</code>
            )}
          </div>
          <CopyButton text={src} label="Copy URL" />
        </div>
      )}

      {q.loading && <Loading what="the order file" variant="page" />}

      {q.data && !q.data.ok && q.data.kind === 'missing' && (
        <EmptyState
          icon="file"
          title="No order file URL provided"
          testId="view-error-missing"
          description={
            <div className="stack-xs">
              <p>{q.data.message}</p>
              <p className="muted-note">
                Example:{' '}
                <code className="url-wrap">
                  ?src=https://raw.githubusercontent.com/&lt;owner&gt;/&lt;repo&gt;/main/.dnr/orders/dnr-&lt;sha10&gt;.json
                </code>
              </p>
            </div>
          }
          action={
            <Link to="/graveyard" className="btn">
              Browse demo graveyard
            </Link>
          }
        />
      )}

      {q.data && !q.data.ok && q.data.kind !== 'missing' && (
        <Banner
          kind="error"
          title={
            q.data.kind === 'invalid' ? 'Invalid order file (schema dnr.order/v1)' : 'Cannot show this order'
          }
          testId={`view-error-${q.data.kind}`}
        >
          <div className="stack-xs">
            <p>{q.data.message}</p>
            <p className="muted-note">{recoveryHint(q.data.kind)}</p>
          </div>
        </Banner>
      )}

      {q.data?.ok && <OrderFileBody order={q.data.order} />}
    </div>
  );
}

function OrderFileBody({ order }: { order: Order }) {
  const openCmd = `dnr board --open ${order.id}`;

  return (
    <div className="order-layout" data-testid="view-ok">
      <div className="order-sidebar">
        <Headstone row={{ order, effective: order.status, drift: false }} headingLevel={2} linkName={false} />
      </div>

      <div className="stack-md">
        <section className="card stack-sm" aria-labelledby="view-meta-h">
          <SectionHeader
            id="view-meta-h"
            level={2}
            title={
              <>
                Order <code>{order.id}</code>
              </>
            }
            actions={
              <>
                <StatusBadge tone={storedTone(order.status)}>{STATE_INFO[order.status].label}</StatusBadge>
                <StatusBadge tone="neutral">Read-only</StatusBadge>
              </>
            }
            className="section-head--flush"
          />
          <p className="order-reason">{order.reason}</p>
          <p className="muted-note">
            Stored status only; stale and re-landed states require a local repository checkout.
          </p>
          <dl className="kv kv--flat">
            <dt>Reason source</dt>
            <dd>{order.reason_source}</dd>
            <dt>Original commit</dt>
            <dd>
              <code className="url-wrap">{order.original_sha.slice(0, 12)}</code>
            </dd>
            <dt>Revert commit</dt>
            <dd>
              {order.revert_sha ? (
                <code className="url-wrap">{order.revert_sha.slice(0, 12)}</code>
              ) : (
                <span className="muted-note">Manual order</span>
              )}
            </dd>
            <dt>Updated</dt>
            <dd>
              <FormattedDate iso={order.updated_at} />
            </dd>
          </dl>
          <div className="cmd-well cmd-row">
            <span className="muted-note">
              To act on it: <code>{openCmd}</code>
            </span>
            <CopyButton text={openCmd} label="Copy command" />
          </div>
        </section>

        <section className="stack-sm" aria-labelledby="view-units-h">
          <SectionHeader
            id="view-units-h"
            level={2}
            title={`Units (${order.units.length})`}
            description={`AST token fingerprints recorded in this order (${pluralize(order.units.length, 'unit')}).`}
            className="section-head--flush"
          />
          {order.units.map((u) => (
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
      </div>
    </div>
  );
}
