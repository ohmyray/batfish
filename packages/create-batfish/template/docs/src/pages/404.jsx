/*---
title: Page not found
description: The page you requested could not be found.
---*/
import React from 'react';
import DocsLayout from '../components/docs-layout';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';

export default function NotFound(props) {
  const frontMatter = props.frontMatter || {};
  const location = props.location || { pathname: '/' };

  return (
    <DocsLayout frontMatter={frontMatter} location={location}>
      <div className="batfish-markdown">
        <p className="not-found-copy">
          Sorry, we couldn't find that page. It may have been moved, renamed, or
          the link may be incorrect.
        </p>
        <p>
          <a className="not-found-action" href={prefixUrl('/')}>
            Back to the introduction
          </a>
        </p>
        <p className="not-found-hint">
          You can also use the navigation links to browse the documentation.
        </p>
      </div>
    </DocsLayout>
  );
}
