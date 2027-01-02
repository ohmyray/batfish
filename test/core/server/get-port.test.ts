import net from 'node:net';
import getPortHelpers from '../../../packages/core/src/server/get-port';

function listenOnRandomPort(
  host = '0.0.0.0'
): Promise<{ server: net.Server; port: number }> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, host, () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('Expected a TCP address'));
        return;
      }
      resolve({ server, port: address.port });
    });
  });
}

describe('port helpers', () => {
  test('detects conflicts on a specific loopback host and selects another port', async () => {
    const { server, port } = await listenOnRandomPort('127.0.0.1');
    try {
      const nextPort = await getPortHelpers.getPort(port, '127.0.0.1');
      expect(nextPort).not.toBe(port);
      expect(nextPort).toBeGreaterThan(0);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test('detects loopback conflicts when probing for a wildcard host', async () => {
    const { server, port } = await listenOnRandomPort('127.0.0.1');
    try {
      const nextPort = await getPortHelpers.getPort(port);
      expect(nextPort).not.toBe(port);
      const nextWildcardPort = await getPortHelpers.getPort(port, '0.0.0.0');
      expect(nextWildcardPort).not.toBe(port);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  test('strict port errors identify the occupied port', async () => {
    const { server, port } = await listenOnRandomPort();
    try {
      const error = await getPortHelpers.portInUseError(port);
      expect(error).toBeInstanceOf(Error);
      expect(error.message.startsWith(`Port ${port} is already in use.`)).toBe(
        true
      );
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
