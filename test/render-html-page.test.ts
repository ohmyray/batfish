// @ts-nocheck
'use strict';

import { unescape } from 'lodash-es';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { renderHtmlPage } from '../src/webpack/render-html-page';

vi.mock('react-helmet', () => {
  const mockHelmetHead = {
    htmlAttributes: {
      toComponent: vi.fn(() => 'htmlAttributes.mockToComponent')
    },
    bodyAttributes: {
      toComponent: vi.fn(() => 'bodyAttributes.mockToComponent')
    },
    title: { toString: vi.fn(() => 'title.mockToString') },
    base: { toString: vi.fn(() => 'base.mockToString') },
    meta: { toString: vi.fn(() => 'meta.mockToString') },
    link: { toString: vi.fn(() => 'link.mockToString') },
    script: { toString: vi.fn(() => 'script.mockToString') },
    style: { toString: vi.fn(() => 'style.mockToString') }
  };

  return {
    Helmet: { renderStatic: vi.fn(() => mockHelmetHead) }
  };
});

vi.mock('batfish-internal/application-wrapper', () => {
  const { omit } = require('lodash-es');
  const React = require('react');
  return {
    default: function ApplicationWrapper(props) {
      return React.createElement(
        'div',
        { id: 'application-wrapper' },
        JSON.stringify(omit(props, ['children']), null, 2),
        props.children
      );
    }
  };
});

vi.mock('../src/webpack/router', () => {
  const { omit } = require('lodash-es');
  const React = require('react');
  return {
    Router: function Router(props) {
      return React.createElement(
        'div',
        {
          id: 'router',
          'data-props': JSON.stringify(omit(props, ['children']), null, 2)
        },
        props.children
      );
    }
  };
});

vi.mock('../src/webpack/static-html-page', () => {
  const { omit } = require('lodash-es');
  const React = require('react');
  return {
    StaticHtmlPage: function StaticHtmlPage(props) {
      return React.createElement(
        'div',
        {
          id: 'static-html-page',
          'data-props': JSON.stringify(omit(props, ['children']), null, 2)
        },
        props.children
      );
    }
  };
});

describe('renderHtmlPage', () => {
  let mockRoute;
  let mockPageModule;

  beforeEach(() => {
    mockPageModule = {
      component: () => React.createElement('div', {}, 'Mock component'),
      props: 'mockPageModule.props'
    };
    mockRoute = {
      path: '/mock/route/path/',
      getPage: vi.fn(() => Promise.resolve(mockPageModule))
    };
  });

  test('gives us what we want', () => {
    return renderHtmlPage({
      route: mockRoute,
      inlineJsScripts: 'inline-js-scripts',
      css: 'css',
      appendToBody: ['append', 'to', 'body']
    }).then((html) => {
      expect(unescape(html)).toMatchSnapshot();
    });
  });

  test('registers errors from React.renderToString errors', () => {
    const expectedError = new Error();
    vi.spyOn(ReactDOMServer, 'renderToString').mockImplementation(() => {
      throw expectedError;
    });
    return renderHtmlPage({
      route: mockRoute,
      inlineJsScripts: 'inline-js-scripts',
      css: 'css',
      appendToBody: ['append', 'to', 'body']
    }).then(
      () => {
        throw new Error('should have errored');
      },
      (error) => {
        expect(error).toBe(expectedError);
        ReactDOMServer.renderToString.mockRestore();
      }
    );
  });

  test('registers errors from React.renderToStaticMarkup errors', () => {
    const expectedError = new Error();
    vi.spyOn(ReactDOMServer, 'renderToStaticMarkup').mockImplementation(() => {
      throw expectedError;
    });
    return renderHtmlPage({
      route: mockRoute,
      inlineJsScripts: 'inline-js-scripts',
      css: 'css',
      appendToBody: ['append', 'to', 'body']
    }).then(
      () => {
        throw new Error('should have errored');
      },
      (error) => {
        expect(error).toBe(expectedError);
        ReactDOMServer.renderToStaticMarkup.mockRestore();
      }
    );
  });
  test('SPA mode', () => {
    return renderHtmlPage({
      route: mockRoute,
      inlineJsScripts: 'inline-js-scripts',
      css: 'css',
      appendToBody: ['append', 'to', 'body'],
      spa: true
    }).then((html) => {
      expect(unescape(html)).toMatchSnapshot();
    });
  });
});
