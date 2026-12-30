import { useEffect, useState } from 'react';
import PublicShell from '../components/PublicShell';
import { useMeta } from '../hooks/useMeta';

const APK = '/download/codesphere.apk';

export default function GetApp() {
  useMeta('Get the app', 'CodeSphere on your phone, for Android and iPhone.');
  // Whoever runs the site puts the file there. Without it the button would lead nowhere.
  const [size, setSize] = useState(undefined);
  useEffect(() => {
    fetch(APK, { method: 'HEAD' })
      .then((res) => setSize(res.ok && !res.headers.get('Content-Type')?.includes('html') ? Number(res.headers.get('Content-Length')) : 0))
      .catch(() => setSize(0));
  }, []);

  return (
    <PublicShell>
      <article className="glass page">
        <header className="pg">
          <h1>CodeSphere on your phone</h1>
          <p className="meta">The same account, problems and progress as on this website.</p>
        </header>
        <div className="pb">
          <section>
            <h2>Android</h2>
            {size > 0 && (
              <>
                <p className="actions">
                  <a className="btn2 primary big" href={APK} download>
                    Download the app ({(size / 1e6).toFixed(1)} MB)
                  </a>
                </p>
                <ul>
                  <li>It needs Android 8 or newer.</li>
                  <li>Open the downloaded file. Android asks once whether your browser may install apps. Allow it.</li>
                  <li>The app does not update itself. Download it here again for a new version.</li>
                </ul>
              </>
            )}
            {size === 0 && <p>The app cannot be downloaded here yet. Open this website in Chrome, then choose Add to Home screen in the menu.</p>}
          </section>
          <section>
            <h2>iPhone and iPad</h2>
            <ul>
              <li>Open this website in Safari.</li>
              <li>Touch Share, then Add to Home Screen.</li>
              <li>CodeSphere now has its own icon and opens without the bars of the browser.</li>
            </ul>
          </section>
        </div>
      </article>
    </PublicShell>
  );
}
