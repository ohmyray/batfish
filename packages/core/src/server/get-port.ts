import net from 'net';
import os from 'os';
import { exec } from 'child_process';
import pify from 'pify';
import chalk from 'chalk';
import getAvailablePort from 'get-port';

function getProcessIdOnPort(port: number) {
  if (process.platform === 'win32') {
    return pify(exec)('netstat -ano -p tcp | findstr :' + port).then(
      (r: any) => {
        const match = /LISTENING\s+(\d+)/i.exec(r);
        return match ? match[1] : '';
      }
    );
  }
  return pify(exec)('lsof -i:' + port + ' -P -t -sTCP:LISTEN').then((r: any) =>
    r.split('\n')[0].trim()
  );
}

function getProcessCommand(processId: number) {
  return pify(exec)('ps -o command -p ' + processId + ' | sed -n 2p').then(
    (r: any) => r.replace(/\n$/, '')
  );
}

function getProcessForPort(port: number) {
  return getProcessIdOnPort(port).then((processId: any) => {
    if (!processId) return Promise.reject(new Error('No process found'));
    if (process.platform === 'win32') {
      return { processId, command: '' };
    }
    return getProcessCommand(processId).then((command: any) => ({
      processId,
      command
    }));
  });
}

function isAvailableOnHost(port: number, host: string): Promise<boolean> {
  return new Promise((resolve: any) => {
    const server = net.createServer();
    server.unref();
    server.on('error', (error: NodeJS.ErrnoException) => {
      // Disabled or unsupported address families are not a port conflict.
      resolve(error.code !== 'EADDRINUSE');
    });
    server.listen({ port, host }, () => {
      server.close(() => resolve(true));
    });
  });
}

function getWildcardProbeHosts(): string[] {
  const hosts = ['0.0.0.0', '127.0.0.1', '::', '::1'];
  for (const addresses of Object.values(os.networkInterfaces())) {
    for (const address of addresses || []) {
      // Link-local IPv6 hosts require a scope id and are not used for
      // conflict detection.
      if (address.family === 'IPv6' && /^fe80:/i.test(address.address)) {
        continue;
      }
      hosts.push(address.address);
    }
  }
  return Array.from(new Set(hosts));
}

async function isAvailableForWildcard(port: number): Promise<boolean> {
  for (const host of getWildcardProbeHosts()) {
    if (!(await isAvailableOnHost(port, host))) return false;
  }
  return true;
}

async function getWildcardPort(preferredPort: number): Promise<number> {
  const candidate = await getAvailablePort({
    port: preferredPort,
    host: '0.0.0.0'
  });
  if (await isAvailableForWildcard(candidate)) return candidate;
  for (let attempt = 0; attempt < 20; attempt++) {
    const next = await getAvailablePort({ port: 0, host: '0.0.0.0' });
    if (next !== preferredPort && (await isAvailableForWildcard(next))) {
      return next;
    }
  }
  return getAvailablePort({ port: 0, host: '0.0.0.0' });
}

function getPort(port: number, host?: string) {
  const normalizedHost = typeof host === 'string' ? host.trim() : '';
  // Probe the exact host the server will bind to. A wildcard probe can
  // succeed while another process listens on a specific address such as
  // 127.0.0.1 (observed on both Windows and macOS), which would otherwise
  // defer the conflict to server.listen() or serve two processes on one port.
  if (
    normalizedHost &&
    normalizedHost !== '0.0.0.0' &&
    normalizedHost !== '::' &&
    normalizedHost !== '[::]'
  ) {
    return getAvailablePort({ port, host: normalizedHost });
  }
  return getWildcardPort(port);
}

function portInUsageMessages(port: number) {
  return getProcessForPort(port).then(
    ({ processId, command }: any) => [
      chalk.yellow(
        `Something is already using port ${port}. Probably:` +
          '\n' +
          `  > pid ${processId}` +
          '\n' +
          `  > ${command}`
      ),
      chalk.yellow.bold('Trying a different port ...')
    ],
    () => []
  );
}

function portInUseError(port: number) {
  return getProcessForPort(port).then(
    ({ processId, command }: any) =>
      new Error(
        `Port ${port} is already in use.` +
          `\n  > pid ${processId}` +
          (command ? `\n  > ${command}` : '')
      ),
    () => new Error(`Port ${port} is already in use.`)
  );
}
export default {
  getPort,
  portInUsageMessages,
  portInUseError
};
