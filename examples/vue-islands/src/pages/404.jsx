import React from 'react';
import { Helmet } from 'react-helmet';

export default function NotFound() {
  return (
    <div className="page">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Helmet>
        <title>Page not found · Batfish × Vue Islands</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="description"
          content="The page you requested could not be found."
        />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      </Helmet>
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true" />
          <span>Batfish × Vue Islands</span>
        </a>
        <nav className="topnav" aria-label="Primary">
          <a className="topnav-link" href="/">
            Home
          </a>
          <a className="topnav-link" href="/about/">
            About
          </a>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="main main--narrow">
        <section className="hero">
          <p className="eyebrow">404</p>
          <h1>Page not found</h1>
          <p className="lede">
            Sorry, we couldn't find that page. It may have been moved, renamed,
            or the link may be incorrect.
          </p>
        </section>

        <section className="note">
          <p>
            <a className="back-link" href="/">
              ← Back to the island demo
            </a>
          </p>
        </section>
      </main>
    </div>
  );
}
