import { useState } from 'react';
import RichText from '../RichText';

export default function PostEditor({ value, onChange, rows = 6, maxLength, label, placeholder, autoFocus = false }) {
  const [wanted, setPreview] = useState(false);
  const preview = wanted && Boolean(value.trim());
  return (
    <div className="post">
      <div className="subtabs" role="tablist" aria-label={label}>
        <button type="button" role="tab" aria-selected={!preview} className={preview ? undefined : 'on'} onClick={() => setPreview(false)}>
          Write
        </button>
        <button type="button" role="tab" aria-selected={preview} className={preview ? 'on' : undefined} disabled={!value.trim()} onClick={() => setPreview(true)}>
          Preview
        </button>
        <span className="hint">
          Put <code>```</code> on the line before and after code.
        </span>
      </div>
      {preview ? (
        <div className="out">
          <RichText text={value} />
        </div>
      ) : (
        <textarea className="field" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} maxLength={maxLength} aria-label={label} placeholder={placeholder} required autoFocus={autoFocus} />
      )}
    </div>
  );
}
