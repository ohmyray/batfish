'use strict';

import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import startServer from '../packages/core/src/server/dev-server';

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
  let outputDirectory: string;

  beforeEach(() => {
    outputDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-dev-server-')
    );
    fs.writeFileSync(path.join(outputDirectory, 'index.html'), 'home page');
  });

  afterEach(() => {
    fs.rmSync(outputDirectory, { recursive: true, force: true });
  });

  function createServer() {
    return startServer(
      {
        siteBasePath: '/site',
        publicAssetsPath: 'assets',
        outputDirectory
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
    } finally {
      response?.destroy();
      request.destroy();
      server.exit();
    }
  });
});
