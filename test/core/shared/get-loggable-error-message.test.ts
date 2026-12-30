import stripAnsi from 'strip-ansi';
import getLoggableErrorMessage from '../../../packages/core/src/shared/errors/get-loggable-error-message';
import errorTypes from '../../../packages/core/src/shared/errors/error-types';

describe('getLoggableErrorMessage', () => {
  test('handles WebpackCompilationError without stats', () => {
    const error = new errorTypes.WebpackCompilationError('fatal compilation');
    const message = stripAnsi(String(getLoggableErrorMessage(error)));
    expect(message).toContain('Webpack compilation error');
    expect(message).toContain('fatal compilation');
  });

  test('renders stats when available', () => {
    const error = new errorTypes.WebpackCompilationError('failed');
    error.stats = { toString: () => 'detailed stats' };
    const message = stripAnsi(String(getLoggableErrorMessage(error)));
    expect(message).toContain('detailed stats');
  });
});
