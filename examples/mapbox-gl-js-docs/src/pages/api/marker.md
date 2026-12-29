---
title: Marker
description: Reference documentation for a conceptual Marker object in this example site.
order: 2
---

# Marker

A `Marker` anchors a small visual element to a geographic coordinate and moves
with the map camera.

## Constructor

```js
const marker = new Marker({ color: '#4264fb' })
  .setLngLat([-74.017, 40.7033])
  .addTo(map);
```

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `element` | `HTMLElement` | — | Custom DOM element used as the marker |
| `color` | `string` | theme default | Color for the default marker |
| `scale` | `number` | `1` | Scale factor applied to the default marker |
| `draggable` | `boolean` | `false` | Whether the marker can be dragged |
| `anchor` | `string` | `center` | Part of the marker aligned to the coordinate |
| `offset` | `[number, number]` | `[0, 0]` | Pixel offset from the anchor |

## Methods

### setLngLat

Sets the marker position and returns the marker for chaining.

```js
marker.setLngLat([-73.9857, 40.7484]);
```

### setPopup

Binds a popup that opens when the marker is clicked.

```js
marker.setPopup(new Popup().setHTML('<strong>Battery Park</strong>'));
```

### togglePopup

Opens the popup if it is closed, or closes it if it is open.

```js
marker.togglePopup();
```

## Events

Markers emit events for hover, drag, and click interactions.

| Event | Description |
| --- | --- |
| `dragstart` | A draggable marker started moving |
| `drag` | A draggable marker moved |
| `dragend` | A draggable marker stopped moving |
| `click` | The marker was clicked |

## Related pages

- [Map](/api/map/) — viewport methods and events.
- [Add a marker](/example/add-a-marker/) — interactive marker example.