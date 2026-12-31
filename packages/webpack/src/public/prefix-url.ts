// This weirdness, combined with the _configure function below, exists because
// we don't want a public module to import 'batfish-internal/context' directly.
// That will make any files that use it incapable of executing outside of
// Batfish (e.g. they won't work in unit tests).
let base = '';
let origin: string | undefined;

// Crude heuristic but probably ok.
function isAbsoluteUrl(url: string) {
  return /^https?:/.test(url);
}

/**
 * Prefix a URL with the configured `base`.
 *
 * Absolute URLs (`http://` or `https://`) and URLs that already start with
 * `base` are returned unchanged. Relative paths receive a leading
 * slash before the base path is prepended.
 *
 * @param url - Site-relative or absolute URL to prefix.
 * @returns {string} The prefixed URL.
 * @example
 * ```ts
 * // With base === '/about/jobs/':
 * prefixUrl('engineer'); // -> '/about/jobs/engineer'
 * ```
 */
function prefixUrl(url: string) {
  if (isAbsoluteUrl(url)) {
    return url;
  }
  if (base && url.indexOf(base) === 0) {
    return url;
  }
  if (!/^\//.test(url)) url = '/' + url;
  return base + url;
}

/**
 * Prefix a URL with the configured `origin` and `base`.
 *
 * Absolute URLs are returned unchanged. When `origin` is not configured,
 * this throws in non-production environments and returns the URL unchanged
 * in production.
 *
 * @param url - Site-relative or absolute URL to prefix.
 * @returns {string} An absolute prefixed URL, or the original absolute URL.
 * @throws {Error} In non-production environments when `origin` is not configured.
 * @example
 * ```ts
 * // With origin === 'https://mydomain.com' and base === '/about/jobs/':
 * prefixUrlAbsolute('engineer'); // -> 'https://mydomain.com/about/jobs/engineer'
 * ```
 */
function prefixUrlAbsolute(url: string) {
  if (isAbsoluteUrl(url)) {
    return url;
  }
  if (!origin) {
    if (process.env.NODE_ENV !== 'production') {
      throw new Error(
        'The origin property is not specified in your Batfish configuration. Unable to prefix with absolute path.'
      );
    }
    return url;
  }
  if (!/^\//.test(url)) url = '/' + url;
  return origin + base + url;
}

/**
 * Check whether a URL already starts with the configured `base`.
 *
 * @param url - URL to inspect.
 * @returns {boolean} `true` when the URL already carries the site base path.
 */
function isUrlPrefixed(url: string) {
  return url.indexOf(base) === 0;
}

prefixUrl._configure = (baseValue?: string, originValue?: string) => {
  base = baseValue || '';
  origin = originValue;
};

export { prefixUrl, prefixUrlAbsolute, isUrlPrefixed };
