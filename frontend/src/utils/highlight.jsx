const WORDS = new Set(
  (
    'and as assert async await auto bool boolean break byte case catch char class const constexpr continue crate def default defer del delete do double elif else enum except export extends extern false False final finally fn float for from fun func function go goto if impl implements import in include instanceof int interface is lambda let long loop map match mod mut namespace new nil None not null nullptr or package pass pub private protected public raise range ref return self short signed sizeof static string String struct super switch template this throw throws trait True true try type typedef typename undefined union unsigned use using var vector virtual void where while with yield'
  ).split(' ')
);

const PLAIN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(\d[\w.]*)\b|([A-Za-z_]\w*)/g;
const HASH = /(#[^\n]*)|("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(\d[\w.]*)\b|([A-Za-z_]\w*)/g;

// Colours code for reading. The language is optional: without it, Python is told apart by its comments and colons.
export function highlight(code, language = '') {
  const python = language ? language === 'python' : /^\s*(def |import \w+$|from \w+ import|print\(|if .*:$|for .*:$|while .*:$)/m.test(code) && !/[;{]\s*$/m.test(code);
  const out = [];
  let end = 0;
  for (const match of code.matchAll(python ? HASH : PLAIN)) {
    const [text, comment, string, number, word] = match;
    const call = word && code[match.index + text.length] === '(';
    const kind = comment ? 'k4' : string ? 'k2' : number ? 'k3' : WORDS.has(word) ? 'k1' : call ? 'k5' : '';
    if (!kind) continue;
    if (match.index > end) out.push(code.slice(end, match.index));
    out.push(
      <span key={match.index} className={kind}>
        {text}
      </span>
    );
    end = match.index + text.length;
  }
  out.push(code.slice(end));
  return out;
}
