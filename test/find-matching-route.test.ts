// @ts-nocheck
'use strict';

import { findMatchingRoute } from '../src/webpack/find-matching-route';
// This gets the mock value defined below.
import { batfishContext } from 'batfish-internal/context';

vi.mock('batfish-internal/context', () => {
  return {
    batfishContext: {
      routes: [
        {
          path: '/foo/',
          getPage: () => Promise.resolve()
        },
        {
          path: '/foo/bar/',
          getPage: () => Promise.resolve()
        },
        // Deals with internal routing.
        {
          path: '/foo/bar/baz/',
          getPage: () => Promise.resolve(),
          internalRouting: true
        },
        {
          path: '/v1.0/',
          getPage: () => Promise.resolve()
        },
        {
          path: '/parent/',
          getPage: () => Promise.resolve(),
          internalRouting: true
        },
        {
          path: '/parent/child/',
          getPage: () => Promise.resolve()
        },
        // Deals with 404.
        {
          path: '/404/',
          getPage: () => Promise.resolve(),
          is404: true
        }
      ],
      notFoundRoute: {
        path: '/404/',
        getPage: () => Promise.resolve(),
        is404: true
      }
    }
  };
});

describe('findMatchingRoute', () => {
  test('exact match', () => {
    expect(findMatchingRoute('/foo/')).toBe(batfishContext.routes[0]);
  });

  test('input lacks trailing slash', () => {
    expect(findMatchingRoute('/foo/bar')).toBe(batfishContext.routes[1]);
  });

  test('route with internal routing matches sub-routes', () => {
    expect(findMatchingRoute('/foo/bar/baz/woo')).toBe(
      batfishContext.routes[2]
    );
  });

  test('if no match is found, returns 404 route', () => {
    expect(findMatchingRoute('/bar/')).toBe(batfishContext.notFoundRoute);
  });

  test('escapes regex metacharacters in route paths', () => {
    expect(findMatchingRoute('/v1.0/')).toBe(batfishContext.routes[3]);
    expect(findMatchingRoute('/v1x0/')).toBe(batfishContext.notFoundRoute);
  });

  test('prefers a specific child route over a parent internalRouting route', () => {
    expect(findMatchingRoute('/parent/child/')).toBe(batfishContext.routes[5]);
    expect(findMatchingRoute('/parent/other/')).toBe(batfishContext.routes[4]);
  });
});
