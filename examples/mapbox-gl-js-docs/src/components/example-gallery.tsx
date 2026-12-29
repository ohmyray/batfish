import React, { useState } from 'react';
import filtersData from '@israyyo/batfish/data/filters';
import examplesData from '@israyyo/batfish/data/examples';

interface ExampleMeta {
  title: string;
  description: string;
  path: string;
  slug: string;
  topics: string[];
  thumbnail: string;
  language: string[];
  products: string[];
}

interface FilterData {
  topics: Array<{ name: string; count: number }>;
  total: number;
}

function Thumbnail({ variant }: { variant: string }) {
  if (variant === 'route') {
    return (
      <svg viewBox="0 0 360 180" className="thumb-art" aria-hidden="true">
        <rect width="360" height="180" fill="#eaf2f8" />
        <path
          d="M-20 140 C 60 100 90 145 160 120 S 260 80 380 100"
          fill="none"
          stroke="#fff"
          strokeWidth="26"
        />
        <path
          d="M60 -10 C 110 60 160 80 220 60 S 310 50 380 10"
          fill="none"
          stroke="#fff"
          strokeWidth="18"
        />
        <path
          d="M90 150 C 150 130 150 70 230 80 S 290 100 330 50"
          fill="none"
          stroke="#4264fb"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray="10 8"
        />
        <circle
          cx="92"
          cy="148"
          r="7"
          fill="#101828"
          stroke="#fff"
          strokeWidth="3"
        />
        <circle
          cx="330"
          cy="50"
          r="7"
          fill="#f59e0b"
          stroke="#fff"
          strokeWidth="3"
        />
      </svg>
    );
  }
  if (variant === 'region') {
    return (
      <svg viewBox="0 0 360 180" className="thumb-art" aria-hidden="true">
        <rect width="360" height="180" fill="#eaf2f8" />
        <path
          d="M-10 120 C 70 90 130 140 220 110 S 320 80 370 95"
          fill="none"
          stroke="#fff"
          strokeWidth="24"
        />
        <path
          d="M60 38 L150 22 L210 58 L186 124 L96 132 L44 92 Z"
          fill="rgba(66,100,251,.22)"
          stroke="#4264fb"
          strokeWidth="3"
        />
        <path
          d="M222 64 L300 48 L336 96 L286 136 L224 116 Z"
          fill="rgba(245,158,11,.3)"
          stroke="#d97706"
          strokeWidth="3"
        />
        <circle cx="136" cy="78" r="5" fill="#4264fb" />
        <circle cx="278" cy="92" r="5" fill="#d97706" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 360 180" className="thumb-art" aria-hidden="true">
      <rect width="360" height="180" fill="#eaf2f8" />
      <path
        d="M-20 136 C 70 100 140 152 230 118 S 320 92 380 108"
        fill="none"
        stroke="#fff"
        strokeWidth="28"
      />
      <path
        d="M40 -10 C 96 54 160 76 224 62 S 312 48 380 16"
        fill="none"
        stroke="#fff"
        strokeWidth="18"
      />
      <path
        d="M134 22 L210 18 L236 96 L166 128 L116 84 Z"
        fill="rgba(66,100,251,.1)"
      />
      <circle cx="196" cy="86" r="26" fill="rgba(66,100,251,.14)" />
      <path
        d="M196 54 C 180 54 168 66 168 82 C 168 102 196 126 196 126 C 196 126 224 102 224 82 C 224 66 212 54 196 54 Z"
        fill="#4264fb"
        stroke="#fff"
        strokeWidth="4"
      />
      <circle cx="196" cy="82" r="8" fill="#fff" />
    </svg>
  );
}

export default function ExampleGallery() {
  const filters = filtersData as FilterData;
  const examples = examplesData as ExampleMeta[];
  const [activeTopic, setActiveTopic] = useState<string>('All');
  const visibleExamples =
    activeTopic === 'All'
      ? examples
      : examples.filter((example) => example.topics.includes(activeTopic));

  return (
    <div className="gallery-page">
      <header className="gallery-hero">
        <div className="eyebrow">Examples</div>
        <h1>Explore what you can build</h1>
        <p className="lead">
          Each example pairs a Markdown page with a standalone HTML demo. The
          downstream-style loaders turn one source file into both a copyable
          code sample and an embeddable preview.
        </p>
        <div className="gallery-stats">
          <div>
            <strong>{filters.total}</strong>
            <span>examples</span>
          </div>
          <div>
            <strong>{filters.topics.length}</strong>
            <span>topics</span>
          </div>
          <div>
            <strong>2</strong>
            <span>custom loaders</span>
          </div>
        </div>
      </header>

      <div className="filter-bar" role="group" aria-label="Filter examples">
        <button
          type="button"
          className={
            activeTopic === 'All' ? 'filter-pill is-active' : 'filter-pill'
          }
          onClick={() => setActiveTopic('All')}
        >
          All <span>{filters.total}</span>
        </button>
        {filters.topics.map((topic) => (
          <button
            type="button"
            key={topic.name}
            className={
              activeTopic === topic.name
                ? 'filter-pill is-active'
                : 'filter-pill'
            }
            onClick={() => setActiveTopic(topic.name)}
          >
            {topic.name} <span>{topic.count}</span>
          </button>
        ))}
      </div>

      <div className="example-grid">
        {visibleExamples.map((example) => (
          <a className="example-card" href={example.path} key={example.slug}>
            <div className="card-thumb">
              <Thumbnail variant={example.thumbnail} />
            </div>
            <div className="card-body">
              <div className="card-topics">
                {example.topics.map((topic) => (
                  <span className="chip chip--small" key={topic}>
                    {topic}
                  </span>
                ))}
              </div>
              <h2>{example.title}</h2>
              <p>{example.description}</p>
              <span className="card-link">View example →</span>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
