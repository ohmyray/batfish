'use strict';

import fasterror from 'fasterror';
import { BatfishErrorType } from '@israyyo/batfish-types';

const errorTypes = Object.freeze({
  ConfigFatalError: fasterror(BatfishErrorType.ConfigFatalError),
  ConfigValidationError: fasterror(BatfishErrorType.ConfigValidationError),
  WebpackFatalError: fasterror(BatfishErrorType.WebpackFatalError),
  WebpackCompilationError: fasterror(BatfishErrorType.WebpackCompilationError),
  WebpackNodeParseError: fasterror(BatfishErrorType.WebpackNodeParseError),
  WebpackNodeExecutionError: fasterror(
    BatfishErrorType.WebpackNodeExecutionError
  ),
  CssCompilationError: fasterror(BatfishErrorType.CssCompilationError),
  FrontMatterError: fasterror(BatfishErrorType.FrontMatterError)
});

export default errorTypes;
