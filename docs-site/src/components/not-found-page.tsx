import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet';
import type { BatfishLocation } from '@israyyo/batfish-types';
import {
  getLocaleFromPath,
  getLocaleMeta,
  getSiteStrings,
  localizePath
} from '../i18n';
import { siteAssetPath } from '../site-meta';
import { SiteFooter, SiteHeader } from './site-chrome';

const PRERENDERED_NOT_FOUND_LOCATION: BatfishLocation = { pathname: '/404/' };

export default function NotFoundPage() {
  // 404.html is prerendered for the synthetic /404/ route. Start with that
  // location so hydration matches the static page, then switch to the real
  // browser location so localized 404 routes render in the right language.
  const [clientLocation, setClientLocation] = useState<BatfishLocation | null>(
    null
  );
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setClientLocation({
      pathname: window.location.pathname,
      search: window.location.search,
      hash: window.location.hash
    });
  }, []);
  const location = clientLocation || PRERENDERED_NOT_FOUND_LOCATION;
  const locale = getLocaleFromPath(location.pathname);
  const localeMeta = getLocaleMeta(locale);
  const strings = getSiteStrings(locale);
  const notFound = strings.notFound;

  return (
    <React.Fragment>
      <Helmet>
        <html lang={localeMeta.htmlLang} />
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{notFound.title}</title>
        <meta name="description" content={notFound.description} />
        <meta name="robots" content="noindex" />
        <link
          rel="icon"
          type="image/png"
          href={siteAssetPath('batfish-logo.png')}
        />
      </Helmet>

      <a className="skip-link" href="#main-content">
        {strings.skipToContent}
      </a>

      <div className="site-shell">
        <SiteHeader location={location} />

        <main id="main-content" className="not-found" tabIndex={-1}>
          <div className="not-found-card">
            <div className="not-found-code">404</div>
            <h1>{notFound.heading}</h1>
            <p>{notFound.body}</p>
            <div className="not-found-actions">
              <a
                className="button button--primary"
                href={localizePath('/overview/', locale)}
              >
                {notFound.browseDocs}
              </a>
              <a
                className="button button--secondary"
                href={localizePath('/', locale)}
              >
                {notFound.backHome}
              </a>
            </div>
          </div>
        </main>

        <SiteFooter locale={locale} />
      </div>
    </React.Fragment>
  );
}
