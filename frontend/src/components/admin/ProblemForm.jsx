import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import { Icon } from '../Icons';

const EMPTY_TEST = { input: '', expectedOutput: '', isSample: false };

const splitTags = (text) => text.split(',').map((t) => t.trim()).filter(Boolean);

const blank = (categories) => ({
  title: '',
  category: categories[0]?.slug || '',
  difficulty: 'easy',
  statement: '',
  inputFormat: '',
  outputFormat: '',
  constraints: '',
  timeLimitMs: 2000,
  published: true,
  tags: '',
  hints: '',
  editorial: '',
  tests: [{ ...EMPTY_TEST, isSample: true }]
});

const fromDetail = (detail) => ({
  title: detail.title,
  category: detail.categorySlug,
  difficulty: detail.difficulty,
  statement: detail.statement,
  inputFormat: detail.inputFormat,
  outputFormat: detail.outputFormat,
  constraints: detail.constraints,
  timeLimitMs: detail.timeLimitMs,
  published: detail.published,
  tags: (detail.tags || []).join(', '),
  hints: (detail.hints || []).join('\n'),
  editorial: detail.editorial || '',
  tests: (detail.tests || []).map((t) => ({ input: t.input, expectedOutput: t.expectedOutput, isSample: t.isSample }))
});

// notice is the message to start with, after a new question was created.
export default function ProblemForm({ categories, detail, notice = '', onSaved, onNew, onCancel }) {
  const [form, setForm] = useState(() => (detail ? fromDetail(detail) : blank(categories)));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(notice);
  const [steps, setSteps] = useState([]);
  // The form can open before the areas have loaded.
  const category = form.category || categories[0]?.slug || '';

  const set = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
  const setTest = (index, patch) => setForm((f) => ({ ...f, tests: f.tests.map((t, i) => (i === index ? { ...t, ...patch } : t)) }));

  useEffect(() => {
    api.roadmap().then((data) => setSteps(data.steps)).catch(() => setSteps([]));
  }, []);

  const tags = splitTags(form.tags);
  const toggleStep = (step) => {
    const others = tags.filter((t) => !step.tags.includes(t));
    const next = others.length < tags.length ? others : [...tags, step.tags[0]];
    setForm((f) => ({ ...f, tags: next.join(', ') }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const body = {
        ...form,
        category,
        timeLimitMs: Number(form.timeLimitMs),
        tags,
        hints: form.hints.split('\n').map((t) => t.trim()).filter(Boolean)
      };
      const saved = detail ? await api.admin.updateProblem(detail.id, body) : await api.admin.createProblem(body);
      await onSaved(saved.id);
      setMessage('Your changes are saved.');
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="glass panel form" onSubmit={submit}>
      <h2>{detail ? 'Edit question' : 'Add question'}</h2>
      <label className="fl2">
        Title
        <input className="field" value={form.title} onChange={set('title')} required maxLength={160} />
      </label>
      <div className="grid3">
        <label className="fl2">
          Area
          <select className="field select" value={category} onChange={set('category')} required>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="fl2">
          Difficulty
          <select className="field select" value={form.difficulty} onChange={set('difficulty')}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="fl2">
          Time limit (ms)
          <input className="field" type="number" min="500" max="10000" step="100" value={form.timeLimitMs} onChange={set('timeLimitMs')} required />
        </label>
      </div>
      <label className="fl2">
        Statement
        <textarea className="field" rows={7} value={form.statement} onChange={set('statement')} required />
      </label>
      <div className="grid2">
        <label className="fl2">
          Input format
          <textarea className="field" rows={3} value={form.inputFormat} onChange={set('inputFormat')} />
        </label>
        <label className="fl2">
          Output format
          <textarea className="field" rows={3} value={form.outputFormat} onChange={set('outputFormat')} />
        </label>
      </div>
      <label className="fl2">
        Constraints
        <textarea className="field" rows={2} value={form.constraints} onChange={set('constraints')} />
      </label>

      <label className="fl2">
        Tags (comma separated)
        <input className="field" value={form.tags} onChange={set('tags')} placeholder="stack, string" />
      </label>
      {steps.length > 0 && (
        <div className="fl2" role="group" aria-label="Roadmap topics">
          Roadmap topic. It adds the right tag, and the question appears on the Roadmap.
          <div className="chips">
            {steps.map((step) => {
              const on = tags.some((t) => step.tags.includes(t));
              return (
                <button key={step.key} type="button" className={`sm${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggleStep(step)}>
                  {step.title}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <label className="fl2">
        Hints (one per line, shown one at a time)
        <textarea className="field" rows={3} value={form.hints} onChange={set('hints')} />
      </label>
      <label className="fl2">
        Editorial (shown to users after they solve it)
        <textarea className="field" rows={4} value={form.editorial} onChange={set('editorial')} />
      </label>

      <div className="tests">
        <div className="th">
          <h3>Test cases</h3>
          <button type="button" className="btn2" onClick={() => setForm((f) => ({ ...f, tests: [...f.tests, { ...EMPTY_TEST }] }))}>
            <Icon name="plus" /> Add test
          </button>
        </div>
        {form.tests.map((test, i) => (
          <div className="tc" key={i}>
            <div className="tch">
              <b>Test {i + 1}</b>
              <label className="chk">
                <input type="checkbox" checked={test.isSample} onChange={(e) => setTest(i, { isSample: e.target.checked })} />
                Show as sample
              </label>
              <button type="button" className="icon-btn" aria-label={`Remove test ${i + 1}`} disabled={form.tests.length === 1} onClick={() => setForm((f) => ({ ...f, tests: f.tests.filter((_, j) => j !== i) }))}>
                <Icon name="trash" />
              </button>
            </div>
            <div className="grid2">
              <label className="fl2">
                Input
                <textarea className="field mono" rows={3} value={test.input} onChange={(e) => setTest(i, { input: e.target.value })} />
              </label>
              <label className="fl2">
                Expected output
                <textarea className="field mono" rows={3} value={test.expectedOutput} onChange={(e) => setTest(i, { expectedOutput: e.target.value })} required />
              </label>
            </div>
          </div>
        ))}
      </div>

      <label className="chk">
        <input type="checkbox" checked={form.published} onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))} />
        Published
      </label>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="ok" role="status">
          {message}
        </p>
      )}
      <div className="actions">
        <button className="btn2 primary" type="submit" disabled={saving}>
          {saving ? 'Saving...' : detail ? 'Save changes' : 'Create question'}
        </button>
        {detail && (
          <>
            <button className="btn2" type="button" onClick={onNew}>
              Add another question
            </button>
            {detail.published && (
              <Link className="btn2" to={`/problems/${detail.slug}`}>
                Open it
              </Link>
            )}
          </>
        )}
        <button className="btn2" type="button" onClick={onCancel}>
          {detail ? 'Back to the list' : 'Cancel'}
        </button>
      </div>
    </form>
  );
}
