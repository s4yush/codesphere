import { useEffect, useRef, useState } from 'react';

// Counts down from the number of seconds the server reported, so a wrong clock on this device does not matter.
export function useCountdown(seconds, onEnd) {
  const [left, setLeft] = useState(seconds);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    setLeft(seconds);
    if (seconds <= 0) return undefined;
    const deadline = Date.now() + seconds * 1000;
    const timer = setInterval(() => {
      const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(next);
      if (next === 0) {
        clearInterval(timer);
        end.current?.();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [seconds]);

  return left;
}
