/*---
title: Examples
navTitle: Examples gallery
description: Browse examples and filter them by topic.
layout: wide
order: 100
---*/

import React from 'react';
import ExampleGallery from '../../components/example-gallery';
import PageShell from '../../components/page-shell';

export default function ExamplesPage(props: Record<string, any>) {
  return (
    <PageShell frontMatter={props.frontMatter} location={props.location}>
      <ExampleGallery />
    </PageShell>
  );
}
