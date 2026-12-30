/*---
title: HTTP SDK parser
description: Inspect JSDoc parsing across the multi-file HTTP client SDK.
order: 3
---*/

import React from 'react';
import parsedHttpSdk from '@israyyo/batfish/data/parsed-http-sdk';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import PageShell from '../components/page-shell';
import { EntrySection } from '../components/api-entry';
import type { ApiEntry } from '../components/api-entry';

interface ParsedFile {
  file: string;
  source: string;
  entries: ApiEntry[];
}

interface ParsedHttpSdkData {
  directory: string;
  files: ParsedFile[];
}

const sdk = parsedHttpSdk as ParsedHttpSdkData;
const allEntries = sdk.files.flatMap((file) => file.entries);
const publicCount = allEntries.filter((entry) => !entry.internal).length;
const internalCount = allEntries.length - publicCount;

export default function HttpSdkParserPage(props: Record<string, any>) {
  return (
    <PageShell frontMatter={props.frontMatter} location={props.location}>
      <p className="eyebrow">Build-time data selector</p>
      <h1>HTTP SDK parser output</h1>
      <p className="lead">
        The <code>parsedHttpSdk</code> selector walks{' '}
        <code>{sdk.directory}</code> and calls{' '}
        <code>extractExportsFromSource()</code> on each TypeScript module at
        build time. Every file below is parsed independently, then serialized as
        JSON for this page.
      </p>

      <div className="stats-row">
        <div className="stat">
          <strong>{sdk.files.length}</strong>
          <span>source modules</span>
        </div>
        <div className="stat">
          <strong>{publicCount}</strong>
          <span>public exports</span>
        </div>
        <div className="stat">
          <strong>{internalCount}</strong>
          <span>@internal helpers</span>
        </div>
      </div>

      <div className="callout">
        <code>docsApiPlugin</code> turns the public exports into the{' '}
        <a href={prefixUrl('/api/http-client/')}>HTTP Client API page</a>, while{' '}
        <code>@internal</code> helpers stay visible here for inspection.
      </div>

      {sdk.files.map((file) => (
        <section key={file.file}>
          <h2>
            <code>{file.file}</code>
          </h2>
          <details className="source-card">
            <summary>Show source</summary>
            <pre>
              <code>{file.source}</code>
            </pre>
          </details>
          <div className="entry-list">
            {file.entries.map((entry) => (
              <EntrySection key={entry.exportName} entry={entry} />
            ))}
          </div>
        </section>
      ))}
    </PageShell>
  );
}
