import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';

const SIDE = 256;
const MAX_ZOOM = 4;
const ARROWS = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };

// Lets people move and zoom a picture. The canvas is exactly the photo that gets saved.
export default function PhotoDialog({ picture, onClose }) {
  const { update } = useAuth();
  const { toast } = useUI();
  const box = useRef(null);
  const canvas = useRef(null);
  const drag = useRef(null);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // x and y are how far the middle of the picture is from the middle of the photo. The photo always stays filled.
  const change = useCallback(
    (next) =>
      setView((old) => {
        const view = { ...old, ...next(old) };
        const scale = (SIDE / Math.min(picture.width, picture.height)) * view.zoom;
        const keep = (value, length) => {
          const room = (length * scale - SIDE) / 2;
          return Math.max(-room, Math.min(room, value));
        };
        return { zoom: view.zoom, x: keep(view.x, picture.width), y: keep(view.y, picture.height) };
      }),
    [picture]
  );
  const zoomTo = useCallback((zoom) => change((v) => ({ zoom, x: (v.x * zoom) / v.zoom, y: (v.y * zoom) / v.zoom })), [change]);

  useEffect(() => box.current.showModal(), []);

  useEffect(() => {
    const pen = canvas.current.getContext('2d');
    const scale = (SIDE / Math.min(picture.width, picture.height)) * view.zoom;
    const width = picture.width * scale;
    const height = picture.height * scale;
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, SIDE, SIDE);
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(picture, (SIDE - width) / 2 + view.x, (SIDE - height) / 2 + view.y, width, height);
  }, [picture, view]);

  const onPointerMove = (event) => {
    if (!drag.current) return;
    const { x, y } = drag.current;
    drag.current = { x: event.clientX, y: event.clientY };
    const ratio = SIDE / event.currentTarget.clientWidth;
    change((v) => ({ x: v.x + (event.clientX - x) * ratio, y: v.y + (event.clientY - y) * ratio }));
  };

  const onKeyDown = (event) => {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    change((v) => ({ x: v.x + step[0], y: v.y + step[1] }));
  };

  const save = async () => {
    setError('');
    setBusy(true);
    try {
      update(await api.savePhoto(canvas.current.toDataURL('image/jpeg', 0.92).split(',')[1]));
      toast('Your new photo is saved');
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <dialog ref={box} className="ask crop" aria-labelledby="crop-title" onClose={onClose}>
      <h2 id="crop-title">Adjust your photo</h2>
      <p className="note small">Drag the picture to move it.</p>
      <canvas
        ref={canvas}
        width={SIDE}
        height={SIDE}
        tabIndex={0}
        role="img"
        aria-label="Your photo. Move it with the arrow keys."
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={onPointerMove}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={onKeyDown}
      />
      <label className="zoom">
        Zoom
        <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom} onChange={(e) => zoomTo(Number(e.target.value))} />
      </label>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="btn2" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="btn2 primary" type="button" onClick={save} disabled={busy}>
          {busy ? 'Saving...' : 'Save photo'}
        </button>
      </div>
    </dialog>
  );
}
