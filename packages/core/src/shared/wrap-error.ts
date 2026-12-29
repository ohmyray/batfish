'use strict';

function wrapError(
  error: any,
  WrapperErrorType: any,
  additionalProperties?: any
) {
  const typedError = new WrapperErrorType(error.message);
  typedError.originalError = error;
  Object.assign(typedError, additionalProperties);
  return typedError;
}

export default wrapError;
