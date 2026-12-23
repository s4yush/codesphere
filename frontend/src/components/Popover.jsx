import { useEffect, useRef, useState } from 'react';

// A button that opens a small panel. children(close) draws what is inside.
export default function Popover({ label, button, className = 'icon-btn', side = '', wide = false, children }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => !box.current.contains(event.target) && setOpen(false);
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      box.current.querySelector('button').focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="pop" ref={box}>
      <button type="button" className={className} aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        {button}
      </button>
      {open && <div className={`popbox ${side}${wide ? ' wide' : ''}`}>{children(() => setOpen(false))}</div>}
    </div>
  );
}
