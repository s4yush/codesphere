import { VERDICTS } from '../utils/format';

function Block({ label, text }) {
  return (
    <div className="blk">
      <small>{label}</small>
      <pre>{text || '(empty)'}</pre>
    </div>
  );
}

function Badge({ verdict }) {
  return <span className={`vd ${verdict === 'accepted' ? 'ok' : 'bad'}`}>{VERDICTS[verdict] || verdict}</span>;
}

export default function OutputPanel({ result, loading, error, idle }) {
  if (loading) {
    return (
      <div className="out" role="status">
        <p className="empty">Running your code...</p>
        <div className="lbar wide">
          <i />
        </div>
      </div>
    );
  }
  if (error) return <div className="out"><p className="err" role="alert">{error}</p></div>;
  if (!result) return <div className="out"><p className="empty">{idle}</p></div>;

  if (result.mode === 'custom') {
    const { custom } = result;
    return (
      <div className="out">
        <div className="oh">
          <Badge verdict={custom.verdict === 'accepted' ? 'accepted' : custom.verdict} />
          <span>{custom.runtimeMs} ms</span>
        </div>
        {custom.stdout !== '' && <Block label="Output" text={custom.stdout} />}
        {custom.stderr !== '' && <Block label="Error" text={custom.stderr} />}
        {custom.stdout === '' && custom.stderr === '' && <p className="empty">The program printed nothing.</p>}
      </div>
    );
  }

  const { report } = result;
  return (
    <div className="out">
      <div className="oh">
        <Badge verdict={report.verdict} />
        <span>
          {report.passed} / {report.total} passed
        </span>
        <span>{report.runtimeMs} ms</span>
      </div>
      {report.error && <Block label={report.verdict === 'compile_error' ? 'Compiler output' : 'Details'} text={report.error} />}
      <div className="cases">
        {report.cases.map((c) => (
          <details key={c.index} open={!c.hidden && c.verdict !== 'accepted'}>
            <summary>
              <span>Test {c.index}{c.hidden ? ' (hidden)' : ''}</span>
              <Badge verdict={c.verdict} />
            </summary>
            {!c.hidden && (
              <div className="trio">
                <Block label="Input" text={c.input} />
                <Block label="Expected" text={c.expected} />
                <Block label="Your output" text={c.actual} />
                {c.stderr && <Block label="Error" text={c.stderr} />}
              </div>
            )}
          </details>
        ))}
      </div>
    </div>
  );
}
