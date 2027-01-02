import { Context } from 'cordis';
import BatfishServer from '../../../packages/core/src/cordis/services/server';

const portMocks = vi.hoisted(() => ({
  getPort: vi.fn(),
  portInUsageMessages: vi.fn(),
  portInUseError: vi.fn()
}));

vi.mock('../../../packages/core/src/server/get-port', () => ({
  default: portMocks
}));

function createServer() {
  const ctx: any = new Context();
  const notify = vi.fn();
  ctx.batfishReporter = { notify };
  return {
    server: new BatfishServer(ctx),
    reporterNotify: notify
  };
}

describe('BatfishServer.checkPort', () => {
  beforeEach(() => {
    portMocks.getPort.mockReset();
    portMocks.portInUsageMessages.mockReset();
    portMocks.portInUseError.mockReset();
  });

  test('returns the preferred port when it is available', async () => {
    portMocks.getPort.mockResolvedValue(8080);
    const { server, reporterNotify } = createServer();

    await expect(server.checkPort(8080)).resolves.toBe(8080);

    expect(portMocks.portInUsageMessages).not.toHaveBeenCalled();
    expect(portMocks.portInUseError).not.toHaveBeenCalled();
    expect(reporterNotify).not.toHaveBeenCalled();
  });

  test('reports the conflicting process and returns another port when not strict', async () => {
    portMocks.getPort.mockResolvedValue(8081);
    portMocks.portInUsageMessages.mockResolvedValue([
      'Something is already using port 8080. Probably:',
      'Trying a different port ...'
    ]);
    const notify = vi.fn();
    const { server, reporterNotify } = createServer();

    await expect(server.checkPort(8080, notify)).resolves.toBe(8081);

    expect(portMocks.portInUsageMessages).toHaveBeenCalledWith(8080);
    expect(portMocks.portInUseError).not.toHaveBeenCalled();
    expect(reporterNotify).toHaveBeenCalledWith(
      'Something is already using port 8080. Probably:'
    );
    expect(notify).toHaveBeenCalledWith('Trying a different port ...');
  });

  test('passes the configured host to the port probe', async () => {
    portMocks.getPort.mockResolvedValue(8080);
    const { server } = createServer();

    await expect(
      server.checkPort(8080, undefined, { host: '127.0.0.1' })
    ).resolves.toBe(8080);

    expect(portMocks.getPort).toHaveBeenCalledWith(8080, '127.0.0.1');
  });

  test('throws a port-in-use error when strictPort is enabled', async () => {
    portMocks.getPort.mockResolvedValue(8081);
    const error = new Error('Port 8080 is already in use.');
    portMocks.portInUseError.mockResolvedValue(error);
    const notify = vi.fn();
    const { server, reporterNotify } = createServer();

    await expect(
      server.checkPort(8080, notify, { strictPort: true })
    ).rejects.toBe(error);

    expect(portMocks.portInUseError).toHaveBeenCalledWith(8080);
    expect(portMocks.portInUsageMessages).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
    expect(reporterNotify).not.toHaveBeenCalled();
  });

  test('allows port 0 to receive an OS-assigned port even when strictPort is enabled', async () => {
    portMocks.getPort.mockResolvedValue(43210);
    const { server } = createServer();

    await expect(
      server.checkPort(0, undefined, { strictPort: true })
    ).resolves.toBe(43210);

    expect(portMocks.portInUseError).not.toHaveBeenCalled();
  });
});
