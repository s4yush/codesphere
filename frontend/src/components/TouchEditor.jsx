import { autocompletion, closeBrackets, closeBracketsKeymap, completeAnyWord, completionKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentLess, indentMore, insertTab, redo, toggleComment, undo } from '@codemirror/commands';
import { cpp } from '@codemirror/lang-cpp';
import { go } from '@codemirror/lang-go';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { rust } from '@codemirror/lang-rust';
import { HighlightStyle, bracketMatching, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorSelection, EditorState } from '@codemirror/state';
import { EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { useEffect, useRef } from 'react';
import { DEFAULT_PREFS } from '../utils/templates';

const LANGUAGES = { c: cpp, cpp, java, javascript, python, go, rust };

// The colours are the ones of the site, so light and dark mode need nothing here.
const look = [
  EditorView.theme({
    '&': { height: '100%', backgroundColor: 'var(--card)', color: 'var(--text)' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.6', overflow: 'auto' },
    '.cm-content': { padding: '12px 0', caretColor: 'var(--accent)' },
    '.cm-gutters': { backgroundColor: 'var(--card)', color: 'var(--mute)', border: '0' },
    '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'var(--raise)' },
    '&.cm-focused .cm-matchingBracket': { backgroundColor: 'var(--soft2)' },
    '.cm-tooltip': { backgroundColor: 'var(--raise)', border: '1px solid var(--line2)', borderRadius: '8px' },
    '.cm-tooltip-autocomplete ul li': { padding: '7px 10px !important' },
    '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--soft2)', color: 'var(--text)' }
  }),
  syntaxHighlighting(
    HighlightStyle.define([
      { tag: [t.keyword, t.modifier, t.operatorKeyword, t.self], color: 'var(--code1)' },
      { tag: [t.string, t.character, t.special(t.string)], color: 'var(--code2)' },
      { tag: [t.number, t.bool, t.null], color: 'var(--code3)' },
      { tag: t.comment, color: 'var(--code4)', fontStyle: 'italic' },
      { tag: [t.typeName, t.className, t.namespace], color: 'var(--code5)' },
      { tag: t.processingInstruction, color: 'var(--code1)' }
    ])
  )
];

const personal = (prefs) => [
  EditorView.theme({ '.cm-content, .cm-gutters': { fontSize: `${prefs.fontSize}px` } }),
  EditorState.tabSize.of(prefs.tabSize),
  indentUnit.of(' '.repeat(prefs.tabSize)),
  prefs.wrap ? EditorView.lineWrapping : [],
  prefs.suggest ? autocompletion({ override: [completeAnyWord], icons: false }) : []
];

// What programs need and the keyboard of a phone hides.
const KEYS = ['(', ')', '[', ']', '{', '}', '<', '>', ';', ':', '=', '"', "'", '+', '-', '*', '/', '%', '&', '|', '!', '_', '#', '\\'];
const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };

const type = (key) => (view) =>
  view.dispatch(
    view.state.changeByRange((range) => {
      const close = PAIRS[key];
      const { from, to } = range;
      // The closing key steps over a bracket that is already there.
      if (range.empty && Object.values(PAIRS).includes(key) && view.state.sliceDoc(from, from + 1) === key) return { range: EditorSelection.cursor(from + 1) };
      if (!close) return { changes: { from, to, insert: key }, range: EditorSelection.cursor(from + 1) };
      return { changes: [{ from, insert: key }, { from: to, insert: close }], range: EditorSelection.range(range.anchor + 1, range.head + 1) };
    }),
    { scrollIntoView: true, userEvent: 'input.type' }
  );

const move = (by) => (view) => {
  const at = Math.min(view.state.doc.length, Math.max(0, view.state.selection.main.head + by));
  view.dispatch({ selection: { anchor: at }, scrollIntoView: true });
};

// For phones and tablets. The editor for computers does not work well with their keyboards.
export default function TouchEditor({ language, value, onChange, prefs = DEFAULT_PREFS }) {
  const box = useRef(null);
  const view = useRef(null);
  const settings = useRef(null);
  const changed = useRef(onChange);
  changed.current = onChange;

  useEffect(() => {
    settings.current = new Compartment();
    view.current = new EditorView({
      parent: box.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          history(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          keymap.of([...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...historyKeymap, { key: 'Tab', run: insertTab, shift: indentLess }]),
          LANGUAGES[language](),
          look,
          settings.current.of(personal(prefs)),
          EditorView.contentAttributes.of({ 'aria-label': 'Code' }),
          EditorView.updateListener.of((update) => update.docChanged && changed.current(update.state.doc.toString()))
        ]
      })
    });
    return () => view.current.destroy();
    // The parent makes a new editor for another language. Text and settings are followed below.
  }, [language]);

  useEffect(() => {
    const { state } = view.current;
    if (state.doc.toString() !== value) view.current.dispatch({ changes: { from: 0, to: state.doc.length, insert: value } });
  }, [value]);
  useEffect(() => view.current.dispatch({ effects: settings.current.reconfigure(personal(prefs)) }), [prefs]);

  // Pointer down instead of click, so the text keeps the focus and the keyboard stays open.
  const key = (label, run, name) => (
    <button
      key={label}
      type="button"
      tabIndex={-1}
      aria-label={name}
      onPointerDown={(event) => event.preventDefault()}
      onClick={() => {
        run(view.current);
        view.current.focus();
      }}
    >
      {label}
    </button>
  );
  const indent = (v) => (v.state.selection.main.empty ? insertSpaces(v, prefs.tabSize) : indentMore(v));

  return (
    <div className="touchcode">
      <div ref={box} />
      <div className="keybar" role="toolbar" aria-label="Keys for code">
        {key('Tab', indent)}
        {key('←', move(-1), 'Left')}
        {key('→', move(1), 'Right')}
        {KEYS.map((k) => key(k, type(k)))}
        {key('Undo', undo)}
        {key('Redo', redo)}
        {key('Comment', toggleComment)}
      </div>
    </div>
  );
}

function insertSpaces(view, size) {
  const line = view.state.doc.lineAt(view.state.selection.main.head);
  const column = view.state.selection.main.head - line.from;
  view.dispatch(view.state.replaceSelection(' '.repeat(size - (column % size))), { scrollIntoView: true });
}
