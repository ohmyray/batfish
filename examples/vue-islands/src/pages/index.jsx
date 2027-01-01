import React, { useState } from 'react';
import { Helmet } from 'react-helmet';
import { VueIsland } from '@israyyo/batfish/modules/vue-island';
import VueCounter from '../components/vue-counter.vue';

export default function Home() {
  const [reactCount, setReactCount] = useState(0);
  const [step, setStep] = useState(1);

  return (
    <div className="page">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Helmet>
        <title>Batfish × Vue Islands</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta
          name="description"
          content="Embed interactive Vue single-file components inside a React Batfish site."
        />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      </Helmet>
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true" />
          <span>Batfish × Vue Islands</span>
        </a>
        <nav className="topnav" aria-label="Primary">
          <a className="topnav-link is-active" href="/">
            Home
          </a>
          <a className="topnav-link" href="/about/">
            About
          </a>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className="main">
        <section className="hero">
          <p className="eyebrow">React pages + Vue single-file components</p>
          <h1>Drop Vue islands into a React site</h1>
          <p className="lede">
            This page is rendered by React, while the interactive green card is
            a Vue single-file component rendered with <code>VueIsland</code> and
            hydrated on the client. Both runtimes share the same page and stay
            independently reactive.
          </p>
        </section>

        <section className="panel-grid" aria-label="Runtime examples">
          <article className="panel panel--react">
            <div className="panel-header">
              <span className="badge badge--react">React</span>
              <span className="panel-hint">native page state</span>
            </div>
            <p className="panel-text">
              This counter updates React state. It also controls the{' '}
              <code>step</code> prop passed down to the Vue island.
            </p>
            <p
              className="panel-value"
              data-testid="react-count"
              aria-live="polite"
            >
              React count: {reactCount}
            </p>
            <div className="actions">
              <button
                className="button"
                type="button"
                data-testid="react-increment"
                onClick={() => setReactCount((value) => value + 1)}
              >
                Increment React count
              </button>
            </div>
            <div className="step-picker" role="group" aria-label="Vue step">
              <span className="step-label">Vue step prop:</span>
              {[1, 2, 5].map((value) => (
                <button
                  key={value}
                  className={value === step ? 'chip chip--active' : 'chip'}
                  type="button"
                  data-testid={`step-${value}`}
                  aria-pressed={value === step}
                  onClick={() => setStep(value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </article>

          <article className="panel panel--vue">
            <VueIsland
              component={VueCounter}
              props={{ initialCount: 3, step }}
              className="island-slot"
            />
          </article>
        </section>

        <section className="note">
          <h2>How the island is wired</h2>
          <pre className="code-block">
            <code>{`import { VueIsland } from '@israyyo/batfish/modules/vue-island';
import VueCounter from '../components/vue-counter.vue';

<VueIsland component={VueCounter} props={{ initialCount: 3, step }} />`}</code>
          </pre>
          <p>
            Batfish renders the Vue island with Vue SSR during the static build,
            so its markup is already present in the HTML. On the client,{' '}
            <code>VueIsland</code> hydrates that markup and syncs prop updates
            without remounting — view the page source to see the server-rendered
            card, then change <strong>Vue step prop</strong> above and click{' '}
            <strong>Add in Vue</strong> to see it in action.
          </p>
          <p>
            Continue to <a href="/about/">About</a> to see another React route
            in the same site.
          </p>
        </section>
      </main>
    </div>
  );
}
