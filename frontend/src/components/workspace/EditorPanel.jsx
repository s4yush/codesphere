import { useMemo } from 'react';
import { timeAgo } from '../../utils/format';
import { loadVersions } from '../../utils/versions';
import Editor, { useTouch } from '../Editor';
import { Icon } from '../Icons';
import LanguageSelect from '../LanguageSelect';
import Popover from '../Popover';

const KEYS = [
  ['Run', "'"],
  ['Submit', 'Enter'],
  ['Search the site', 'K'],
  ['Comment a line', '/'],
  ['Find in code', 'F']
];
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

function Versions({ draft, languages, onUse }) {
  const versions = useMemo(() => loadVersions(draft), [draft]);
  const name = (id) => languages.find((l) => l.id === id)?.name || id;
  return (
    <>
      <h3>Earlier versions</h3>
      <p className="note small">Every time you run or submit, a copy of your code stays on this device.</p>
      {versions.length === 0 ? (
        <p className="empty">Nothing here yet.</p>
      ) : (
        <div className="versions">
          {versions.map((v) => (
            <button key={v.at} type="button" className="item" onClick={() => onUse(v.language, v.code)}>
              <Icon name={v.kind === 'submit' ? 'check' : 'run'} />
              <span>
                {v.kind === 'submit' ? 'Submitted' : 'Run'}, {name(v.language)}
              </span>
              <small className="end">{timeAgo(v.at)}</small>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export default function EditorPanel({ draft, languages, language, onLanguage, code, onCode, onReset, onUse, prefs, onPrefs, big, onBig, onKeyDownCapture }) {
  const touch = useTouch();
  return (
    <section className="work" onKeyDownCapture={onKeyDownCapture}>
      <div className="whead">
        <LanguageSelect languages={languages} value={language} onChange={onLanguage} />
        <span className="tools">
          <Popover label="Earlier versions" button={<Icon name="history" />} wide>
            {(close) => (
              <Versions
                draft={draft}
                languages={languages}
                onUse={(nextLanguage, nextCode) => {
                  close();
                  onUse(nextLanguage, nextCode);
                }}
              />
            )}
          </Popover>
          <button type="button" className="icon-btn" aria-label="Go back to the starting code" title="Go back to the starting code" onClick={onReset}>
            <Icon name="reset" />
          </button>
          <Popover label="Editor settings" button={<Icon name="gear" />} wide>
            {() => (
              <>
                <div className="setrow">
                  <span id="set-size">Text size</span>
                  <select className="field select" aria-labelledby="set-size" value={prefs.fontSize} onChange={(e) => onPrefs({ fontSize: Number(e.target.value) })}>
                    {[12, 13, 14, 15, 16, 18, 20].map((n) => (
                      <option key={n} value={n}>
                        {n} px
                      </option>
                    ))}
                  </select>
                </div>
                <div className="setrow">
                  <span id="set-tab">Tab width</span>
                  <select className="field select" aria-labelledby="set-tab" value={prefs.tabSize} onChange={(e) => onPrefs({ tabSize: Number(e.target.value) })}>
                    <option value={2}>2 spaces</option>
                    <option value={4}>4 spaces</option>
                  </select>
                </div>
                {[
                  ['wrap', 'Wrap long lines'],
                  ...(touch ? [] : [['minimap', 'Show the code map']]),
                  ['suggest', 'Suggest words while typing']
                ].map(([key, name]) => (
                  <label key={key} className="chk">
                    <input type="checkbox" checked={prefs[key]} onChange={(e) => onPrefs({ [key]: e.target.checked })} />
                    {name}
                  </label>
                ))}
                {!touch && (
                  <>
                    <h3>Shortcuts</h3>
                    <dl className="keys">
                      {KEYS.map(([name, key]) => (
                        <div key={name}>
                          <dt>{name}</dt>
                          <dd>
                            <kbd>{mod}</kbd> <kbd>{key}</kbd>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
              </>
            )}
          </Popover>
          {onBig && (
            <button type="button" className="icon-btn" aria-label={big ? 'Leave full screen' : 'Full screen editor'} title={big ? 'Leave full screen' : 'Full screen editor'} onClick={onBig}>
              <Icon name={big ? 'shrink' : 'expand'} />
            </button>
          )}
        </span>
      </div>
      <div className="wcode">
        <Editor language={language} value={code} onChange={onCode} prefs={prefs} />
      </div>
    </section>
  );
}
