'use strict';

import chalk from 'chalk';
import wrapError from './wrap-error';
import errorTypes from './error-types';

// Special logging for PostCSS errors. Makes them very easy to understand.
/** @returns {never} */
function rethrowPostcssError(error) {
  error.message = `${chalk.yellow('PostCSS error:')} ${error.message}`;
  if (error.name === 'CssSyntaxError') {
    error.message = error.message + '\n' + error.showSourceCode();
  }
  const typedError = wrapError(error, errorTypes.CssCompilationError);
  throw typedError;
}

export default rethrowPostcssError;
