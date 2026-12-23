import { Logo } from './Graphics';

export default function Loader() {
  return (
    <div id="ld" role="status" aria-label="Loading">
      <Logo size={84} />
      <b>CodeSphere</b>
      <div className="lbar">
        <i />
      </div>
    </div>
  );
}
