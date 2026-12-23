import { useMeta } from '../hooks/useMeta';
import { useEffect } from 'react';
import PublicShell from '../components/PublicShell';
import { LEGAL } from './legalContent';

export default function LegalPage({ kind }) {
  useMeta(LEGAL[kind].title, LEGAL[kind].title === 'Privacy Policy' ? 'How CodeSphere collects, uses and protects your data.' : 'The rules for using CodeSphere.');
  const doc = LEGAL[kind];

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [kind]);

  const jump = (index) => document.getElementById(`s${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <PublicShell wide>
      <article className="glass page">
        <header className="pg">
          <h1>{doc.title}</h1>
          <p className="meta">Last updated {doc.updated}</p>
        </header>
        <div className="pgrid">
          <nav className="toc" aria-label="Sections">
            {doc.sections.map(([heading], i) => (
              <button key={heading} type="button" onClick={() => jump(i + 1)}>
                <span>{i + 1}</span>
                {heading}
              </button>
            ))}
          </nav>
          <div className="pb">
            {doc.sections.map(([heading, body], i) => (
              <section key={heading}>
                <h2 id={`s${i + 1}`}>
                  <span>{i + 1}</span>
                  {heading}
                </h2>
                {body.length > 1 ? (
                  <ul>
                    {body.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : (
                  <p>{body[0]}</p>
                )}
              </section>
            ))}
          </div>
        </div>
      </article>
    </PublicShell>
  );
}
