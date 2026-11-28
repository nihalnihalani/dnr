import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Icon, Loading, StatusBadge, useTitle } from '../components/common';
import { HookStatusBanners } from '../components/HookStatus';
import { Home } from '../routes/Home';
import { type AppConfig, ConfigContext, useConfig } from './context';
import { Link, match, RouterProvider, useRouter } from './router';

const load = {
  play: () => import('../routes/Play'),
  graveyard: () => import('../routes/Graveyard'),
  order: () => import('../routes/OrderPage'),
  view: () => import('../routes/OrdersView'),
  trial: () => import('../routes/Trial'),
  replay: () => import('../routes/Replay'),
  kiro: () => import('../routes/Kiro'),
};

/** Start loading the route chunk for `path` before React renders (called by the host at startup). */
export function preloadRoute(path: string) {
  const first = path.split('/').filter(Boolean)[0];
  if (first === 'play') void load.play();
  else if (first === 'graveyard') void load.graveyard();
  else if (first === 'orders') void (path.startsWith('/orders/view') ? load.view() : load.order());
  else if (first === 'trial') void load.trial();
  else if (first === 'replay') void load.replay();
  else if (first === 'kiro') void load.kiro();
}

const Play = lazy(() => load.play().then((m) => ({ default: m.Play })));
const PlayIndex = lazy(() => load.play().then((m) => ({ default: m.PlayIndex })));
const Graveyard = lazy(() => load.graveyard().then((m) => ({ default: m.Graveyard })));
const OrderPage = lazy(() => load.order().then((m) => ({ default: m.OrderPage })));
const OrdersView = lazy(() => load.view().then((m) => ({ default: m.OrdersView })));
const Trial = lazy(() => load.trial().then((m) => ({ default: m.Trial })));
const Replay = lazy(() => load.replay().then((m) => ({ default: m.Replay })));
const Kiro = lazy(() => load.kiro().then((m) => ({ default: m.Kiro })));

type ThemeMode = 'dark' | 'light';
const MODE_STORAGE_KEY = 'dnr:theme-mode';

function readStoredMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(MODE_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // Storage unavailable (private mode or sandbox)
  }
  return 'dark';
}

function applyMode(mode: ThemeMode) {
  document.documentElement.dataset.mode = mode;
  try {
    localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore quota/sandbox errors
  }
}

interface PaletteItem {
  id: string;
  label: string;
  hint: string;
  group: 'Routes' | 'Cases' | 'Commands';
  run: () => void;
}

function Routes() {
  const { path } = useRouter();
  if (path === '/' || path === '') return <Home />;
  if (path === '/play' || path === '/play/') return <PlayIndex />;
  const play = match('/play/:case', path);
  if (play) return <Play caseId={play.case as string} />;
  if (path === '/graveyard') return <Graveyard />;
  if (path === '/orders/view') return <OrdersView />;
  const ord = match('/orders/:id', path);
  if (ord) return <OrderPage id={ord.id as string} />;
  if (path === '/trial') return <Trial />;
  if (path === '/replay') return <Replay />;
  if (path === '/kiro') return <Kiro />;
  return <NotFound path={path} />;
}

function NotFound({ path }: { path: string }) {
  useTitle('Page not found');
  return (
    <section className="not-found" data-testid="not-found" aria-labelledby="page-title">
      <StatusBadge tone="neutral" icon="ban">
        404 · page not found
      </StatusBadge>
      <h1 id="page-title">Nothing buried here</h1>
      <p className="lede">
        There is no page at <code>{path}</code>. It may have moved, or the link has a typo.
      </p>
      <ul className="not-found-links">
        <li>
          <Link to="/play" className="btn primary">
            <Icon name="play" size={16} />
            <span>Try a revert</span>
          </Link>
        </li>
        <li>
          <Link to="/graveyard" className="btn">
            The graveyard
          </Link>
        </li>
        <li>
          <Link to="/" className="btn">
            Home
          </Link>
        </li>
      </ul>
    </section>
  );
}

function BrandMark() {
  return (
    <svg
      className="brand-mark"
      width="24"
      height="28"
      viewBox="0 0 28 32"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 31 V12 A11 11 0 0 1 25 12 V31 Z" fill="var(--stone)" />
      <path d="M9 15.5 h10 M14 10.5 v11.5" stroke="var(--engrave)" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="6" y="27.5" width="16" height="2" rx="1" fill="var(--accent)" />
    </svg>
  );
}

function ThemeGlyph({ mode }: { mode: ThemeMode }) {
  if (mode === 'light') {
    return (
      <svg
        width="14"
        height="14"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="ui-icon"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.5 6.5 0 1 0 8.4 8.4Z" />
      </svg>
    );
  }
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="ui-icon"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="10" cy="10" r="3.5" />
      <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" />
    </svg>
  );
}

/** Zero-animation native <dialog> command bar (⌘K / Ctrl+K). */
function CommandBar({
  open,
  onClose,
  mode,
  onToggleMode,
}: {
  open: boolean;
  onClose: (restoreFocus?: boolean) => void;
  mode: ThemeMode;
  onToggleMode: () => void;
}) {
  const { navigate } = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const listId = useId();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const [notice, setNotice] = useState('');

  const items = useMemo<PaletteItem[]>(() => {
    const go = (to: string) => () => {
      onClose(false);
      navigate(to);
    };
    const copy = (cmd: string) => () => {
      void navigator.clipboard?.writeText(cmd).catch(() => {});
      setNotice(`Copied ${cmd}`);
      onClose(true);
    };
    return [
      { id: 'r-home', label: 'Home', hint: '/', group: 'Routes', run: go('/') },
      { id: 'r-play', label: 'Play cases', hint: '/play', group: 'Routes', run: go('/play') },
      { id: 'r-yard', label: 'The graveyard', hint: '/graveyard', group: 'Routes', run: go('/graveyard') },
      { id: 'r-replay', label: 'Replay a hook event', hint: '/replay', group: 'Routes', run: go('/replay') },
      { id: 'r-trial', label: 'Trial Explorer', hint: '/trial', group: 'Routes', run: go('/trial') },
      { id: 'r-kiro', label: 'How Kiro built it', hint: '/kiro', group: 'Routes', run: go('/kiro') },
      {
        id: 'r-view',
        label: 'Inspect GitHub order file',
        hint: '/orders/view',
        group: 'Routes',
        run: go('/orders/view'),
      },
      {
        id: 'c-django-26434',
        label: 'Case: Django #26434 (query ordering)',
        hint: '/play/43933a1dca',
        group: 'Cases',
        run: go('/play/43933a1dca'),
      },
      {
        id: 'c-django-36572',
        label: 'Case: Django #36572 (constant_time_compare)',
        hint: '/play/d0e4dd5cdd',
        group: 'Cases',
        run: go('/play/d0e4dd5cdd'),
      },
      {
        id: 'c-vite-24065',
        label: 'Case: Vite #24065 (transform hook meta)',
        hint: '/play/afc44f0957',
        group: 'Cases',
        run: go('/play/afc44f0957'),
      },
      { id: 'cmd-scan', label: 'Copy: dnr scan', hint: 'CLI', group: 'Commands', run: copy('dnr scan') },
      { id: 'cmd-board', label: 'Copy: dnr board', hint: 'CLI', group: 'Commands', run: copy('dnr board') },
      {
        id: 'cmd-theme',
        label: mode === 'light' ? 'Switch to dark mode' : 'Switch to light mode',
        hint: 'Theme',
        group: 'Commands',
        run: () => {
          onToggleMode();
          onClose(true);
        },
      },
    ];
  }, [mode, navigate, onClose, onToggleMode]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q),
    );
  }, [items, query]);

  const activeIdx = filtered.length > 0 ? Math.min(selected, filtered.length - 1) : -1;

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      if (!el.open) el.showModal();
      setQuery('');
      setSelected(0);
      inputRef.current?.focus();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) setSelected((i) => (i + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) setSelected((i) => (i - 1 + filtered.length) % filtered.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setSelected(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      if (filtered.length > 0) setSelected(filtered.length - 1);
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      filtered[activeIdx]?.run();
    }
  };

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {notice}
      </p>
      <dialog
        ref={dialogRef}
        className="cmd-dialog"
        aria-label="Quick jump command bar"
        onCancel={(e) => {
          e.preventDefault();
          onClose(true);
        }}
        onMouseDown={(e) => {
          if (e.target === dialogRef.current) onClose(true);
        }}
      >
        <div className="cmd-panel">
          <div className="cmd-head">
            <label htmlFor={inputId} className="sr-only">
              Jump to a route, case, or command
            </label>
            <input
              ref={inputRef}
              id={inputId}
              type="text"
              className="cmd-input"
              placeholder="Jump to a route, revert case, or CLI command…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(0);
              }}
              onKeyDown={onKeyDown}
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-activedescendant={activeIdx >= 0 ? filtered[activeIdx]?.id : undefined}
              autoComplete="off"
            />
            <button type="button" className="btn btn-sm" onClick={() => onClose(true)}>
              Close
            </button>
          </div>
          <div id={listId} role="listbox" className="cmd-list" aria-label="Command bar results">
            {filtered.length === 0 ? (
              <p className="cmd-empty">No matching routes, cases, or commands.</p>
            ) : (
              filtered.map((item, idx) => (
                <button
                  key={item.id}
                  id={item.id}
                  type="button"
                  role="option"
                  aria-selected={idx === activeIdx}
                  className={`cmd-option${idx === activeIdx ? ' cmd-option--active' : ''}`}
                  onMouseEnter={() => setSelected(idx)}
                  onClick={() => item.run()}
                >
                  <span className="cmd-option-label">{item.label}</span>
                  <span className="cmd-option-hint">{item.hint}</span>
                </button>
              ))
            )}
          </div>
          <div className="cmd-foot">
            <span>Arrows to move, Enter to open, Escape to close</span>
          </div>
        </div>
      </dialog>
    </>
  );
}

function readInitialCaseMeta(): { id: string; title: string } | null {
  const el = typeof document !== 'undefined' ? document.getElementById('root') : null;
  const id = el?.dataset.caseId;
  const title = el?.dataset.caseTitle;
  return id && title ? { id, title } : null;
}

function Shell() {
  const cfg = useConfig();
  const { path } = useRouter();
  const [mode, setMode] = useState<ThemeMode>(() => readStoredMode());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const openerRef = useRef<HTMLElement | null>(null);
  const [initialCase] = useState(() => readInitialCaseMeta());

  useEffect(() => {
    applyMode(mode);
  }, [mode]);

  const toggleMode = useCallback(() => {
    setMode((m) => (m === 'dark' ? 'light' : 'dark'));
  }, []);

  const openPalette = useCallback(() => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPaletteOpen(true);
  }, []);

  const closePalette = useCallback((restoreFocus = true) => {
    setPaletteOpen(false);
    if (restoreFocus) {
      const opener = openerRef.current;
      openerRef.current = null;
      if (opener?.isConnected) {
        queueMicrotask(() => opener.focus());
      }
    } else {
      openerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.defaultPrevented) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((isOpen) => {
          if (isOpen) {
            const opener = openerRef.current;
            openerRef.current = null;
            if (opener?.isConnected) queueMicrotask(() => opener.focus());
            return false;
          }
          openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          return true;
        });
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, []);

  const suspenseTitle = initialCase && path === `/play/${initialCase.id}` ? initialCase.title : null;

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <div className="top-inner">
          <Link to="/" className="brand">
            <BrandMark />
            <span>DNR</span>
            <small>Do Not Resurrect</small>
          </Link>
          <nav aria-label="Main" className="top-nav">
            <ul className="nav-list">
              <li>
                <Link to="/play" className="nav-link">
                  Play
                </Link>
              </li>
              <li>
                <Link to="/graveyard" className="nav-link">
                  Graveyard
                </Link>
              </li>
              <li>
                <Link to="/replay" className="nav-link">
                  Replay
                </Link>
              </li>
              <li>
                <Link to="/trial" className="nav-link">
                  Trial
                </Link>
              </li>
              <li>
                <Link to="/kiro" className="nav-link">
                  Kiro
                </Link>
              </li>
            </ul>
          </nav>
          <div className="header-tools">
            <span className={`mode-pill${cfg.mode === 'board' ? ' mode-pill--board' : ''}`}>
              <Icon name={cfg.mode === 'board' ? 'shield' : 'play'} size={14} />
              <span>{cfg.mode === 'board' ? 'Local board' : 'Playground (in browser)'}</span>
            </span>
            <button
              type="button"
              className="btn btn-sm header-tool-btn"
              onClick={openPalette}
              aria-keyshortcuts="Meta+K Control+K"
            >
              <span>Jump</span>
              <span className="sr-only"> to route, case, or command</span>
              <span className="kbd-hint" aria-hidden="true">
                ⌘K
              </span>
            </button>
            <button
              type="button"
              className="btn btn-sm header-tool-btn"
              onClick={toggleMode}
              aria-pressed={mode === 'light'}
              aria-label={mode === 'light' ? 'Dark mode' : 'Light mode'}
            >
              <ThemeGlyph mode={mode} />
              <span className="theme-btn-label">{mode === 'light' ? 'Dark' : 'Light'}</span>
            </button>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1}>
        {cfg.mode === 'board' && <HookStatusBanners />}
        <Suspense
          fallback={
            suspenseTitle ? (
              <>
                <header className="page-head page-head--compact">
                  <div className="page-head-row">
                    <div className="page-head-main">
                      <h1 id="page-title" className="page-title--compact">
                        {suspenseTitle}
                      </h1>
                    </div>
                  </div>
                </header>
                <Loading what="the case" variant="page" />
              </>
            ) : (
              <Loading what="page" variant="page" />
            )
          }
        >
          <Routes />
        </Suspense>
      </main>
      <footer className="footer">
        <div className="footer-inner">
          <span className="footer-version">DNR {cfg.version}</span>
          <p className="footer-credits">
            Case data excerpts Django source (BSD-3-Clause, © Django Software Foundation and individual
            contributors; <a href={`${cfg.base}licenses/django-LICENSE.txt`}>Django license</a>) and Vite
            source (MIT, © VoidZero Inc. and Vite contributors;{' '}
            <a href={`${cfg.base}licenses/vite-LICENSE.txt`}>Vite license</a>). Grammars: tree-sitter-python
            and tree-sitter-typescript (MIT).
          </p>
        </div>
      </footer>
      <CommandBar open={paletteOpen} onClose={closePalette} mode={mode} onToggleMode={toggleMode} />
    </>
  );
}

export function App({ config }: { config: AppConfig }) {
  return (
    <ConfigContext.Provider value={config}>
      <RouterProvider base={config.base}>
        <Shell />
      </RouterProvider>
    </ConfigContext.Provider>
  );
}
