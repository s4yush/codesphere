import { toggleTheme, useTheme } from '../hooks/useTheme';
import { Icon } from './Icons';

export default function ThemeButton() {
  const label = useTheme() === 'light' ? 'Use the dark theme' : 'Use the light theme';
  return (
    <button type="button" className="icon-btn" aria-label={label} title={label} onClick={toggleTheme}>
      <Icon name={label.includes('dark') ? 'moon' : 'sun'} />
    </button>
  );
}
