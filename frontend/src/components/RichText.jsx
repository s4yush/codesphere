import { Fragment } from 'react';
import CodeBlock from './CodeBlock';

const INLINE = /(`[^`\n]+`|\*\*[^\s*](?:[^*\n]*[^\s*])?\*\*|https?:\/\/[^\s<>"'`]+)/g;

function inline(text) {
  return text.split(INLINE).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    if (part[0] === '`') return <code key={i}>{part.slice(1, -1)}</code>;
    if (part[0] === '*') return <b key={i}>{part.slice(2, -2)}</b>;
    // A full stop or bracket right after a link belongs to the sentence, not to the address.
    const link = part.replace(/[.,;:!?)\]}]+$/, '');
    return (
      <Fragment key={i}>
        <a href={link} target="_blank" rel="nofollow ugc noopener noreferrer">
          {link}
        </a>
        {part.slice(link.length)}
      </Fragment>
    );
  });
}

// Text people wrote: ``` around code blocks, `code`, **bold** and links. Everything else is shown as typed.
export default function RichText({ text }) {
  const blocks = [];
  let lines = [];
  let code = false;
  let language = '';
  const close = () => {
    const content = code ? lines.join('\n') : lines.join('\n').replace(/^\n+|\s+$/g, '');
    if (content) blocks.push({ code, content, language });
    lines = [];
  };
  text.split('\n').forEach((line) => {
    if (line.trimStart().startsWith('```')) {
      close();
      code = !code;
      language = line.trim().slice(3).toLowerCase();
    } else {
      lines.push(line);
    }
  });
  close();

  return (
    <div className="rich">
      {blocks.map((block, i) => (block.code ? <CodeBlock key={i} code={block.content} language={block.language} /> : <p key={i}>{inline(block.content)}</p>))}
    </div>
  );
}
