import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor/esm/vs/editor/edcore.main';
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution';
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution';
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution';
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution';
import 'monaco-editor/esm/vs/basic-languages/go/go.contribution';
import 'monaco-editor/esm/vs/basic-languages/rust/rust.contribution';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import { useTheme } from '../hooks/useTheme';
import { DEFAULT_PREFS, MONACO_LANGUAGE } from '../utils/templates';
import Skeleton from './Skeleton';

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
loader.config({ monaco });

const rules = (word, text, number, comment, type) => [
  { token: 'keyword', foreground: word },
  { token: 'string', foreground: text },
  { token: 'number', foreground: number },
  { token: 'comment', foreground: comment, fontStyle: 'italic' },
  { token: 'type', foreground: type },
  { token: 'type.identifier', foreground: type }
];
monaco.editor.defineTheme('site-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: rules('b9a6ff', '7fd6a8', 'f0b26b', '737c96', '6fc3ff'),
  colors: {
    'editor.background': '#10131c',
    'editor.foreground': '#eceef6',
    'editor.lineHighlightBackground': '#171b27',
    'editor.lineHighlightBorder': '#00000000',
    'editorLineNumber.foreground': '#4d556e',
    'editorLineNumber.activeForeground': '#b7bdd0',
    'editor.selectionBackground': '#8a78ff47',
    'editorCursor.foreground': '#9a8bff',
    'editorIndentGuide.background1': '#212738',
    'editorWidget.background': '#171b27',
    'editorWidget.border': '#343d57',
    'editorSuggestWidget.selectedBackground': '#2b2f4d'
  }
});
monaco.editor.defineTheme('site-light', {
  base: 'vs',
  inherit: true,
  rules: rules('6d3fd1', '0a7a57', 'a85a00', '6f778e', '0a63b5'),
  colors: {
    'editor.background': '#ffffff',
    'editor.foreground': '#141828',
    'editor.lineHighlightBackground': '#f4f5f9',
    'editor.lineHighlightBorder': '#00000000',
    'editorLineNumber.foreground': '#a3abbf',
    'editorLineNumber.activeForeground': '#434b62',
    'editor.selectionBackground': '#5b47e833',
    'editorCursor.foreground': '#5540e0',
    'editorIndentGuide.background1': '#e0e4ee',
    'editorWidget.background': '#ffffff',
    'editorWidget.border': '#c3cadb'
  }
});
// The editor measures letters once. Measure again when the bundled font has arrived.
document.fonts?.load('14px "Geist Mono Variable"').then(() => monaco.editor.remeasureFonts());

export default function CodeEditor({ language, value, onChange, prefs = DEFAULT_PREFS }) {
  const theme = useTheme();
  return (
    <Editor
      height="100%"
      theme={`site-${theme}`}
      language={MONACO_LANGUAGE[language]}
      value={value}
      onChange={(next) => onChange(next ?? '')}
      options={{
        scrollBeyondLastLine: false,
        automaticLayout: true,
        padding: { top: 12, bottom: 12 },
        fontFamily: '"Geist Mono Variable", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: prefs.fontSize,
        lineHeight: 1.6,
        tabSize: prefs.tabSize,
        wordWrap: prefs.wrap ? 'on' : 'off',
        minimap: { enabled: prefs.minimap },
        quickSuggestions: prefs.suggest,
        suggestOnTriggerCharacters: prefs.suggest,
        wordBasedSuggestions: prefs.suggest ? 'currentDocument' : 'off',
        smoothScrolling: true,
        cursorSmoothCaretAnimation: 'on',
        bracketPairColorization: { enabled: true },
        lineNumbersMinChars: 3,
        fixedOverflowWidgets: true
      }}
      loading={<Skeleton rows={6} label="Loading the editor" />}
    />
  );
}
