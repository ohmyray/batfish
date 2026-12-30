// This weirdness, combined with the _configure function below, exists because
// we don't want a public module to import 'batfish-internal/context' directly.
// That will make any files that use it incapable of executing outside of
// Batfish (e.g. they won't work in unit tests).
let siteBasePath = '';
let siteOrigin: string | undefined;

// Crude heuristic but probably ok.
function isAbsoluteUrl(url: string) {
  return /^https?:/.test(url);
}

/**
 * Prefix a URL with the configured `siteBasePath`.
 *
 * Absolute URLs (`http://` or `https://`) and URLs that already start with
 * `siteBasePath` are returned unchanged. Relative paths receive a leading
 * slash before the base path is prepended.
 *
 * @param url - Site-relative or absolute URL to prefix.
 * @returns {string} The prefixed URL.
 * @example
 * ```ts
 * // With siteBasePath === '/about/jobs/':
 * prefixUrl('engineer'); // -> '/about/jobs/engineer'
 * ```
 */
function prefixUrl(url: string) {
  if (isAbsoluteUrl(url)) {
    return url;
  }
  if (siteBasePath && url.indexOf(siteBasePath) === 0) {
    return url;
  }
  if (!/^\//.test(url)) url = '/' + url;
  return siteBasePath + url;
}

/**
 * Prefix a URL with the configured `siteOrigin` and `siteBasePath`.
 *
 * Absolute URLs are returned unchanged. When `siteOrigin` is not configured,
 * this throws in non-production environments and returns the URL unchanged
 * in production.
 *
 * @param url - Site-relative or absolute URL to prefix.
 * @returns {string} An absolute prefixed URL, or the original absolute URL.
 * @throws {Error} In non-production environments when `siteOrigin` is not configured.
 * @example
 * ```ts
 * // With siteOrigin === 'https://mydomain.com' and siteBasePath === '/about/jobs/':
 * prefixUrlAbsolute('engineer'); // -> 'https://mydomain.com/about/jobs/engineer'
 * ```
 */
function prefixUrlAbsolute(url: string) {
  if (isAbsoluteUrl(url)) {
    return url;
  }
  if (!siteOrigin) {
    if (process.env.NODE_ENV !== 'production') {
      throw new Error(
        'The siteOrigin property is not specified in your Batfish configuration. Unable to prefix with absolute path.'
      );
    }
    return url;
  }
  if (!/^\//.test(url)) url = '/' + url;
  return siteOrigin + siteBasePath + url;
}

/**
 * Check whether a URL already starts with the configured `siteBasePath`.
 *
 * @param url - URL to inspect.
 * @returns {boolean} `true` when the URL already carries the site base path.
 */
function isUrlPrefixed(url: string) {
  return url.indexOf(siteBasePath) === 0;
}

prefixUrl._configure = (
  siteBasePathValue?: string,
  siteOriginValue?: string
) => {
  siteBasePath = siteBasePathValue || '';
  siteOrigin = siteOriginValue;
};

export { prefixUrl, prefixUrlAbsolute, isUrlPrefixed };
