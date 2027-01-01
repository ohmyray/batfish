import { defineComponent, h } from 'vue';
import { prefixUrl } from '@israyyo/batfish/modules/prefix-url';
import { useBatfishHead } from '../public/vue-head';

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

// Vue counterpart of the development-only default 404 page.
export default defineComponent({
  name: 'BatfishDefaultNotFound',
  props: {
    location: {
      type: Object,
      default: () => ({ pathname: '/' })
    }
  },
  setup(props) {
    useBatfishHead(() => ({
      title: 'Route not found',
      htmlAttributes: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' }
      ]
    }));

    return () =>
      h('div', { class: 'batfish-default-not-found' }, [
        h('style', null, STYLE_TEXT),
        h('main', { class: 'batfish-default-not-found__card' }, [
          h('p', { class: 'batfish-default-not-found__eyebrow' }, '404'),
          h(
            'h1',
            { class: 'batfish-default-not-found__title' },
            'Route not found'
          ),
          h('p', { class: 'batfish-default-not-found__copy' }, [
            "Batfish can't find a route for ",
            h(
              'code',
              { class: 'batfish-default-not-found__path' },
              props.location?.pathname || ''
            ),
            '.'
          ]),
          h(
            'a',
            {
              class: 'batfish-default-not-found__link',
              href: prefixUrl('/')
            },
            'Back to home'
          ),
          h('p', { class: 'batfish-default-not-found__hint' }, [
            "This is Batfish's default ",
            h('em', null, 'development only'),
            ' 404 page. It will not appear in production builds.'
          ]),
          h(
            'div',
            {
              class: 'batfish-default-not-found__face',
              'aria-hidden': 'true'
            },
            '(•́﹏•̀)'
          )
        ])
      ]);
  }
});
