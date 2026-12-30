import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { useUI } from '../context/UIContext';

const REASONS = [
  ['spam', 'Spam or advertising'],
  ['abuse', 'Insults, threats or hate'],
  ['sexual', 'Sexual content'],
  ['illegal', 'Illegal, or private information about someone'],
  ['other', 'Something else']
];

function ReportDialog({ what, target, onClose }) {
  const box = useRef(null);
  const { toast } = useUI();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => box.current.showModal(), []);

  const send = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.report({ ...target, reason, note });
      toast('Thank you. An administrator will look at it.');
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <dialog ref={box} className="ask" aria-labelledby="report-title" onClose={onClose}>
      <form className="reportform" onSubmit={send}>
        <h2 id="report-title">Report {what}</h2>
        {REASONS.map(([key, name]) => (
          <label key={key} className="chk">
            <input type="radio" name="reason" value={key} checked={reason === key} onChange={() => setReason(key)} required />
            {name}
          </label>
        ))}
        <label className="fl2">
          Details, if you like
          <textarea className="field" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button type="button" className="btn2" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn2 primary" disabled={busy}>
            {busy ? 'Sending' : 'Send report'}
          </button>
        </div>
      </form>
    </dialog>
  );
}

// Report and block, for everything that someone else wrote. target is what the server is told about.
export default function Moderation({ what, target, author, buttons = false, onBlocked }) {
  const { ask, toast } = useUI();
  const [reporting, setReporting] = useState(false);
  const style = buttons ? 'btn2 slim' : 'linkbtn';

  const block = async () => {
    if (!(await ask({ title: `Block ${author}?`, text: 'You no longer see their discussions and comments. You can undo this in Settings.', action: 'Block', danger: true }))) return;
    try {
      await api.block(author, true);
      toast(`${author} is blocked`);
      onBlocked?.();
    } catch (e) {
      toast(e.message, 'bad');
    }
  };

  return (
    <>
      <button type="button" className={style} onClick={() => setReporting(true)}>
        Report
      </button>
      <button type="button" className={style} onClick={block}>
        Block
      </button>
      {reporting && <ReportDialog what={what} target={target} onClose={() => setReporting(false)} />}
    </>
  );
}
