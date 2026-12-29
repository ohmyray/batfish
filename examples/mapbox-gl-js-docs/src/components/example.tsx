import React, { useState } from 'react';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import examplesData from '@israyyo/batfish/data/examples';
import { CodeBlock, CopyButton } from './code-highlight';

interface ExampleMeta {
  title: string;
  description: string;
  path: string;
  slug: string;
  topics: string[];
}

interface ExampleProps {
  html: string;
  iframeSrc: string;
  frontMatter: Record<string, any>;
  location?: { pathname: string };
}

export default function Example({
  html,
  iframeSrc,
  frontMatter,
  location
}: ExampleProps) {
  const [reloadKey, setReloadKey] = useState(0);
  const examples: ExampleMeta[] = examplesData as ExampleMeta[];
  const pathname = location?.pathname || '';
  const slugMatch = pathname.match(/\/example\/([^/]+)\/?$/);
  const slug = slugMatch ? slugMatch[1] : '';
  const currentIndex = examples.findIndex((item) => item.slug === slug);
  const previous = currentIndex > 0 ? examples[currentIndex - 1] : null;
  const next =
    currentIndex >= 0 && currentIndex < examples.length - 1
      ? examples[currentIndex + 1]
      : null;
  const topics: string[] = frontMatter.topics || [];
  const filename = `${slug || 'example'}.html`;

  return (
    <div className="example-page">
      <header className="example-hero">
        <div className="eyebrow">
          Example
          {topics.length > 0 ? ` · ${topics.join(' / ')}` : ''}
        </div>
        <h1>{frontMatter.title}</h1>
        {frontMatter.description && (
          <p className="lead">{frontMatter.description}</p>
        )}
        <div className="chip-row">
          {topics.map((topic) => (
            <span className="chip" key={topic}>
              {topic}
            </span>
          ))}
          {(frontMatter.language || []).map((language: string) => (
            <span className="chip chip--muted" key={language}>
              {language}
            </span>
          ))}
        </div>
      </header>

      <section className="workbench" aria-label="Example preview and code">
        <div className="preview-panel">
          <div className="panel-toolbar">
            <div className="panel-title">
              <span className="status-dot" aria-hidden="true" />
              Live preview
            </div>
            <div className="panel-actions">
              <button
                type="button"
                className="ghost-button"
                onClick={() => setReloadKey((value) => value + 1)}
              >
                Reset
              </button>
              <a
                className="ghost-button"
                href={iframeSrc}
                target="_blank"
                rel="noreferrer"
              >
                Open ↗
              </a>
            </div>
          </div>
          <div className="preview-frame-wrap">
            <iframe
              key={reloadKey}
              className="preview-frame"
              src={iframeSrc}
              title={`${frontMatter.title} preview`}
              loading="lazy"
            />
          </div>
        </div>

        <div className="code-panel">
          <div className="panel-toolbar panel-toolbar--dark">
            <div className="panel-title">
              <span className="file-dot" aria-hidden="true" />
              {filename}
            </div>
            <CopyButton text={html} />
          </div>
          <div className="code-scroll">
            <CodeBlock code={html} />
          </div>
        </div>
      </section>

      {(previous || next) && (
        <nav className="example-pager" aria-label="Example navigation">
          {previous ? (
            <a className="pager-card" href={previous.path}>
              <span className="pager-label">Previous example</span>
              <span className="pager-title">← {previous.title}</span>
            </a>
          ) : (
            <a className="pager-card" href={prefixUrl('/example/')}>
              <span className="pager-label">All examples</span>
              <span className="pager-title">← Browse gallery</span>
            </a>
          )}
          {next ? (
            <a className="pager-card pager-card--next" href={next.path}>
              <span className="pager-label">Next example</span>
              <span className="pager-title">{next.title} →</span>
            </a>
          ) : (
            <a
              className="pager-card pager-card--next"
              href={prefixUrl('/example/')}
            >
              <span className="pager-label">All examples</span>
              <span className="pager-title">Back to gallery →</span>
            </a>
          )}
        </nav>
      )}
    </div>
  );
}
