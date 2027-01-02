# @israyyo/batfish/modules

Public browser modules and runtime helpers exposed by Batfish for routing, URL prefixing, route-change listeners, and location props.

*This page is generated from TypeScript source JSDoc comments by `npm run build-docs`. Do not edit it by hand; update the source comments and regenerate it.*

## route-to

Import from `'@israyyo/batfish/modules/route-to'`.

### `routeTo`

Navigate to a URL, using Batfish client-side routing when it matches a page.

If the URL matches a Batfish route, navigation is handled without a full page load. Otherwise the browser performs a regular navigation, which is useful for external sites and non-Batfish pages.

```ts
routeTo(url: string)
```

**Parameters**

- `url` — URL to navigate to.

**Example**

```ts
import { routeTo } from '@israyyo/batfish/modules/route-to';

// Client-side navigation when this matches a Batfish page.
routeTo('/about/jobs/writer/');

// Regular browser navigation for anything else.
routeTo('/somewhere/else');
```

### `routeToPrefixed`

Prefix a URL with the configured `base`, then call `routeTo`.

```ts
routeToPrefixed(url: string)
```

**Parameters**

- `url` — Site-relative or absolute URL to navigate to.

**Example**

```ts
import { routeToPrefixed } from '@israyyo/batfish/modules/route-to';

// With base === '/about/jobs/':
routeToPrefixed('writer'); // Client-side navigation to '/about/jobs/writer/'.
```

## prefix-url

Use this module to prefix URLs according to the [`base`](./configuration.md#base) and [`origin`](./configuration.md#origin) configuration options, ensuring that they point to the right place during development and in production. Import from `'@israyyo/batfish/modules/prefix-url'`.

### `prefixUrl`

Prefix a URL with the configured `base`.

Absolute URLs (`http://` or `https://`) and URLs that already start with `base` are returned unchanged. Relative paths receive a leading slash before the base path is prepended.

```ts
prefixUrl(url: string)
```

**Parameters**

- `url` — Site-relative or absolute URL to prefix.

**Returns** `string` — The prefixed URL.

**Example**

```ts
// With base === '/about/jobs/':
prefixUrl('engineer'); // -> '/about/jobs/engineer'
```

### `prefixUrlAbsolute`

Prefix a URL with the configured `origin` and `base`.

Absolute URLs are returned unchanged. When `origin` is not configured, this throws in non-production environments and returns the URL unchanged in production.

```ts
prefixUrlAbsolute(url: string)
```

**Parameters**

- `url` — Site-relative or absolute URL to prefix.

**Returns** `string` — An absolute prefixed URL, or the original absolute URL.

**Throws**

- `Error` — In non-production environments when `origin` is not configured.

**Example**

```ts
// With origin === 'https://mydomain.com' and base === '/about/jobs/':
prefixUrlAbsolute('engineer'); // -> 'https://mydomain.com/about/jobs/engineer'
```

### `isUrlPrefixed`

Check whether a URL already starts with the configured `base`.

```ts
isUrlPrefixed(url: string)
```

**Parameters**

- `url` — URL to inspect.

**Returns** `boolean` — `true` when the URL already carries the site base path.

## route-change-listeners

Functions that register callbacks around client-side route changes. Import from `'@israyyo/batfish/modules/route-change-listeners'`.

### `RouteChangeListener`

Callback invoked when a client-side route change starts or ends.

```ts
type RouteChangeListener = (pathname: string) => void | Promise<void>;
```

### `addRouteChangeStartListener`

Register a listener invoked immediately before the incoming page chunk starts downloading.

If `pathname` is provided, only route changes to that pathname invoke the listener; otherwise all route changes invoke it. The listener receives the incoming pathname. Returning a promise delays rendering of the next page until the promise resolves, which is useful for loading spinners or loading data before switching pages.

```ts
addRouteChangeStartListener(
  listener: RouteChangeListener
): () => void;
addRouteChangeStartListener(
  pathname: string,
  listener: RouteChangeListener
): () => void
```

**Parameters**

- `pathname` — Optional pathname to filter route changes.
- `listener` — Listener invoked with the incoming pathname.

**Returns** `() => void` — A function that removes this listener.

**Example**

```ts
import { addRouteChangeStartListener } from '@israyyo/batfish/modules/route-change-listeners';

const remove = addRouteChangeStartListener((pathname) => {
  console.log('Navigating to', pathname);
});
remove();
```

### `removeRouteChangeStartListener`

Remove one or more route-change start listeners.

If `pathname` is provided, only listeners for that path are removed; otherwise all matching listeners are removed. When no `listener` is provided, all listeners for the matched path are cleared.

```ts
removeRouteChangeStartListener(
  listener?: RouteChangeListener
): void;
removeRouteChangeStartListener(
  pathname: string,
  listener?: RouteChangeListener
): void
```

**Parameters**

- `pathname` — Optional pathname to filter listener removal.
- `listener` — Optional specific listener to remove.

### `addRouteChangeEndListener`

Register a listener invoked immediately after the incoming page renders.

The page chunk has downloaded, start listeners have run, the URL has changed, and the page has rendered. Return values from the listener do not affect rendering. Parameters and return value are equivalent to `addRouteChangeStartListener`.

```ts
addRouteChangeEndListener(
  listener: RouteChangeListener
): () => void;
addRouteChangeEndListener(
  pathname: string,
  listener: RouteChangeListener
): () => void
```

**Parameters**

- `pathname` — Optional pathname to filter route changes.
- `listener` — Listener invoked with the incoming pathname.

**Returns** `() => void` — A function that removes this particular listener.

### `removeRouteChangeEndListener`

Remove one or more route-change end listeners.

Parameters and behavior are equivalent to `removeRouteChangeStartListener`.

```ts
removeRouteChangeEndListener(
  listener?: RouteChangeListener
): void;
removeRouteChangeEndListener(
  pathname: string,
  listener?: RouteChangeListener
): void
```

**Parameters**

- `pathname` — Optional pathname to filter listener removal.
- `listener` — Optional specific listener to remove.

## with-location

Higher-order component that injects an abbreviated browser `Location` object into your component's props. Import from `'@israyyo/batfish/modules/with-location'`.

### `withLocation`

Inject an abbreviated browser `Location` object into a component's props.

`pathname` is always available, even during static rendering, because it is provided by Batfish's router. `hash` and `search` are only available in the browser. The returned wrapper exposes the original component as `WrappedComponent`.

```ts
withLocation<P extends { location: BatfishLocation }>(
  Component: React.ComponentType<P>
): React.ComponentType<Omit<P, 'location'>> & {
  WrappedComponent: React.ComponentType<P>;
}
```

**Parameters**

- `Component` — Component that accepts a `location` prop.

**Returns** `React.ComponentType<Omit<P, 'location'>> & { WrappedComponent: React.ComponentType<P> }` — The wrapped component.

**Example**

```tsx
import React from 'react';
import { withLocation } from '@israyyo/batfish/modules/with-location';
import type { BatfishLocation } from '@israyyo/batfish';

class MyPage extends React.Component<{ location: BatfishLocation }> {
  render() {
    const { location } = this.props;
    return <div>pathname: {location.pathname}</div>;
  }
}

export default withLocation(MyPage);
```

## Runtime helpers

Node-side helpers exported by `@israyyo/batfish-webpack`.

### `webpackRuntimePaths`

Absolute paths to the client/runtime assets owned by the webpack package.

**Properties**

| Property | Value | Description |
| --- | --- | --- |
| `publicDirectory` | `path.join(currentDirectory, 'public')` | Directory containing the public `@israyyo/batfish/modules/*` helpers. |
| `htmlTemplatePath` | `path.join(currentDirectory, 'templates/html-page.ejs')` | EJS template used by HtmlWebpackPlugin for development. |
| `staticRenderPagesPath` | `runtimeEntry('entries/static-render-pages')` | Entry that statically renders all pages to HTML during builds. |
| `vueStaticRenderPagesPath` | `runtimeEntry('entries/static-render-pages-vue')` | Entry that statically renders Vue pages to HTML during builds. |
| `vueClientEntryPath` | `runtimeEntry('entries/render-batfish-app-vue')` | Client entry for the Vue renderer. |
| `vueSpaClientEntryPath` | `runtimeEntry('entries/render-batfish-spa-app-vue')` | Client entry for Vue SPA mode. |
| `vueEmptyApplicationWrapperPath` | `runtimeEntry('vue/empty-application-wrapper')` | Default Vue application wrapper used when `appWrapper` is not configured. |
| `vueDefaultNotFoundPath` | `runtimeEntry('vue/default-not-found')` | Built-in Vue 404 page used when no custom 404 page exists. |
| `clientEntryPath` | `runtimeEntry('entries/render-batfish-app')` | Client entry for the standard multi-page application. |
| `spaClientEntryPath` | `runtimeEntry('entries/render-batfish-spa-app')` | Client entry for SPA mode. |
| `emptyApplicationWrapperPath` | `runtimeEntry( 'app/components/empty-application-wrapper' )` | Default wrapper used when `appWrapper` is not configured. |
| `defaultNotFoundPath` | `runtimeEntry('app/components/default-not-found')` | Built-in 404 page module used when no custom 404 page exists. |
| `legacyReactDomClientPath` | `runtimeEntry('render/legacy-react-dom-client')` | Legacy fallback aliased to `react-dom/client` on React < 18. |

### `WebpackRuntimePaths`

Type of the frozen `webpackRuntimePaths` map.

```ts
type WebpackRuntimePaths = typeof webpackRuntimePaths;
```

### `renderInlineJsScripts`

Render configured inline JavaScript files as `<script>` tags.

Each entry is read from disk and minified with UglifyJS unless `uglify === false`. Closing `</script` sequences are escaped so the generated HTML stays valid.

```ts
renderInlineJsScripts(
  inlineJsEntries?: BatfishInlineJsEntry[]
): string
```

**Parameters**

- `inlineJsEntries` — Inline script entries from `inlineJs` configuration.

**Returns** `string` — Concatenated `<script>` tags, or an empty string when no entries are configured.

**Example**

```ts
const html = renderInlineJsScripts([
  { filename: '/path/to/theme-init.js', uglify: false }
]);
```
