import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import CommandPalette from '../components/CommandPalette';
import { Icon } from '../components/Icons';

const UIContext = createContext(null);

function Ask({ question, onAnswer }) {
  const box = useRef(null);
  useEffect(() => box.current.showModal(), []);
  return (
    <dialog
      ref={box}
      className="ask"
      aria-labelledby="ask-title"
      onCancel={(event) => {
        event.preventDefault();
        onAnswer(false);
      }}
    >
      <h2 id="ask-title">{question.title}</h2>
      {question.text && <p className="note">{question.text}</p>}
      <div className="actions">
        <button className="btn2" type="button" onClick={() => onAnswer(false)}>
          Cancel
        </button>
        <button className={`btn2 ${question.danger ? 'danger' : 'primary'}`} type="button" onClick={() => onAnswer(true)}>
          {question.action}
        </button>
      </div>
    </dialog>
  );
}

export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [question, setQuestion] = useState(null);
  const [palette, setPalette] = useState(false);

  const toast = useCallback((text, kind = 'ok') => {
    const id = Math.random();
    setToasts((list) => [...list.slice(-2), { id, text, kind }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4200);
  }, []);

  // ask({ title, text, action, danger }) answers true or false.
  const ask = useCallback((details) => new Promise((resolve) => setQuestion({ ...details, resolve })), []);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        event.stopPropagation();
        setPalette((open) => !open);
      }
    };
    // Capture, so the shortcut also works inside the code editor.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const value = useMemo(() => ({ toast, ask, openPalette: () => setPalette(true) }), [toast, ask]);

  return (
    <UIContext.Provider value={value}>
      {children}
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
      {question && (
        <Ask
          question={question}
          onAnswer={(answer) => {
            setQuestion(null);
            question.resolve(answer);
          }}
        />
      )}
      <div className="toasts" role="status">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            <Icon name={t.kind === 'bad' ? 'alert' : 'check'} />
            {t.text}
          </div>
        ))}
      </div>
    </UIContext.Provider>
  );
}

export const useUI = () => useContext(UIContext);
