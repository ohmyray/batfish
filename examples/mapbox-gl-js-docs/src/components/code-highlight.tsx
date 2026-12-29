import React, { useEffect, useState } from 'react';

const TOKEN_PATTERN =
  /(<!--.*?-->)|(<\/?[a-zA-Z][\w:-]*|\/?>)|("[^"]*"|'[^']*')|(\b(?:const|let|var|function|return|if|else|for|of|new|true|false|null|document|window|requestAnimationFrame)\b)|(\b\d+(?:\.\d+)?\b)/g;

class Token {
  kind: string;
  value: string;

  constructor(kind: string, value: string) {
    this.kind = kind;
    this.value = value;
  }
}

function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  let lastIndex = 0;
  TOKEN_PATTERN.lastIndex = 0;
  let match = TOKEN_PATTERN.exec(line);
  while (match) {
    if (match.index > lastIndex) {
      tokens.push(new Token('plain', line.slice(lastIndex, match.index)));
    }
    const kind = match[1]
      ? 'comment'
      : match[2]
      ? 'tag'
      : match[3]
      ? 'string'
      : match[4]
      ? 'keyword'
      : 'number';
    tokens.push(new Token(kind, match[0]));
    lastIndex = match.index + match[0].length;
    match = TOKEN_PATTERN.exec(line);
  }
  if (lastIndex < line.length) {
    tokens.push(new Token('plain', line.slice(lastIndex)));
  }
  return tokens;
}

export function CodeBlock({ code }: { code: string }) {
  const lines = String(code).replace(/\r\n/g, '\n').split('\n');
  return (
    <pre className="code-pre" aria-label="Example source code">
      <code>
        {lines.map((line, lineIndex) => (
          <span className="code-line" key={lineIndex}>
            <span className="code-line-number" aria-hidden="true">
              {lineIndex + 1}
            </span>
            <span className="code-line-content">
              {tokenizeLine(line).map((token, tokenIndex) => (
                <span
                  key={tokenIndex}
                  className={`code-token code-token--${token.kind}`}
                >
                  {token.value}
                </span>
              ))}
              {lineIndex < lines.length - 1 ? '\n' : ''}
            </span>
          </span>
        ))}
      </code>
    </pre>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = () => {
    const markCopied = () => setCopied(true);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(markCopied, () => {
        fallbackCopy(text);
        markCopied();
      });
      return;
    }
    fallbackCopy(text);
    markCopied();
  };

  return (
    <button type="button" className="ghost-button" onClick={handleCopy}>
      {copied ? 'Copied' : 'Copy code'}
    </button>
  );
}

function fallbackCopy(text: string) {
  if (typeof document === 'undefined') return;
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
  } catch {
    // Ignore browsers that block programmatic copy.
  }
  document.body.removeChild(textarea);
}
