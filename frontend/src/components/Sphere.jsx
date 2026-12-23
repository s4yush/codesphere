import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { currentTheme, subscribeTheme } from '../hooks/useTheme';

const GLYPHS = '{ } ( ) [ ] < > ; = + * / % & | ! ? : 0 1 if for int def fn let'.split(' ');
const COUNT = 330;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const point = (i, total) => {
  const y = 1 - (2 * (i + 0.5)) / total;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(i * GOLDEN) * r, y, Math.sin(i * GOLDEN) * r];
};

const colours = () => {
  const style = getComputedStyle(document.documentElement);
  const get = (name) => style.getPropertyValue(name).trim();
  return { glyph: get('--accent'), solved: get('--ok'), tried: get('--warn'), open: get('--text'), light: currentTheme() === 'light' };
};

const NONE = [];

// A globe made of code. Every problem is a light on it: green once it is solved.
// Drag to turn it, click a light to open the problem.
export default function Sphere({ problems = NONE, label }) {
  const canvas = useRef(null);
  const navigate = useNavigate();
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = canvas.current;
    const g = el.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const text = Array.from({ length: COUNT }, (_, i) => ({ at: point(i, COUNT), glyph: GLYPHS[(i * 7) % GLYPHS.length] }));
    const nodes = problems.map((p, i) => ({ at: point(i, Math.max(problems.length, 1)), problem: p, x: 0, y: 0, z: 0 }));
    const few = Math.max(1, 2.3 - problems.length / 20);
    let colour = colours();
    let width = 0;
    let height = 0;
    let turn = 0.6;
    let tilt = -0.32;
    let speed = still ? 0 : 0.0032;
    let frame = 0;
    let visible = true;
    let drag = null;
    let near = null;

    const place = ([x, y, z], radius) => {
      const x1 = x * Math.cos(turn) + z * Math.sin(turn);
      const z1 = z * Math.cos(turn) - x * Math.sin(turn);
      const y1 = y * Math.cos(tilt) - z1 * Math.sin(tilt);
      const z2 = z1 * Math.cos(tilt) + y * Math.sin(tilt);
      const scale = 1 / (1.5 - z2 * 0.34);
      return [width / 2 + x1 * radius * scale * 1.4, height / 2 + y1 * radius * scale * 1.4, z2];
    };

    const draw = () => {
      const radius = Math.min(width, height) * 0.4;
      g.clearRect(0, 0, width, height);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = colour.glyph;
      for (const { at, glyph } of text) {
        const [x, y, z] = place(at, radius);
        const depth = (z + 1) / 2;
        g.globalAlpha = (colour.light ? 0.14 : 0.07) + depth * depth * (colour.light ? 0.6 : 0.62);
        g.font = `${(radius * (0.05 + depth * 0.05)).toFixed(1)}px "Geist Mono Variable", ui-monospace, monospace`;
        g.fillText(glyph, x, y);
      }
      for (const node of nodes) {
        [node.x, node.y, node.z] = place(node.at, radius * 1.03);
        const { solved, attempted } = node.problem;
        const depth = (node.z + 1) / 2;
        const size = Math.max(2.2, radius * 0.021) * few * (0.55 + depth * 0.6) * (node === near ? 1.6 : 1);
        g.fillStyle = solved ? colour.solved : attempted ? colour.tried : colour.open;
        g.globalAlpha = 0.15 + depth * 0.85;
        g.shadowColor = g.fillStyle;
        g.shadowBlur = solved && !colour.light ? size * 5 : 0;
        g.beginPath();
        g.arc(node.x, node.y, size, 0, 7);
        g.fill();
        g.shadowBlur = 0;
        g.globalAlpha *= 0.3;
        g.strokeStyle = g.fillStyle;
        g.beginPath();
        g.arc(node.x, node.y, size * 2.3, 0, 7);
        g.stroke();
      }
      g.globalAlpha = 1;
    };

    const loop = () => {
      frame = 0;
      if (!drag && !near) turn += speed;
      draw();
      if (visible && !still) frame = requestAnimationFrame(loop);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(loop);
    };

    const size = new ResizeObserver(() => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      width = el.clientWidth;
      height = el.clientHeight;
      el.width = width * ratio;
      el.height = height * ratio;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      wake();
    });
    size.observe(el);
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    seen.observe(el);

    const position = (event) => {
      const box = el.getBoundingClientRect();
      return [event.clientX - box.left, event.clientY - box.top];
    };
    const move = (event) => {
      const [x, y] = position(event);
      if (drag) {
        turn += (x - drag.x) * 0.006;
        tilt = Math.max(-1.2, Math.min(1.2, tilt + (y - drag.y) * 0.006));
        drag = { x, y, moved: drag.moved + Math.abs(x - drag.x) + Math.abs(y - drag.y) };
        wake();
        return;
      }
      const found = nodes.filter((n) => n.z > -0.1 && Math.hypot(n.x - x, n.y - y) < 16).sort((a, b) => b.z - a.z)[0] || null;
      if (found === near) return;
      near = found;
      el.style.cursor = near ? 'pointer' : 'grab';
      setHover(near && { x: near.x, y: near.y, problem: near.problem });
      wake();
    };
    const down = (event) => {
      const [x, y] = position(event);
      move(event);
      drag = { x, y, moved: 0 };
      el.setPointerCapture(event.pointerId);
    };
    const up = () => {
      if (drag && drag.moved < 5 && near) navigate(`/problems/${near.problem.slug}`);
      drag = null;
    };
    const leave = () => {
      near = null;
      drag = null;
      setHover(null);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', leave);
    const theme = subscribeTheme(() => {
      colour = colours();
      wake();
    });
    document.fonts?.load('16px "Geist Mono Variable"').then(wake);

    return () => {
      cancelAnimationFrame(frame);
      speed = 0;
      visible = false;
      size.disconnect();
      seen.disconnect();
      theme();
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointerleave', leave);
    };
  }, [problems, navigate]);

  return (
    <div className="sphere">
      <canvas ref={canvas} role="img" aria-label={label} />
      {hover && (
        <div className="tip" style={{ left: hover.x, top: hover.y }}>
          <b>{hover.problem.title}</b>
          {hover.problem.solved ? 'Solved' : hover.problem.attempted ? 'Attempted' : 'Not solved yet'}
        </div>
      )}
    </div>
  );
}
