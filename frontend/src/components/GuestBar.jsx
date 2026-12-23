import { Link, useLocation } from 'react-router-dom';

export default function GuestBar({ text }) {
  const { pathname, search } = useLocation();
  const state = { from: pathname + search };
  return (
    <div className="guestbar">
      <p>{text}</p>
      <Link className="btn2 slim" to="/login" state={state}>
        Log in
      </Link>
      <Link className="btn2 slim primary" to="/register" state={state}>
        Sign up
      </Link>
    </div>
  );
}
