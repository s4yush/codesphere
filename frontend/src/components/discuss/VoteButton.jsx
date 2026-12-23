import { useEffect, useState } from 'react';
import { Icon } from '../Icons';

// send(on) saves the vote and returns the new count.
export default function VoteButton({ votes, voted, send, onError }) {
  const [state, setState] = useState({ votes, voted });
  const [busy, setBusy] = useState(false);
  useEffect(() => setState({ votes, voted }), [votes, voted]);

  const toggle = async () => {
    const before = state;
    const on = !before.voted;
    setBusy(true);
    setState({ votes: before.votes + (on ? 1 : -1), voted: on });
    try {
      setState(await send(on));
    } catch (e) {
      setState(before);
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className={`vote${state.voted ? ' on' : ''}`} aria-pressed={state.voted} aria-label={`Vote, ${state.votes} so far`} disabled={busy} onClick={toggle}>
      <Icon name="up" />
      {state.votes}
    </button>
  );
}
