'use strict';

function wrapError(error, WrapperErrorType, additionalProperties?: any) {
  const typedError = new WrapperErrorType(error.message);
  typedError.originalError = error;
  Object.assign(typedError, additionalProperties);
  return typedError;
}

export default wrapError;
