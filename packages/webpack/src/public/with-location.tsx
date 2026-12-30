import React from 'react';
import PropTypes from 'prop-types';
import type { BatfishLocation } from '@israyyo/batfish-types';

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
  function WithLocation(
    props: Omit<P, 'location'>,
    context: { location: BatfishLocation }
  ) {
    const componentProps = {
      ...props,
      location: context.location
    } as P;
    return <Component {...componentProps} />;
  }

  WithLocation.contextTypes = {
    location: PropTypes.shape({
      pathname: PropTypes.string.isRequired,
      hash: PropTypes.string,
      search: PropTypes.string
    }).isRequired
  };

  WithLocation.WrappedComponent = Component;
  return WithLocation as React.ComponentType<Omit<P, 'location'>> & {
    WrappedComponent: React.ComponentType<P>;
  };
}
