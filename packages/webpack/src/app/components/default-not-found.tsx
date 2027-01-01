import React from 'react';
import PropTypes from 'prop-types';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { withLocation } from '../../public/with-location';

const STYLE_TEXT = `
.batfish-default-not-found {
  position: fixed;
  inset: 0;
  overflow: auto;
  box-sizing: border-box;
  display: flex;
  padding: 48px 24px;
  background: #f6f8fa;
  color: #1f2328;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif;
  line-height: 1.6;
}
.batfish-default-not-found *,
.batfish-default-not-found *::before,
.batfish-default-not-found *::after {
  box-sizing: border-box;
}
.batfish-default-not-found__card {
  width: 100%;
  max-width: 560px;
  margin: auto;
  padding: 36px;
  border: 1px solid #d0d7de;
  border-radius: 16px;
  background: #ffffff;
  box-shadow: 0 12px 32px rgba(31, 35, 40, 0.08);
}
.batfish-default-not-found__eyebrow {
  margin: 0;
  color: #0969da;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.batfish-default-not-found__title {
  margin: 8px 0 12px;
  font-size: 30px;
  line-height: 1.2;
  letter-spacing: -0.02em;
}
.batfish-default-not-found__copy {
  margin: 0 0 20px;
  color: #59636e;
  overflow-wrap: anywhere;
}
.batfish-default-not-found__path {
  padding: 2px 6px;
  border-radius: 6px;
  background: #f6f8fa;
  color: #cf222e;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.92em;
  overflow-wrap: anywhere;
}
.batfish-default-not-found__link {
  display: inline-flex;
  align-items: center;
  padding: 9px 14px;
  border-radius: 8px;
  background: #0969da;
  color: #ffffff;
  font-weight: 600;
  text-decoration: none;
}
.batfish-default-not-found__link:hover {
  background: #0860ca;
}
.batfish-default-not-found__hint {
  margin: 20px 0 0;
  color: #59636e;
  font-size: 13px;
}
.batfish-default-not-found__face {
  margin-top: 24px;
  color: #8d96a0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 28px;
}
@media (prefers-color-scheme: dark) {
  .batfish-default-not-found {
    background: #0d1117;
    color: #e6edf3;
  }
  .batfish-default-not-found__card {
    border-color: #30363d;
    background: #161b22;
    box-shadow: 0 12px 32px rgba(1, 4, 9, 0.5);
  }
  .batfish-default-not-found__eyebrow {
    color: #4493f8;
  }
  .batfish-default-not-found__link {
    background: #4493f8;
  }
  .batfish-default-not-found__copy,
  .batfish-default-not-found__hint,
  .batfish-default-not-found__face {
    color: #8d96a0;
  }
  .batfish-default-not-found__path {
    background: #21262d;
    color: #ff7b72;
  }
}
`;

class DefaultNotFound extends React.Component<any, any> {
  static propTypes = {
    location: PropTypes.shape({ pathname: PropTypes.string.isRequired })
      .isRequired
  };

  render() {
    return (
      <div className="batfish-default-not-found">
        <style>{STYLE_TEXT}</style>
        <main className="batfish-default-not-found__card">
          <p className="batfish-default-not-found__eyebrow">404</p>
          <h1 className="batfish-default-not-found__title">Route not found</h1>
          <p className="batfish-default-not-found__copy">
            Batfish can't find a route for{' '}
            <code className="batfish-default-not-found__path">
              {this.props.location.pathname}
            </code>
            .
          </p>
          <a className="batfish-default-not-found__link" href={prefixUrl('/')}>
            Back to home
          </a>
          <p className="batfish-default-not-found__hint">
            This is Batfish's default <em>development only</em> 404 page. It
            will not appear in production builds.
          </p>
          <div className="batfish-default-not-found__face" aria-hidden={true}>
            (•́﹏•̀)
          </div>
        </main>
      </div>
    );
  }
}

export default withLocation(DefaultNotFound);
