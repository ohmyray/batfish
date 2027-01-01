import React from 'react';
import { Router } from '../routing/router';
import ApplicationWrapper from 'batfish-internal/application-wrapper';

export class BatfishApp extends React.Component<any, any> {
  shouldComponentUpdate(nextProps: any) {
    return (
      nextProps.pageModule !== this.props.pageModule ||
      nextProps.startingPath !== this.props.startingPath
    );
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
