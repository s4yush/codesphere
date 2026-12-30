import { APP } from '#native';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../api/client';
import { Icon } from '../components/Icons';
import Loader from '../components/Loader';
import PublicShell from '../components/PublicShell';
import Sphere from '../components/Sphere';
import { useAuth } from '../context/AuthContext';
import { useMeta } from '../hooks/useMeta';
import { capitalize } from '../utils/format';
import { highlight } from '../utils/highlight';

const SAMPLES = {
  Python: [
    'python',
    `def valid(text):
    pairs = {')': '(', ']': '[', '}': '{'}
    stack = []
    for ch in text:
        if ch in pairs:
            if not stack or stack.pop() != pairs[ch]:
                return False
        else:
            stack.append(ch)
    return not stack

print(str(valid(input())).lower())`
  ],
  'C++': [
    'cpp',
    `#include <bits/stdc++.h>
using namespace std;

int main() {
    string text, open;
    cin >> text;
    for (char c : text) {
        size_t at = string(")]}").find(c);
        if (at == string::npos) { open += c; continue; }
        if (open.empty() || open.back() != "([{"[at]) {
            cout << "false"; return 0;
        }
        open.pop_back();
    }
    cout << (open.empty() ? "true" : "false");
}`
  ],
  Go: [
    'go',
    `package main

import "fmt"

func main() {
    var text string
    fmt.Scan(&text)
    pairs := map[rune]rune{')': '(', ']': '[', '}': '{'}
    stack := []rune{}
    for _, c := range text {
        want, closing := pairs[c]
        if !closing {
            stack = append(stack, c)
        } else if n := len(stack); n == 0 || stack[n-1] != want {
            fmt.Print("false")
            return
        } else {
            stack = stack[:n-1]
        }
    }
    fmt.Print(len(stack) == 0)
}`
  ]
};
const CASES = ['()[]{}', '([)]', '{[()]}', '(('];

// A picture of the editor that visitors can press Run in. The tests tick off one after another.
function Demo() {
  const [name, setName] = useState('Python');
  const [passed, setPassed] = useState(0);
  const running = passed < CASES.length;

  useEffect(() => {
    if (!running) return undefined;
    const timer = setTimeout(() => setPassed((n) => n + 1), 480);
    return () => clearTimeout(timer);
  }, [passed, running]);

  return (
    <div className="glass demo" role="group" aria-label="Example of the code editor">
      <div className="demobar">
        <div className="subtabs">
          {Object.keys(SAMPLES).map((key) => (
            <button
              key={key}
              type="button"
              className={key === name ? 'on' : undefined}
              aria-pressed={key === name}
              onClick={() => {
                setName(key);
                setPassed(0);
              }}
            >
              {key}
            </button>
          ))}
        </div>
        <button type="button" className="btn2 slim" disabled={running} onClick={() => setPassed(0)}>
          <Icon name="run" /> Run the example
        </button>
      </div>
      <pre>{highlight(SAMPLES[name][1], SAMPLES[name][0])}</pre>
      <div className="demoout" aria-hidden="true">
        <b className={running ? undefined : 'ok'}>{running ? 'Running' : 'Accepted'}</b>
        {CASES.map((text, i) => (
          <span key={text} className={i < passed ? 'done' : undefined}>
            {i < passed ? <Icon name="tick" /> : <i />}
            <code>{text}</code>
          </span>
        ))}
      </div>
    </div>
  );
}

const FEATURES = [
  ['code', 'A full workspace', 'Resize the panels, go full screen, keep private notes and go back to any earlier version of your code.'],
  ['bolt', 'Results you can use', 'See the exact test that failed, your output next to the expected one, and how your time and memory compare with others.'],
  ['roadmap', 'A roadmap to follow', 'Topics in an order where each one builds on the ones before it.'],
  ['clock', 'Mock tests', 'Random questions against the clock, with hints hidden, like a real interview round.'],
  ['discuss', 'Discussions', 'Ask about a problem, compare solutions and vote for the clearest answer.'],
  ['analytics', 'Your progress', 'A streak, a year of activity, and what you solved per topic and language.']
];

export default function Landing() {
  const { user, loading } = useAuth();
  const [problems, setProblems] = useState(undefined);
  useMeta('CodeSphere', 'Practice coding problems in Python, JavaScript, C, C++, Java, Go and Rust. Your code runs in a secure sandbox and is checked against every test case.');

  useEffect(() => {
    api.problems().then(setProblems).catch(() => null);
  }, []);

  if (loading) return <Loader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <PublicShell wide>
      <section className="first">
        <div>
          <h1>Get good at code, one problem at a time.</h1>
          <p>Write your solution {APP ? 'on your phone' : 'in the browser'}, run it against real test cases and see what went wrong within seconds.</p>
          <div className="actions">
            <Link className="btn2 primary big" to="/register">
              Create a free account
            </Link>
            <Link className="btn2 big" to="/problems">
              Browse the problems
            </Link>
          </div>
          <p className="langs">Python, JavaScript, C, C++, Java, Go and Rust</p>
        </div>
        <Sphere problems={problems} label="Turning globe made of code symbols" />
      </section>

      <section className="show">
        <div>
          <h2>From first line to accepted, on one screen</h2>
          <p>The problem, your code and the results sit side by side. Every submission runs in its own sandbox and is checked against all test cases.</p>
          {problems?.length > 0 && (
            <ul className="lines box">
              {problems.slice(0, 4).map((p) => (
                <li key={p.slug}>
                  <Link to={`/problems/${p.slug}`}>{p.title}</Link>
                  <span className={`tag t-${p.difficulty[0]}`}>{capitalize(p.difficulty)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Demo />
      </section>

      <section className="why">
        <h2>Built for steady practice</h2>
        <ul>
          {FEATURES.map(([icon, title, text]) => (
            <li key={title}>
              <Icon name={icon} />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="glass last">
        <h2>Solve your first problem today.</h2>
        <div className="actions">
          <Link className="btn2 primary big" to="/register">
            Create a free account
          </Link>
          {!APP && (
            <Link className="btn2 big" to="/app">
              Get the phone app
            </Link>
          )}
        </div>
      </section>
    </PublicShell>
  );
}
