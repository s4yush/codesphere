import { useState } from 'react';
import { api } from '../../api/client';

const EXAMPLE = `{
  "problems": [
    {
      "title": "Two Sum",
      "category": "dsa",
      "difficulty": "easy",
      "statement": "Print the indices of the two numbers that add up to the target.",
      "inputFormat": "First line n and target, second line n numbers.",
      "outputFormat": "Two indices separated by a space.",
      "constraints": "2 <= n <= 100000",
      "timeLimitMs": 2000,
      "published": true,
      "tags": ["array", "hash-map"],
      "hints": ["Store each number you have seen in a hash map."],
      "editorial": "One pass with a hash map from value to index.",
      "tests": [
        { "input": "4 9\\n2 7 11 15\\n", "expectedOutput": "0 1\\n", "isSample": true },
        { "input": "3 6\\n3 2 4\\n", "expectedOutput": "1 2\\n", "isSample": false }
      ]
    }
  ]
}`;

export default function ImportPanel({ onImported }) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const readFile = async (event) => {
    const file = event.target.files?.[0];
    if (file) setText(await file.text());
  };

  const submit = async () => {
    setError('');
    setMessage('');
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      setError('This is not valid JSON.');
      return;
    }
    const problems = Array.isArray(parsed) ? parsed : parsed.problems;
    if (!Array.isArray(problems)) {
      setError('Expected an object with a "problems" array.');
      return;
    }
    setBusy(true);
    try {
      const data = await api.admin.importProblems(problems);
      setMessage(`Imported ${data.created} questions.`);
      onImported();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="glass panel">
      <h2>Import questions</h2>
      <p className="note">Paste JSON or choose a .json file. Up to 100 questions at a time. Nothing is saved if any question is invalid. The category is the area slug, for example dsa, language or problem-solving.</p>
      <input type="file" accept="application/json,.json" onChange={readFile} aria-label="JSON file" />
      <textarea className="field mono" rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} aria-label="Questions JSON" />
      {error && <p className="err">{error}</p>}
      {message && <p className="ok">{message}</p>}
      <div>
        <button className="btn2 primary" type="button" onClick={submit} disabled={busy || !text.trim()}>
          {busy ? 'Importing...' : 'Import'}
        </button>
      </div>
    </section>
  );
}
