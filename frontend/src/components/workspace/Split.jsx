import { useRef, useState } from 'react';
import { read, write } from '../../utils/storage';

const clamp = (n) => Math.max(18, Math.min(82, n));

// Two panels with a bar between them that can be dragged or moved with the arrow keys.
// only="a" or "b" shows one of them alone. The other stays mounted, so nothing in it is lost.
export default function Split({ name, start, column = false, only = '', label, a, b }) {
  const box = useRef(null);
  const [size, setSize] = useState(() => clamp(Number(read(`cs_split:${name}`, start)) || start));

  const change = (next) => {
    setSize(clamp(next));
    write(`cs_split:${name}`, clamp(next));
  };
  const drag = (event) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const area = box.current.getBoundingClientRect();
    change(column ? ((event.clientY - area.top) / area.height) * 100 : ((event.clientX - area.left) / area.width) * 100);
  };
  const onKeyDown = (event) => {
    const step = { ArrowLeft: -3, ArrowUp: -3, ArrowRight: 3, ArrowDown: 3 }[event.key];
    if (!step) return;
    event.preventDefault();
    change(size + step);
  };

  return (
    <div className={`split${column ? ' column' : ''}`} ref={box}>
      <div className="pane" hidden={only === 'b'} style={{ flex: only ? '1 1 0' : `${size} 1 0` }}>
        {a}
      </div>
      {!only && (
        <div
          className="grip"
          role="separator"
          tabIndex={0}
          aria-label={label}
          aria-orientation={column ? 'horizontal' : 'vertical'}
          aria-valuenow={Math.round(size)}
          aria-valuemin={18}
          aria-valuemax={82}
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={drag}
          onDoubleClick={() => change(start)}
          onKeyDown={onKeyDown}
        />
      )}
      <div className="pane" hidden={only === 'a'} style={{ flex: only ? '1 1 0' : `${100 - size} 1 0` }}>
        {b}
      </div>
    </div>
  );
}
