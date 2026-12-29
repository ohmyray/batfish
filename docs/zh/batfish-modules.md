# @israyyo/batfish/modules

Batfish 暴露了一些公共模块，用于接入路由系统及其他内部能力。

## route-to

从 `'@israyyo/batfish/modules/route-to'` 导入。

### route-to API

以下函数是 `'@israyyo/batfish/modules/route-to'` 的命名导出。

#### routeTo

`routeTo(url: string): void`

如果 `url` 是 Batfish 路由，则使用客户端路由跳转。
否则按普通页面加载跳转。

#### routeToPrefixed

`routeToPrefixed(url: string): void`

类似 `routeTo`，但会自动为客户端路由加上 [`siteOrigin`] 配置项前缀。

### route-to 示例

```ts
// Let's imagine:
// - siteBasePath === '/about/jobs/'
// - /about/jobs/writer/ is a page you made.
import { routeTo, routeToPrefixed } from '@israyyo/batfish/modules/route-to';

// Client-side routing is used.
routeTo('/about/jobs/writer/');

// Client-side routing sends you to /about/jobs/writer/.
routeToPrefixed('writer');

// Regular link behavior is used, since this is not a page that Batfish made.
routeTo('/somewhere/else');
```

## prefix-url

根据配置中的 [`siteBasePath`] 与 [`siteOrigin`] 为站点 URL 加前缀，确保在开发与生产环境中都指向正确位置。

从 `'@israyyo/batfish/modules/prefix-url'` 导入。

### prefix-url API

以下函数是 `'@israyyo/batfish/modules/prefix-url'` 的命名导出。

#### prefixUrl

`prefixUrl(url: string): string`

返回加上 [`siteBasePath`] 前缀后的 URL。

如果 `url` 是绝对 URL 或已经带上 [`siteBasePath`] 前缀，则原样返回。

#### prefixUrlAbsolute

`prefixUrlAbsolute(url: string): string`

为 URL 添加 [`siteOrigin`] 与 [`siteBasePath`] 前缀，返回绝对 URL。

如果 `url` 已经是绝对 URL，则原样返回。

**如果配置中未设置 [`siteOrigin`]，调用此函数会抛出错误。**

### prefix-url 示例

```ts
// Let's imagine:
// - siteBasePath === '/about/jobs/'
// - siteOrigin === 'https://mydomain.com'
import {
  prefixUrl,
  prefixUrlAbsolute
} from '@israyyo/batfish/modules/prefix-url';

// The function prefixes a URL with siteBasePath.
prefixUrl('engineer'); // -> '/about/jobs/engineer'

// You can also prefix an absolute path, if you've provided siteOrigin.
prefixUrlAbsolute('engineer'); // -> 'https://mydomain.com/about/jobs/engineer'
```

## route-change-listeners

Batfish 提供几个函数，用于在客户端路由变化时执行操作。

从 `'@israyyo/batfish/modules/route-change-listeners'` 导入。

### route-change-listeners API

以下函数是 `'@israyyo/batfish/modules/route-change-listeners'` 的命名导出。

#### addRouteChangeStartListener

```
addRouteChangeStartListener(pathname: string, listener: Function): Function;
addRouteChangeStartListener(listener: Function): Function;
```

返回一个用于移除监听器的函数——等价于用相同参数调用 `removeRouteChangeStartListener`。

如果提供 `pathname`（即第一个参数是字符串），只有跳转到该 pathname 的路由变化才会调用 `listener`。
否则所有路由变化都会调用 `listener`。

`listener` 函数会接收即将进入的 pathname 作为参数。

**`listener` 会在即将进入的页面代码块开始下载之前立即调用。**
如果回调返回 `Promise`，**可以用它来延迟下一页的渲染**（例如需要先展示一段加载动画，或在切换页面前加载数据）。
页面代码块下载完成后，只有你返回的 `Promise` resolve 后，下一页才会渲染。

#### removeRouteChangeStartListener

```ts
removeRouteChangeStartListener(listener?: RouteChangeListener): void;
removeRouteChangeStartListener(pathname: string, listener?: RouteChangeListener): void;
```

如果提供 `pathname`（即第一个参数是字符串），只会移除该 pathname 路由变化对应的 `listener`。
否则移除所有路由变化的 `listener`。

如果未提供 `listener`，则移除匹配路径（`pathname` 或所有路径）的全部监听器。

#### addRouteChangeEndListener

```ts
addRouteChangeEndListener(listener: RouteChangeListener): () => void;
addRouteChangeEndListener(pathname: string, listener: RouteChangeListener): () => void;
```

参数与返回值与 [`addRouteChangeStartListener`] 相同。

区别在于：**该函数会在即将进入的页面渲染完成后立即调用。**
此时页面代码块已下载完成，start 监听器已执行，URL 已更新，页面也已渲染。
回调的返回值不会影响页面渲染。

`addRouteChangeEndListener` 返回一个用于移除该监听器的函数。

#### removeRouteChangeEndListener

```ts
removeRouteChangeEndListener(listener?: RouteChangeListener): void;
removeRouteChangeEndListener(pathname: string, listener?: RouteChangeListener): void;
```

参数与返回值与 [`removeRouteChangeStartListener`] 相同。

## with-location

从 `'@israyyo/batfish/modules/with-location'` 导入。

该模块导出一个高阶组件，用于将精简版 [Location](https://developer.mozilla.org/zh-CN/docs/Web/API/Location) 对象注入你自己的组件 props。

### with-location API

以下函数是 `'@israyyo/batfish/modules/with-location'` 的命名导出。

#### withLocation

```ts
withLocation<P extends { location: BatfishLocation }>(
  Component: React.ComponentType<P>
): React.ComponentType<Omit<P, 'location'>> & {
  WrappedComponent: React.ComponentType<P>;
};
```

将 `Component` 包装在无状态函数组件中，并向其传入 `location` prop。

`location` 对象包含以下属性：

- `pathname`：*始终*可用（包括静态渲染的构建阶段），由 Batfish 路由提供。
- `hash`：静态渲染期间不可用，使用前请检查是否存在。
- `search`：静态渲染期间不可用，使用前请检查是否存在。

返回包装后的组件。
返回组件通过 `WrappedComponent` 静态属性暴露原始被包装组件。

### with-location 示例

```tsx
import React from 'react';
import { withLocation } from '@israyyo/batfish/modules/with-location';
import type { BatfishLocation } from '@israyyo/batfish';

class MyPage extends React.Component<{ location: BatfishLocation }> {
  render() {
    const { location } = this.props;
    return (
      <div>
        <div>pathname: {location.pathname}</div>
        <div>hash: {location.hash}</div>
        <div>search: {location.search}</div>
      </div>
    );
  }
}

export default withLocation(MyPage);
```

[`sitebasepath`]: /zh/configuration/#sitebasepath
[`siteorigin`]: /zh/configuration/#siteorigin
[`addroutechangestartlistener`]: #addroutechangestartlistener
[`removeroutechangestartlistener`]: #removeroutechangestartlistener
[`removeroutechangeendlistener`]: #removeroutechangeendlistener
