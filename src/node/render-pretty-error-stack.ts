'use strict';

import PrettyError from 'pretty-error';

const prettyError = new PrettyError();

function renderPrettyErrorStack(error: any) {
  return prettyError.render(error);
}

export default renderPrettyErrorStack;
