import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import CodeEditor from '../CodeEditor';
import LanguageSelect from '../LanguageSelect';
import OutputPanel from '../OutputPanel';
import { TEMPLATES } from '../../utils/templates';

export default function VerifyPanel({ problemId, languages }) {
  const [language, setLanguage] = useState('python');
  const [code, setCode] = useState(TEMPLATES.python);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setCode(TEMPLATES[language] || '');
  }, [language]);

  const run = async () => {
    setLoading(true);
    setError('');
    setResult(null);
    try {
      setResult(await api.admin.verify(problemId, { language, code }));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="glass panel">
      <h2>Verify with a reference solution</h2>
      <p className="note">Runs your solution against every saved test case. Passing means the expected outputs are correct.</p>
      <div className="bar2">
        <LanguageSelect languages={languages} value={language} onChange={setLanguage} />
        <button className="btn2 primary" type="button" onClick={run} disabled={loading}>
          Run all tests
        </button>
      </div>
      <div className="editor short">
        <CodeEditor language={language} value={code} onChange={setCode} />
      </div>
      <OutputPanel result={result} loading={loading} error={error} idle="Results appear here." />
    </section>
  );
}
