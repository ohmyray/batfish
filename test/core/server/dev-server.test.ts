import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import startServer from '../../../packages/core/src/server/dev-server';

function httpGet(
  url: string
): Promise<{ status: number | undefined; body: string }> {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, body }));
      })
      .on('error', reject);
  });
}

function waitFor(predicate: () => boolean, timeout = 2000): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const check = () => {
      if (predicate()) {
        resolve();
        return;
      }
      if (Date.now() - started > timeout) {
        reject(new Error('Timed out waiting for condition'));
        return;
      }
      setTimeout(check, 10);
    };
    check();
  });
}

describe('development server', () => {
  let outDir: string;

  beforeEach(() => {
    outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-dev-server-'));
    fs.writeFileSync(path.join(outDir, 'index.html'), 'home page');
  });

  afterEach(() => {
    fs.rmSync(outDir, { recursive: true, force: true });
  });

  function createServer() {
    return startServer(
      {
        base: '/site',
        assetsDir: 'assets',
        outDir
      } as any,
      0
    );
  }

  test('serves the static output directory under the site base path', async () => {
    const server = await createServer();
    try {
      const result = await httpGet(`http://127.0.0.1:${server.port}/site/`);
      expect(result.status).toBe(200);
      expect(result.body).toBe('home page');
    } finally {
      server.exit();
    }
  });

  test('listens on the configured host', async () => {
    const server = await startServer(
      {
        base: '/site',
        assetsDir: 'assets',
        outDir,
        host: '127.0.0.1'
      } as any,
      0
    );
    try {
      const result = await httpGet(`http://127.0.0.1:${server.port}/site/`);
      expect(result.status).toBe(200);
      expect(result.body).toBe('home page');
    } finally {
      server.exit();
    }
  });

  test('assigns a fresh instance id when the development server restarts', async () => {
    const readInstanceId = (port: number) =>
      new Promise<string>((resolve, reject) => {
        const request = http.get(
          `http://127.0.0.1:${port}/site/assets/_batfish/live-reload`,
          (res) => {
            let received = '';
            res.setEncoding('utf8');
            res.on('data', (chunk: string) => {
              received += chunk;
              const match = received.match(/event: server\ndata: ([^\n]+)/);
              if (!match) return;
              res.destroy();
              request.destroy();
              resolve(JSON.parse(match[1]).instanceId);
            });
          }
        );
        request.on('error', (error) => {
          if (error.message.includes('aborted')) return;
          reject(error);
        });
      });
    const firstServer = await createServer();
    const secondServer = await createServer();
    try {
      firstServer.markReady?.();
      secondServer.markReady?.();
      const [firstId, secondId] = await Promise.all([
        readInstanceId(firstServer.port),
        readInstanceId(secondServer.port)
      ]);
      expect(firstId).not.toBe(secondId);
    } finally {
      firstServer.exit();
      secondServer.exit();
    }
  });

  test('streams reload events over Server-Sent Events', async () => {
    const server = await createServer();
    let received = '';
    let response: http.IncomingMessage | undefined;
    const request = http.get(
      `http://127.0.0.1:${server.port}/site/assets/_batfish/live-reload`,
      (res) => {
        response = res;
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          received += chunk;
        });
      }
    );
    try {
      await waitFor(() => received.includes('retry: 500'));
      expect(response?.statusCode).toBe(200);
      expect(response?.headers['content-type']).toContain('text/event-stream');
      expect(received).not.toContain('event: server');
      server.markReady?.();
      await waitFor(() => received.includes('event: server'));
      const serverFrame = received.match(/event: server\ndata: ([^\n]+)/);
      expect(serverFrame).not.toBeNull();
      expect(typeof JSON.parse(serverFrame![1]).instanceId).toBe('string');
      expect(JSON.parse(serverFrame![1]).instanceId.length).toBeGreaterThan(0);

      server.reload({ type: 'css', path: 'batfish-styles.css' });
      await waitFor(() => received.includes('event: css'));
      expect(received).toContain(
        'data: {"type":"css","path":"batfish-styles.css"}'
      );

      server.reload({ type: 'reload' });
      await waitFor(() => received.includes('event: reload'));
      expect(received).toContain('data: {"type":"reload"}');

      server.reload({ type: 'reload', routes: ['/site/guide/'] });
      await waitFor(() => received.includes('/site/guide/'));
      expect(received).toContain(
        'data: {"type":"reload","routes":["/site/guide/"]}'
      );

      server.reload({
        type: 'overlay',
        errors: [{ message: 'Unexpected token', file: 'src/App.tsx' }]
      });
      await waitFor(() => received.includes('event: overlay'));
      expect(received).toContain(
        'data: {"type":"overlay","errors":[{"message":"Unexpected token","file":"src/App.tsx"}]}'
      );
    } finally {
      response?.destroy();
      request.destroy();
      server.exit();
    }
  });

  test('includes the latest compilation hash in server events for new pages', async () => {
    const server = await createServer();
    const readServerEvent = () =>
      new Promise<any>((resolve, reject) => {
        const request = http.get(
          `http://127.0.0.1:${server.port}/site/assets/_batfish/live-reload`,
          (res) => {
            let received = '';
            res.setEncoding('utf8');
            res.on('data', (chunk: string) => {
              received += chunk;
              const match = received.match(/event: server\ndata: ([^\n]+)/);
              if (!match) return;
              res.destroy();
              request.destroy();
              resolve(JSON.parse(match[1]));
            });
          }
        );
        request.on('error', (error) => {
          if (error.message.includes('aborted')) return;
          reject(error);
        });
      });
    try {
      server.markReady?.('hash-a');
      expect((await readServerEvent()).hash).toBe('hash-a');

      server.markReady?.('hash-b');
      expect((await readServerEvent()).hash).toBe('hash-b');

      server.reload({ type: 'hmr', hash: 'hash-c' });
      expect((await readServerEvent()).hash).toBe('hash-c');
    } finally {
      server.exit();
    }
  });

  test('reloads reconnecting SSE clients that missed events', async () => {
    const server = await createServer();
    type Stream = {
      received: string;
      response?: http.IncomingMessage;
      request?: http.ClientRequest;
    };
    const openStream = (
      suffix = '',
      headers: Record<string, string> = {}
    ): Stream => {
      const stream: Stream = { received: '' };
      stream.request = http.get(
        `http://127.0.0.1:${server.port}/site/assets/_batfish/live-reload${suffix}`,
        { headers },
        (res) => {
          stream.response = res;
          res.setEncoding('utf8');
          res.on('data', (chunk: string) => {
            stream.received += chunk;
          });
        }
      );
      return stream;
    };
    const closeStream = (stream: Stream) => {
      stream.response?.destroy();
      stream.request?.destroy();
    };
    const streams: Stream[] = [];
    try {
      const first = openStream();
      streams.push(first);
      await waitFor(() => first.received.includes('retry: 500'));
      server.markReady?.();
      await waitFor(() => first.received.includes('event: server'));
      expect(first.received).toContain('\nid: 0\n\n');
      server.reload({ type: 'css', path: 'batfish-styles.css' });
      await waitFor(() => first.received.includes('event: css'));
      expect(first.received).toContain(
        'data: {"type":"css","path":"batfish-styles.css"}\nid: 1\n\n'
      );
      closeStream(first);

      // Nobody is connected for this update, so reconnects that last saw
      // event 1 must catch up with a reload.
      server.reload({ type: 'hmr', hash: 'missed-update' });
      const headerReconnect = openStream('', { 'Last-Event-ID': '1' });
      streams.push(headerReconnect);
      await waitFor(() => headerReconnect.received.includes('event: reload'));
      expect(headerReconnect.received).toContain(
        'event: reload\ndata: {"type":"reload"}\nid: 2\n\n'
      );
      expect(headerReconnect.received).toContain('"hash":"missed-update"');

      const queryReconnect = openStream('?since=1');
      streams.push(queryReconnect);
      await waitFor(() => queryReconnect.received.includes('event: reload'));
      expect(queryReconnect.received).toContain(
        'event: reload\ndata: {"type":"reload"}\nid: 2\n\n'
      );

      const upToDateQuery = openStream('?since=2');
      streams.push(upToDateQuery);
      await waitFor(() => upToDateQuery.received.includes('event: server'));
      const upToDateHeader = openStream('?since=0', {
        'Last-Event-ID': '2'
      });
      streams.push(upToDateHeader);
      await waitFor(() => upToDateHeader.received.includes('event: server'));
      const freshClient = openStream();
      streams.push(freshClient);
      await waitFor(() => freshClient.received.includes('event: server'));
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(upToDateQuery.received).not.toContain('event: reload');
      expect(upToDateHeader.received).not.toContain('event: reload');
      expect(freshClient.received).not.toContain('event: reload');
    } finally {
      streams.forEach(closeStream);
      server.exit();
    }
  });
});

describe('development server middleware and HMR events', () => {
  let outDir: string;

  beforeEach(() => {
    outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'batfish-dev-server-'));
    fs.writeFileSync(path.join(outDir, 'index.html'), 'home page');
  });

  afterEach(() => {
    fs.rmSync(outDir, { recursive: true, force: true });
  });

  test('runs registered middleware before static files and can be removed', async () => {
    const server = await startServer(
      { base: '/site', assetsDir: 'assets', outDir } as any,
      0
    );
    const calls: string[] = [];
    try {
      const remove = server.use!((req: any, res: any, next: any) => {
        calls.push(req.url);
        if (req.url === '/site/assets/trigger') {
          res.statusCode = 200;
          res.end('triggered');
          return;
        }
        next();
      });
      const handled = await httpGet(
        `http://127.0.0.1:${server.port}/site/assets/trigger`
      );
      expect(handled).toEqual({ status: 200, body: 'triggered' });
      const staticPage = await httpGet(`http://127.0.0.1:${server.port}/site/`);
      expect(staticPage).toEqual({ status: 200, body: 'home page' });
      expect(calls).toContain('/site/assets/trigger');
      expect(calls).toContain('/site/');
      if (typeof remove !== 'function') {
        throw new Error(
          'Expected middleware registration to return a disposer'
        );
      }

      remove();
      const afterRemove = await httpGet(
        `http://127.0.0.1:${server.port}/site/assets/trigger`
      );
      expect(afterRemove.status).toBe(404);
    } finally {
      server.exit();
    }
  });

  test('replays the latest overlay event to newly connected SSE clients', async () => {
    const server = await startServer(
      { base: '/site', assetsDir: 'assets', outDir } as any,
      0
    );
    const openStream = () => {
      const stream = {
        received: '',
        response: undefined as http.IncomingMessage | undefined,
        request: undefined as http.ClientRequest | undefined
      };
      stream.request = http.get(
        `http://127.0.0.1:${server.port}/site/assets/_batfish/live-reload`,
        (res) => {
          stream.response = res;
          res.setEncoding('utf8');
          res.on('data', (chunk: string) => {
            stream.received += chunk;
          });
        }
      );
      return stream;
    };
    const closeStream = (stream: ReturnType<typeof openStream>) => {
      stream.response?.destroy();
      stream.request?.destroy();
    };
    const streams: Array<ReturnType<typeof openStream>> = [];
    try {
      const first = openStream();
      streams.push(first);
      await waitFor(() => first.received.includes('retry: 500'));
      server.markReady?.();
      await waitFor(() => first.received.includes('event: server'));
      const firstInstance = first.received.match(
        /event: server\ndata: ([^\n]+)/
      )![1];

      server.reload({
        type: 'overlay',
        errors: [{ message: 'Unclosed block', file: 'src/styles.css' }]
      });
      await waitFor(() => first.received.includes('Unclosed block'));

      const second = openStream();
      streams.push(second);
      await waitFor(
        () =>
          second.received.includes('event: server') &&
          second.received.includes('Unclosed block')
      );
      expect(second.received.match(/event: server\ndata: ([^\n]+)/)![1]).toBe(
        firstInstance
      );
      expect(second.received).toContain(
        'event: overlay\ndata: {"type":"overlay","errors":[{"message":"Unclosed block","file":"src/styles.css"}]}'
      );

      server.reload({ type: 'overlay', errors: [] });
      await waitFor(() => first.received.includes('"errors":[]'));
      await waitFor(() => second.received.includes('"errors":[]'));

      const third = openStream();
      streams.push(third);
      await waitFor(() => third.received.includes('"errors":[]'));
      expect(third.received).toContain(
        'event: overlay\ndata: {"type":"overlay","errors":[]}'
      );
      expect(third.received).not.toContain('Unclosed block');
    } finally {
      streams.forEach(closeStream);
      server.exit();
    }
  });

  test('streams hmr events with payload data', async () => {
    const server = await startServer(
      { base: '/site', assetsDir: 'assets', outDir } as any,
      0
    );
    let received = '';
    let response: http.IncomingMessage | undefined;
    const request = http.get(
      `http://127.0.0.1:${server.port}/site/assets/_batfish/live-reload`,
      (res) => {
        response = res;
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          received += chunk;
        });
      }
    );
    try {
      await waitFor(() => received.includes('retry: 500'));
      server.reload({ type: 'hmr', hash: 'abc123' });
      await waitFor(() => received.includes('event: hmr'));
      expect(received).toContain('data: {"type":"hmr","hash":"abc123"}');
      server.reload({ type: 'hmr', hash: 'def456', routes: ['/site/guide/'] });
      await waitFor(() => received.includes('def456'));
      expect(received).toContain(
        'data: {"type":"hmr","hash":"def456","routes":["/site/guide/"]}'
      );
    } finally {
      response?.destroy();
      request.destroy();
      server.exit();
    }
  });
});
