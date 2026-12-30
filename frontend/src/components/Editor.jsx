import { Suspense, lazy } from 'react';
import { useMedia } from '../hooks/useMedia';
import Skeleton from './Skeleton';

const TouchEditor = lazy(() => import('./TouchEditor'));
// The app only needs the editor for touch, so the big one is not even part of it.
const CodeEditor = import.meta.env.VITE_APP ? TouchEditor : lazy(() => import('./CodeEditor'));

export const useTouch = () => useMedia('(pointer: coarse)');

export default function Editor(props) {
  const Best = useTouch() ? TouchEditor : CodeEditor;
  return (
    <Suspense fallback={<Skeleton rows={6} label="Loading the editor" />}>
      <Best key={props.language} {...props} />
    </Suspense>
  );
}
