'use strict';

import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import connect from 'connect';
import serverStaticMiddleware from '../packages/core/src/server/middleware/static-server-middleware';
import { asMock } from './test-util/mock';
const mockfs = asMock(fs);
const mockhttp = asMock(http);
const mockserverStaticMiddleware = asMock(serverStaticMiddleware);

function request(
  port: number,
  requestPath: string
): Promise<{ status: number | undefined; body: string }> {
  return new Promise((resolve, reject) => {
    mockhttp
      .get({ hostname: '127.0.0.1', port, path: requestPath }, (res: any) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: any) => {
          body += chunk;
        });
        res.on('end', () => resolve({ status: res.statusCode, body }));
      })
      .on('error', reject);
  });
}

describe('static server middleware', () => {
  let outputDirectory: string;
  let server: http.Server;

  beforeEach(async () => {
    outputDirectory = mockfs.mkdtempSync(
      path.join(os.tmpdir(), 'batfish-static-')
    );
    mockfs.writeFileSync(path.join(outputDirectory, 'index.html'), 'home page');
    mockfs.writeFileSync(
      path.join(outputDirectory, '404.html'),
      '<h1>Not found</h1>'
    );
    const app = connect();
    mockserverStaticMiddleware(
      { siteBasePath: '', outputDirectory, spa: false },
      {}
    ).forEach((middleware: any) => app.use(middleware));
    server = mockhttp.createServer(app);
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', () => resolve())
    );
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    mockfs.rmSync(outputDirectory, { recursive: true, force: true });
  });

  test('serves existing files', async () => {
    const result = await request((server.address() as any).port, '/');
    expect(result.status).toBe(200);
    expect(result.body).toBe('home page');
  });

  test('serves the generated 404 page for unknown routes', async () => {
    const result = await request((server.address() as any).port, '/missing/');
    expect(result.status).toBe(404);
    expect(result.body).toBe('<h1>Not found</h1>');
  });

  test('falls through when no 404 page exists', async () => {
    mockfs.rmSync(path.join(outputDirectory, '404.html'));
    const result = await request((server.address() as any).port, '/missing/');
    expect(result.status).toBe(404);
    expect(result.body).not.toContain('<h1>Not found</h1>');
  });
});
