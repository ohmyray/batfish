/*---
title: Parser output
description: Inspect the structured model produced from JSDoc comments in src/lib/notifications.ts.
order: 2
---*/

import React from 'react';
import parsedApi from '@israyyo/batfish/data/parsed-api';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import PageShell from '../components/page-shell';
import { EntrySection } from '../components/api-entry';
import type { ApiEntry } from '../components/api-entry';

interface ParsedApiData {
  file: string;
  source: string;
  entries: ApiEntry[];
}

const parsed = parsedApi as ParsedApiData;

export default function ParserOutputPage(props: Record<string, any>) {
  const entries = parsed.entries;
  const internalCount = entries.filter((entry) => entry.internal).length;
  const functionCount = entries.filter(
    (entry) => entry.kind === 'function' && !entry.internal
  ).length;
  const publicCount = entries.length - internalCount;

  return (
    <PageShell frontMatter={props.frontMatter} location={props.location}>
      <p className="eyebrow">Build-time data selector</p>
      <h1>Parser output</h1>
      <p className="lead">
        This page is rendered from the JSON returned by the{' '}
        <code>parsedApi</code> data selector. At build time it reads{' '}
        <code>{parsed.file}</code>, calls{' '}
        <code>extractExportsFromSource()</code>, and serializes the parsed
        entries for the page — no comment parser is bundled into the browser.
      </p>

      <div className="stats-row">
        <div className="stat">
          <strong>{publicCount}</strong>
          <span>public exports</span>
        </div>
        <div className="stat">
          <strong>{functionCount}</strong>
          <span>documented functions</span>
        </div>
        <div className="stat">
          <strong>{internalCount}</strong>
          <span>@internal skipped</span>
        </div>
      </div>

      <div className="callout">
        The generated Markdown reference uses the same parsed model. Compare it
        with the result below on the{' '}
        <a href={prefixUrl('/api/notifications/')}>Notification API page</a>, or
        inspect the multi-file <a href={prefixUrl('/http-sdk/')}>HTTP SDK</a>.
      </div>

      <details className="source-card" open>
        <summary>
          Source file <code>{parsed.file}</code>
        </summary>
        <pre>
          <code>{parsed.source}</code>
        </pre>
      </details>

      <h2>Parsed entries</h2>
      <p className="section-note">
        Entries appear in source order. Exports marked with{' '}
        <code>@internal</code> are returned by the extractor so tools can
        inspect them, but <code>docsApiPlugin</code> omits them from generated
        pages unless an include list explicitly requests one.
      </p>

      <div className="entry-list">
        {entries.map((entry) => (
          <EntrySection key={entry.exportName} entry={entry} />
        ))}
      </div>
    </PageShell>
  );
}
