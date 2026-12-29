---
title: Add a marker
description: Place a marker on the map and click anywhere to move it with its popup.
topics:
  - Markers
  - Interactions
thumbnail: marker
contentType: example
layout: example
language:
  - JavaScript
products:
  - Map
order: 1
prependJs:
  - "import Example from '../../components/example';"
  - "import html from './add-a-marker.html?code';"
  - "import iframe from './add-a-marker.html?iframe';"
---

{{ <Example html={html} iframeSrc={iframe} frontMatter={props.frontMatter} location={props.location} /> }}