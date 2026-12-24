import { useRef, useState } from 'react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import Avatar from '../Avatar';
import { Icon } from '../Icons';
import PhotoDialog from './PhotoDialog';

const MAX_MB = 20;

// The photo with its buttons. The children are the text between the two.
export default function PhotoPicker({ children }) {
  const { user, update } = useAuth();
  const { toast, ask } = useUI();
  const file = useRef(null);
  const [picture, setPicture] = useState(null);
  const choose = () => file.current.click();

  const open = async (event) => {
    const chosen = event.target.files[0];
    // Emptied, so the same file can be chosen again.
    event.target.value = '';
    if (!chosen) return;
    if (chosen.size > MAX_MB * 1024 * 1024) {
      toast(`Choose a picture smaller than ${MAX_MB} MB.`, 'bad');
      return;
    }
    try {
      setPicture(await createImageBitmap(chosen, { imageOrientation: 'from-image' }));
    } catch {
      toast('This file could not be opened. Choose a JPG, PNG or WebP picture.', 'bad');
    }
  };

  const remove = async () => {
    if (!(await ask({ title: 'Remove your photo?', text: 'Your initials are shown instead.', action: 'Remove', danger: true }))) return;
    try {
      update(await api.removePhoto());
      toast('Your photo is removed');
    } catch (e) {
      toast(e.message, 'bad');
    }
  };

  return (
    <div className="me">
      <button type="button" className="photobtn" onClick={choose} aria-label={user.avatar ? 'Change photo' : 'Add a photo'}>
        <Avatar name={user.username} photo={user.avatar} size="lg" />
        <span>
          <Icon name="camera" />
        </span>
      </button>
      <div>
        {children}
        <div className="actions">
          <button type="button" className="btn2 slim" onClick={choose}>
            {user.avatar ? 'Change photo' : 'Upload photo'}
          </button>
          {user.avatar && (
            <button type="button" className="btn2 slim" onClick={remove}>
              Remove
            </button>
          )}
        </div>
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={open} />
      {picture && <PhotoDialog picture={picture} onClose={() => setPicture(null)} />}
    </div>
  );
}
