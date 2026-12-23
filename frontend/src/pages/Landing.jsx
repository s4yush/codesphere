import { Link, Navigate } from 'react-router-dom';
import Loader from '../components/Loader';
import PublicShell from '../components/PublicShell';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../hooks/useMeta';

const POINTS = [
  ['Three areas', 'DSA, Language and Problem Solving, each with its own set of questions.'],
  ['Seven languages', 'Write C, C++, Java, Python, JavaScript, Go or Rust in an in-browser editor.'],
  ['Clear verdicts', 'Every submission is checked against all test cases. If it fails, you see which test and why.']
];

export default function Landing() {
  const { user, loading } = useAuth();
  useMeta('CodeSphere', 'Practice DSA, language and problem-solving questions in C, C++, Java and Python. Your code runs in a secure sandbox and is checked against every test case.');
  if (loading) return <Loader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <PublicShell wide>
      <section className="landing">
        <h1>Practice coding problems and see your result in seconds.</h1>
        <p>Solve DSA, language and problem-solving questions in C, C++, Java or Python. Your code runs in an isolated sandbox and is checked against every test case.</p>
        <div className="cta">
          <Link className="btn2 primary big" to="/register">
            Create your account
          </Link>
          <span className="note">
            Already have an account? <Link to="/login">Log in</Link>
          </span>
        </div>
        <ul className="points">
          {POINTS.map(([title, text]) => (
            <li key={title} className="glass">
              <h2>{title}</h2>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>
    </PublicShell>
  );
}
