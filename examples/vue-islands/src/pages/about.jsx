import React from 'react';
import { Helmet } from 'react-helmet';

export default function About() {
  return (
    <div className="page">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Helmet>
        <title>About · Batfish × Vue Islands</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="description"
          content="How vue.islands keeps React as the page framework while enabling Vue single-file components."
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
          <a className="topnav-link is-active" href="/about/">
            About
          </a>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="main main--narrow">
        <section className="hero">
          <p className="eyebrow">About this example</p>
          <h1>React stays the default renderer</h1>
        </section>

        <section className="note">
          <h2>Configuration</h2>
          <pre className="code-block">
            <code>{`module.exports = () => {
  return {
    vue: { islands: true }
  };
};`}</code>
          </pre>
          <p>
            With <code>vue.islands</code> enabled, Batfish keeps React as the
            page framework and adds Vue compilation for <code>.vue</code> files.
            React pages can import Vue components and render them through{' '}
            <code>VueIsland</code>.
          </p>
          <h2>What to look for</h2>
          <ul>
            <li>
              The Vue island is server-rendered into the HTML and hydrates
              independently from React.
            </li>
            <li>Vue component state is local to the island.</li>
            <li>
              Props changed in React update the mounted Vue component in place.
            </li>
            <li>
              Scoped styles from the Vue single-file component apply to its
              markup.
            </li>
          </ul>
          <p>
            <a href="/">← Back to the island demo</a>
          </p>
        </section>
      </main>
    </div>
  );
}
