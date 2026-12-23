import Editor, { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor/esm/vs/editor/edcore.main';
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution';
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution';
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution';
import 'monaco-editor/esm/vs/basic-languages/javascript/javascript.contribution';
import 'monaco-editor/esm/vs/basic-languages/go/go.contribution';
import 'monaco-editor/esm/vs/basic-languages/rust/rust.contribution';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import { MONACO_LANGUAGE } from '../utils/templates';

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
loader.config({ monaco });

const BASE_OPTIONS = {
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  automaticLayout: true,
  tabSize: 4,
  padding: { top: 12 },
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
};

export default function CodeEditor({ language, value, onChange, fontSize = 14, theme = 'vs-dark' }) {
  return (
    <Editor
      height="100%"
      theme={theme}
      language={MONACO_LANGUAGE[language]}
      value={value}
      onChange={(next) => onChange(next ?? '')}
      options={{ ...BASE_OPTIONS, fontSize }}
      loading={<p className="empty">Loading editor...</p>}
    />
  );
}
