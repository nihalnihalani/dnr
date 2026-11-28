import { useState } from 'react';
import { pluralize } from './common';

const LIMIT = 48;

export interface TokenChipsProps {
  A: string[];
  R: string[];
  hitA?: boolean[];
  hitR?: boolean[];
  activeKey?: string | null;
  onSelect?: (key: string) => void;
}

/**
 * A and R token chips, marked + and −. `hitA`/`hitR` flag tokens matched by the proposal
 * (multiset intersection), shown with an outline and a "matched" text for screen readers.
 * When `onSelect` is supplied, matched chips become interactive buttons that jump to the token.
 */
export function TokenChips({ A, R, hitA, hitR, activeKey = null, onSelect }: TokenChipsProps) {
  const [all, setAll] = useState(false);
  const show = (xs: string[]) => (all ? xs : xs.slice(0, LIMIT));
  const more = Math.max(A.length, R.length) > LIMIT;
  const nA = hitA?.filter(Boolean).length;
  const nR = hitR?.filter(Boolean).length;

  const renderChip = (t: string, i: number, kind: 'add' | 'rem', isHit: boolean) => {
    const isActive = isHit && activeKey !== null && activeKey === t;
    const sign = kind === 'add' ? '+' : '−';
    const srPrefix = `${kind === 'add' ? 'added' : 'removed'}${isHit ? ', matched' : ''}: `;
    const cls = `chip ${kind}${isHit ? ' hit' : ''}${isActive ? ' chip--active' : ''}${
      isHit && onSelect ? ' chip--interactive' : ''
    }`;
    if (isHit && onSelect) {
      return (
        <li key={i} className={cls} title={t}>
          <button type="button" className="chip-btn" aria-pressed={isActive} onClick={() => onSelect(t)}>
            <span className="sign" aria-hidden="true">
              {sign}
            </span>
            <span className="sr-only">{srPrefix}</span>
            {t}
          </button>
        </li>
      );
    }
    return (
      <li key={i} className={cls} title={t}>
        <span className="sign" aria-hidden="true">
          {sign}
        </span>
        <span className="sr-only">{srPrefix}</span>
        {t}
      </li>
    );
  };

  return (
    <div className="stack-xs">
      <div className="chips-meta">
        <span>
          A (added by C): {pluralize(A.length, 'token')}
          {nA !== undefined ? `, ${nA} matched` : ''}
        </span>
        <span>
          R (removed by C): {pluralize(R.length, 'token')}
          {nR !== undefined ? `, ${nR} matched` : ''}
        </span>
      </div>
      <ul className="chips" aria-label="Added tokens (A)">
        {show(A).map((t, i) => renderChip(t, i, 'add', Boolean(hitA?.[i])))}
      </ul>
      {R.length > 0 && (
        <ul className="chips" aria-label="Removed tokens (R)">
          {show(R).map((t, i) => renderChip(t, i, 'rem', Boolean(hitR?.[i])))}
        </ul>
      )}
      {more && (
        <div>
          <button type="button" className="btn btn-sm" onClick={() => setAll((x) => !x)} aria-expanded={all}>
            {all ? 'Show fewer tokens' : 'Show all tokens'}
          </button>
        </div>
      )}
    </div>
  );
}
