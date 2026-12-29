---
title: Map
description: Reference documentation for a conceptual Map object in this example site.
order: 1
---

# Map

A `Map` represents the viewport that renders a map style. In this documentation
example the API pages demonstrate how long-form reference content, tables, code
samples, and the table of contents work together.

## Constructor

```js
const map = new Map({
  container: 'map',
  center: [-74.006, 40.7128],
  zoom: 12
});
```

Creates a map inside the element with the given id.

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `container` | `string \| HTMLElement` | — | Element that hosts the map viewport |
| `center` | `[number, number]` | `[0, 0]` | Initial longitude and latitude |
| `zoom` | `number` | `0` | Initial zoom level |
| `bearing` | `number` | `0` | Map rotation in degrees |
| `pitch` | `number` | `0` | Map tilt in degrees |
| `style` | `string \| object` | — | Style definition to render |

## Methods

### setCenter

Moves the map to a new center without animating.

```js
map.setCenter([-73.9857, 40.7484]);
```

### flyTo

Moves the map with a smooth camera transition.

```js
map.flyTo({
  center: [-73.9857, 40.7484],
  zoom: 14,
  essential: true
});
```

### fitBounds

Fits the viewport to a bounding box, optionally with padding around the edges.

```js
map.fitBounds(
  [
    [-74.0479, 40.6829],
    [-73.9064, 40.8795]
  ],
  { padding: 48, duration: 800 }
);
```

## Events

The map emits events after the style and viewport change.

| Event | Payload | Fired when |
| --- | --- | --- |
| `load` | — | The first visible style has finished loading |
| `move` | `{ originalEvent }` | The camera is moving |
| `moveend` | `{ originalEvent }` | Camera movement has stopped |
| `click` | `{ lngLat, point }` | The user clicks the map canvas |

## Related pages

- [Marker](/api/marker/) — attach a point and optional popup to the map.
- [Add a marker](/example/add-a-marker/) — runnable example using markers.