import React from 'react';
import PropTypes from 'prop-types';

export function withLocation(Component: any) {
  function WithLocation(props: Record<string, any>, context: any) {
    return <Component location={context.location} {...props} />;
  }

  WithLocation.contextTypes = {
    location: PropTypes.shape({
      pathname: PropTypes.string.isRequired,
      hash: PropTypes.string,
      search: PropTypes.string
    }).isRequired
  };

  WithLocation.WrappedComponent = Component;
  return WithLocation;
}
