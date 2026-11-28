/** CodeMirror 6 editor (loaded as its own chunk). */
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState, Prec, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, keymap } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { basicSetup } from 'codemirror';
import { useEffect, useRef } from 'react';
import type { TokenSpan } from '../engine/session';

export interface CodeEditorProps {
  value: string;
  onChange: (v: string) => void;
  lang: 'python' | 'ts';
  label: string;
  highlights?: readonly TokenSpan[];
  activeKey?: string | null;
  scrollTo?: { pos: number; seq: number } | null;
  onHighlightClick?: (key: string) => void;
  onRunShortcut?: () => void;
}

/** High-contrast mineral-slate syntax colors using :root CSS tokens (zero raw hex, zero purple). */
const highlight = HighlightStyle.define([
  {
    tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword],
    color: 'var(--syn-keyword)',
  },
  { tag: [t.string, t.special(t.string), t.docString], color: 'var(--syn-string)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: [t.number, t.bool, t.null, t.atom], color: 'var(--syn-number)' },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.variableName)],
    color: 'var(--syn-fn)',
  },
  { tag: [t.className, t.typeName, t.namespace], color: 'var(--syn-type)' },
  { tag: [t.propertyName, t.attributeName], color: 'var(--ink)' },
  { tag: [t.operator, t.punctuation, t.bracket, t.separator], color: 'var(--syn-op)' },
  { tag: [t.self, t.variableName], color: 'var(--ink)' },
  { tag: t.invalid, color: 'var(--syn-invalid)' },
]);

const theme = EditorView.theme({
  '&': { backgroundColor: 'var(--surface-code)', color: 'var(--ink)' },
  '.cm-content': { caretColor: 'var(--accent)' },
  '.cm-gutters': {
    backgroundColor: 'var(--editor-gutter-bg)',
    color: 'var(--editor-gutter-ink)',
    borderRight: '1px solid var(--rule)',
  },
  '.cm-activeLine': { backgroundColor: 'var(--editor-active-line)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--editor-active-gutter)', color: 'var(--ink)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
    backgroundColor: 'var(--editor-selection) !important',
  },
  '&.cm-focused': { outline: '2px solid var(--focus)', outlineOffset: '-2px' },
  '.cm-dnr-hit': {
    backgroundColor: 'var(--cm-hit-bg)',
    borderBottom: '2px solid var(--cm-hit-line)',
    borderRadius: '2px',
    cursor: 'pointer',
  },
  '.cm-dnr-hit-active': {
    backgroundColor: 'var(--cm-hit-active-bg)',
    borderBottom: '2px solid var(--cm-hit-active-line)',
    outline: '1px solid var(--cm-hit-active-line)',
  },
});

const setHighlightsEffect = StateEffect.define<{
  highlights: readonly TokenSpan[];
  activeKey: string | null;
}>();

function buildDecorations(
  docLen: number,
  highlights: readonly TokenSpan[],
  activeKey: string | null,
): DecorationSet {
  if (highlights.length === 0 || docLen === 0) return Decoration.none;
  const sorted = [...highlights]
    .filter((h) => Number.isFinite(h.from) && Number.isFinite(h.to) && h.from >= 0 && h.to > h.from)
    .sort((a, b) => a.from - b.from || a.to - b.to);
  const builder = new RangeSetBuilder<Decoration>();
  for (const span of sorted) {
    const from = Math.max(0, Math.min(docLen, span.from));
    const to = Math.max(from, Math.min(docLen, span.to));
    if (to <= from) continue;
    const isActive = activeKey !== null && span.key === activeKey;
    builder.add(
      from,
      to,
      Decoration.mark({
        class: isActive ? 'cm-dnr-hit cm-dnr-hit-active' : 'cm-dnr-hit',
        attributes: { 'data-token-key': span.key },
      }),
    );
  }
  return builder.finish();
}

const highlightField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    let next = tr.docChanged ? decos.map(tr.changes) : decos;
    for (const eff of tr.effects) {
      if (eff.is(setHighlightsEffect)) {
        next = buildDecorations(tr.state.doc.length, eff.value.highlights, eff.value.activeKey);
      }
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f),
});

export default function CodeEditor({
  value,
  onChange,
  lang,
  label,
  highlights,
  activeKey = null,
  scrollTo = null,
  onHighlightClick,
  onRunShortcut,
}: CodeEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const cb = useRef(onChange);
  const clickCb = useRef(onHighlightClick);
  const runCb = useRef(onRunShortcut);
  const highlightsRef = useRef(highlights);
  const activeKeyRef = useRef(activeKey);
  const language = useRef(new Compartment()).current;
  cb.current = onChange;
  clickCb.current = onHighlightClick;
  runCb.current = onRunShortcut;
  highlightsRef.current = highlights;
  activeKeyRef.current = activeKey;

  // biome-ignore lint/correctness/useExhaustiveDependencies: the view is created once per language
  useEffect(() => {
    if (!host.current) return;
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          Prec.highest(
            keymap.of([
              {
                key: 'Mod-Enter',
                run: () => {
                  if (!runCb.current) return false;
                  runCb.current();
                  return true;
                },
              },
            ]),
          ),
          basicSetup,
          theme,
          syntaxHighlighting(highlight, { fallback: false }),
          highlightField,
          EditorView.domEventHandlers({
            click: (event) => {
              const target = event.target as HTMLElement | null;
              const el = target?.closest?.('[data-token-key]') as HTMLElement | null;
              const key = el?.getAttribute('data-token-key');
              if (key && clickCb.current) {
                clickCb.current(key);
              }
            },
          }),
          language.of([]),
          EditorView.contentAttributes.of({ 'aria-label': label }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) cb.current(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    if (highlightsRef.current?.length) {
      v.dispatch({
        effects: setHighlightsEffect.of({
          highlights: highlightsRef.current,
          activeKey: activeKeyRef.current ?? null,
        }),
      });
    }
    // The scroller is keyboard-reachable so long files scroll without a mouse (axe scrollable-region-focusable).
    v.scrollDOM.tabIndex = 0;
    v.scrollDOM.setAttribute('aria-label', `${label} (scroll area)`);
    // Language support is its own chunk: a Python case never downloads the JS/TS grammar.
    const load =
      lang === 'python'
        ? import('@codemirror/lang-python').then((m) => m.python())
        : import('@codemirror/lang-javascript').then((m) => m.javascript({ typescript: true, jsx: true }));
    load.then((ext) => {
      if (view.current === v) v.dispatch({ effects: language.reconfigure(ext) });
    });
    return () => {
      v.destroy();
      view.current = null;
    };
  }, [lang, label]);

  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.dispatch({
      effects: setHighlightsEffect.of({
        highlights: highlights ?? [],
        activeKey: activeKey ?? null,
      }),
    });
  }, [highlights, activeKey]);

  useEffect(() => {
    const v = view.current;
    if (!v || !scrollTo) return;
    const pos = Math.max(0, Math.min(v.state.doc.length, scrollTo.pos));
    v.dispatch({ effects: EditorView.scrollIntoView(pos, { y: 'center' }) });
  }, [scrollTo]);

  return <div ref={host} data-testid="editor" />;
}
