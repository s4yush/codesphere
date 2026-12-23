import { useMemo } from 'react';
import { useUI } from '../context/UIContext';
import { highlight } from '../utils/highlight';
import { Icon } from './Icons';

export default function CodeBlock({ code, language }) {
  const { toast } = useUI();
  const coloured = useMemo(() => highlight(code, language), [code, language]);
  const copy = () =>
    navigator.clipboard
      .writeText(code)
      .then(() => toast('Copied'))
      .catch(() => toast('Your browser did not allow copying.', 'bad'));
  return (
    <div className="codebox">
      <pre>{coloured}</pre>
      <button type="button" className="icon-btn" aria-label="Copy the code" title="Copy" onClick={copy}>
        <Icon name="copy" />
      </button>
    </div>
  );
}
