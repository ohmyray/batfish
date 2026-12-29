import React from 'react';
import PropTypes from 'prop-types';
import type { BatfishLocation } from '@israyyo/batfish-types';

export function withLocation<P extends { location: BatfishLocation }>(
  Component: React.ComponentType<P>
) {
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
