import React from 'react';
import { Router } from '../routing/router';
import ApplicationWrapper from 'batfish-internal/application-wrapper';

export class BatfishApp extends React.Component<any, any> {
  shouldComponentUpdate() {
    return false;
  }

  render() {
    return (
      <ApplicationWrapper>
        <Router
          startingPath={this.props.startingPath}
          startingComponent={this.props.pageModule.component}
          startingProps={this.props.pageModule.props}
        />
      </ApplicationWrapper>
    );
  }
}
