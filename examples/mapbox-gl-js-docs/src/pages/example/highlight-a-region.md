---
title: Highlight a region
description: Toggle a highlighted district by clicking regions in the map.
topics:
  - Layers
  - Interactions
thumbnail: region
contentType: example
layout: example
language:
  - JavaScript
products:
  - Map
order: 3
prependJs:
  - "import Example from '../../components/example';"
  - "import html from './highlight-a-region.html?code';"
  - "import iframe from './highlight-a-region.html?iframe';"
---

{{ <Example html={html} iframeSrc={iframe} frontMatter={props.frontMatter} location={props.location} /> }}