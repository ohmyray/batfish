/*---
title: Overview
description: Generate API reference pages and inspect JSDoc parsing from TypeScript source comments.
order: 1
---*/

import React from 'react';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import PageShell from '../components/page-shell';

const configSnippet = `import { docsApiPlugin } from '@israyyo/batfish-plugin-docs-api';

export default function config() {
  return {
    plugins: [
      {
        plugin: docsApiPlugin,
        config: { root: process.cwd() }
      }
    ]
  };
}`;

export default function IndexPage(props: Record<string, any>) {
  return (
    <PageShell frontMatter={props.frontMatter} location={props.location}>
      <p className="eyebrow">Comment parsing example</p>
      <h1>Turn source JSDoc into an API reference</h1>
      <p className="lead">
        This example keeps a small TypeScript module,{' '}
        <code>src/lib/notifications.ts</code>, as the single source of truth for
        its API documentation. The <code>docsApiPlugin</code> Cordis service
        parses its JSDoc comments, extracts the exported declarations, and
        writes a Markdown reference page before Batfish builds the site.
      </p>

      <div className="card-grid">
        <a className="card" href={prefixUrl('/parser/')}>
          <span className="card-kicker">Build-time data selector</span>
          <strong>Inspect parsed output</strong>
          <span>
            Compare the raw JSDoc comments with the structured entries produced
            by <code>extractExportsFromSource</code>: parameters, return values,
            thrown errors, examples, enum members, and internal filtering.
          </span>
          <span className="card-link">Open parser output →</span>
        </a>
        <a className="card" href={prefixUrl('/api/notifications/')}>
          <span className="card-kicker">Generated Markdown page</span>
          <strong>Read the API reference</strong>
          <span>
            See the page written by <code>docsApiPlugin</code> from{' '}
            <code>docs/documentation.yml</code>, including function signatures,
            parameter tables, example blocks, and deprecation notices.
          </span>
          <span className="card-link">Open generated API →</span>
        </a>
        <a className="card" href={prefixUrl('/api/http-client/')}>
          <span className="card-kicker">Axios-style SDK</span>
          <strong>HTTP client reference</strong>
          <span>
            Explore <code>src/lib/http-sdk/</code>: a fetch-based client with
            interceptors, timeouts, typed errors, and JSDoc-generated API pages
            for classes, enums, and helpers.
          </span>
          <span className="card-link">Open HTTP client API →</span>
        </a>
        <a className="card" href={prefixUrl('/http-sdk/')}>
          <span className="card-kicker">Multi-file data selector</span>
          <strong>Inspect SDK modules</strong>
          <span>
            See the parsed model for every TypeScript file in{' '}
            <code>src/lib/http-sdk/</code>, including <code>@internal</code>{' '}
            helpers omitted from the API reference.
          </span>
          <span className="card-link">Open SDK parser →</span>
        </a>
      </div>

      <h2>How the pipeline works</h2>
      <ol className="steps">
        <li>
          <strong>Document the source.</strong> Add JSDoc comments to exported
          declarations in <code>src/lib/notifications.ts</code>. The example
          uses <code>@param</code>, <code>@returns</code>, <code>@throws</code>,{' '}
          <code>@example</code>, <code>@see</code>, <code>@since</code>,{' '}
          <code>@deprecated</code>, and <code>@internal</code>.
        </li>
        <li>
          <strong>Declare the table of contents.</strong>{' '}
          <code>docs/documentation.yml</code> groups exports into sections with{' '}
          <code>include</code> lists and points the output at{' '}
          <code>src/pages/api/notifications.md</code>.
        </li>
        <li>
          <strong>Load the Cordis plugin.</strong> <code>docsApiPlugin</code>{' '}
          runs before Batfish reads pages, writes regenerated Markdown, and
          emits <code>batfish/docs-api/generated</code>. During{' '}
          <code>batfish start</code> it also watches the config and listed
          source files for changes.
        </li>
      </ol>

      <h2>Plugin configuration</h2>
      <pre className="code-block">
        <code>{configSnippet}</code>
      </pre>

      <h2>Try it</h2>
      <pre className="code-block">
        <code>{`cd examples/docs-api
npm run batfish -- start

# or build and serve a static site
npm run batfish -- build
npm run batfish -- serve-static`}</code>
      </pre>
      <p>
        Open <code>http://localhost:8080/docs-api/</code>. Edit the JSDoc
        comments in <code>src/lib/notifications.ts</code> while the dev server
        is running to watch the parser output and generated API page update.
      </p>
    </PageShell>
  );
}
