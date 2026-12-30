/*---
title: Parser output
description: Inspect the structured model produced from JSDoc comments in src/lib/notifications.ts.
order: 2
---*/

import React from 'react';
import parsedApi from '@israyyo/batfish/data/parsed-api';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import PageShell from '../components/page-shell';

interface JsDocParam {
  name: string;
  type?: string;
  description: string;
  optional: boolean;
}

interface ApiEntry {
  kind: string;
  name: string;
  exportName: string;
  description: string;
  internal: boolean;
  deprecated?: string;
  since?: string;
  see?: string[];
  throws?: string[];
  examples?: string[];
  params?: JsDocParam[];
  returns?: { type?: string; description: string };
  signatures?: string[];
  declaration?: string;
  extends?: string[];
  initializer?: string;
  members?: {
    name: string;
    type?: string;
    value?: string;
    description: string;
  }[];
  properties?: { name: string; value: string; description: string }[];
}

interface ParsedApiData {
  file: string;
  source: string;
  entries: ApiEntry[];
}

const parsed = parsedApi as ParsedApiData;

const KIND_LABELS: Record<string, string> = {
  enum: 'Enum',
  interface: 'Interface',
  'type-alias': 'Type alias',
  variable: 'Variable',
  function: 'Function',
  class: 'Class'
};

function InlineText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith('`') && part.endsWith('`') ? (
          <code key={index}>{part.slice(1, -1)}</code>
        ) : (
          <React.Fragment key={index}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

function stripCodeFence(example: string): string {
  return example
    .replace(/^\s*```[a-zA-Z0-9_-]*\s*\n?/, '')
    .replace(/\n?```\s*$/, '')
    .trimEnd();
}

function SignatureBlock({ children }: { children: string }) {
  return (
    <pre className="entry-signature">
      <code>{children}</code>
    </pre>
  );
}

function EntryBody({ entry }: { entry: ApiEntry }) {
  if (entry.kind === 'enum' && entry.members?.length) {
    return (
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Member</th>
              <th>Value</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {entry.members.map((member) => (
              <tr key={member.name}>
                <td>
                  <code>{member.name}</code>
                </td>
                <td>
                  <code>{member.value}</code>
                </td>
                <td>
                  <InlineText text={member.description} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (entry.kind === 'interface' && entry.members?.length) {
    return (
      <>
        {entry.extends?.length ? (
          <p className="entry-note">
            Extends{' '}
            {entry.extends.map((parent, index) => (
              <React.Fragment key={parent}>
                {index > 0 ? ', ' : ''}
                <code>{parent}</code>
              </React.Fragment>
            ))}
            .
          </p>
        ) : null}
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Member</th>
                <th>Type / signature</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {entry.members.map((member) => (
                <tr key={member.name}>
                  <td>
                    <code>{member.name}</code>
                  </td>
                  <td>
                    <code>{member.type}</code>
                  </td>
                  <td>
                    <InlineText text={member.description} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  if (entry.kind === 'type-alias' && entry.declaration) {
    return <SignatureBlock>{entry.declaration}</SignatureBlock>;
  }

  if (entry.kind === 'variable') {
    if (entry.properties?.length) {
      return (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Property</th>
                <th>Value</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              {entry.properties.map((property) => (
                <tr key={property.name}>
                  <td>
                    <code>{property.name}</code>
                  </td>
                  <td>
                    <code>{property.value}</code>
                  </td>
                  <td>
                    <InlineText text={property.description} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    if (entry.initializer) {
      return (
        <p className="entry-note">
          Value: <code>{entry.initializer}</code>
        </p>
      );
    }
    return null;
  }

  return null;
}

function EntrySection({ entry }: { entry: ApiEntry }) {
  const isInternal = entry.internal;
  return (
    <article
      className={`entry-card${isInternal ? ' entry-card--internal' : ''}`}
    >
      <header className="entry-header">
        <span className={`kind-badge kind-badge--${entry.kind}`}>
          {KIND_LABELS[entry.kind] || entry.kind}
        </span>
        <code className="entry-name">{entry.name}</code>
        {isInternal ? (
          <span className="internal-badge">
            @internal · omitted from API page
          </span>
        ) : null}
        {entry.deprecated ? (
          <span className="deprecated-badge">deprecated</span>
        ) : null}
        {entry.since ? (
          <span className="since-badge">since {entry.since}</span>
        ) : null}
      </header>

      {entry.description ? (
        <p className="entry-description">
          <InlineText text={entry.description} />
        </p>
      ) : null}

      {entry.deprecated ? (
        <div className="callout callout--deprecated">
          <strong>Deprecated:</strong> <InlineText text={entry.deprecated} />
        </div>
      ) : null}

      {entry.signatures?.length ? (
        <SignatureBlock>{entry.signatures.join(';\n')}</SignatureBlock>
      ) : null}

      <EntryBody entry={entry} />

      {entry.params?.length ? (
        <div className="meta-block">
          <h4>Parameters</h4>
          <ul className="param-list">
            {entry.params.map((param) => (
              <li key={param.name}>
                <code>{`${param.name}${param.optional ? '?' : ''}`}</code>
                {param.type ? (
                  <>
                    {' '}
                    <span className="type-chip">{param.type}</span>
                  </>
                ) : null}
                {param.description ? (
                  <span className="param-description">
                    {' '}
                    — <InlineText text={param.description} />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {entry.returns ? (
        <div className="meta-block">
          <h4>Returns</h4>
          <p>
            {entry.returns.type ? (
              <>
                <code>{entry.returns.type}</code>{' '}
              </>
            ) : null}
            <InlineText text={entry.returns.description} />
          </p>
        </div>
      ) : null}

      {entry.throws?.length ? (
        <div className="meta-block">
          <h4>Throws</h4>
          <ul className="plain-list">
            {entry.throws.map((item) => (
              <li key={item}>
                <InlineText text={item} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {entry.examples?.length ? (
        <div className="meta-block">
          <h4>{entry.examples.length > 1 ? 'Examples' : 'Example'}</h4>
          {entry.examples.map((example, index) => (
            <pre className="example-block" key={index}>
              <code>{stripCodeFence(example)}</code>
            </pre>
          ))}
        </div>
      ) : null}

      {entry.see?.length ? (
        <div className="meta-block">
          <h4>See also</h4>
          <ul className="plain-list">
            {entry.see.map((item) => (
              <li key={item}>
                <InlineText text={item} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </article>
  );
}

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
        <a href={prefixUrl('/api/notifications/')}>Notification API page</a>.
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
