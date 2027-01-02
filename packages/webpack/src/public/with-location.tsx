import React from 'react';
import PropTypes from 'prop-types';
import type { BatfishLocation } from '@israyyo/batfish-types';

const legacyLocationShape = PropTypes.shape({
  pathname: PropTypes.string.isRequired,
  hash: PropTypes.string,
  search: PropTypes.string
}).isRequired;

/**
 * React context used by the router to provide the current location to
 * descendants. Kept on this module so the router and the public HOC share the
 * same context instance after publishing.
 *
 * @internal
 */
export const LocationContext: React.Context<
  BatfishLocation | undefined
> | null =
  typeof (React as any).createContext === 'function'
    ? (React as any).createContext(undefined)
    : null;

/**
 * Inject an abbreviated browser `Location` object into a component's props.
 *
 * `pathname` is always available, even during static rendering, because it is
 * provided by Batfish's router. `hash` and `search` are only available in the
 * browser. The returned wrapper exposes the original component as
 * `WrappedComponent`.
 *
 * @param Component - Component that accepts a `location` prop.
 * @returns {React.ComponentType<Omit<P, 'location'>> & { WrappedComponent: React.ComponentType<P> }} The wrapped component.
 * @example
 * ```tsx
 * import React from 'react';
 * import { withLocation } from '@israyyo/batfish/modules/with-location';
 * import type { BatfishLocation } from '@israyyo/batfish';
 *
 * class MyPage extends React.Component<{ location: BatfishLocation }> {
 *   render() {
 *     const { location } = this.props;
 *     return <div>pathname: {location.pathname}</div>;
 *   }
 * }
 *
 * export default withLocation(MyPage);
 * ```
 */
export function withLocation<P extends { location: BatfishLocation }>(
  Component: React.ComponentType<P>
): React.ComponentType<Omit<P, 'location'>> & {
  WrappedComponent: React.ComponentType<P>;
} {
  let WithLocation: any;
  const Context = LocationContext;
  if (Context) {
    WithLocation = function WithLocation(props: Omit<P, 'location'>) {
      return (
        <Context.Consumer>
          {(location) =>
            React.createElement(Component, {
              ...props,
              location
            } as P)
          }
        </Context.Consumer>
      );
    };
  } else {
    // React < 16.3 only supports the legacy context API.
    WithLocation = function WithLocation(
      props: Omit<P, 'location'>,
      context: { location: BatfishLocation }
    ) {
      return React.createElement(Component, {
        ...props,
        location: context.location
      } as P);
    };
    WithLocation.contextTypes = {
      location: legacyLocationShape
    };
  }

  WithLocation.displayName = `withLocation(${
    Component.displayName || Component.name || 'Component'
  })`;
  WithLocation.WrappedComponent = Component;
  return WithLocation as React.ComponentType<Omit<P, 'location'>> & {
    WrappedComponent: React.ComponentType<P>;
  };
}
