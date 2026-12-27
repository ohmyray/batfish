'use strict';

import net from 'net';
import { exec } from 'child_process';
import pify from 'pify';
import chalk from 'chalk';
import getIPv4Port from 'get-port';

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

function isAvailableOnIPv6(port: number): Promise<boolean> {
  return new Promise((resolve: any) => {
    const server = net.createServer();
    server.unref();
    server.on('error', (error: NodeJS.ErrnoException) => {
      // IPv6 disabled or unsupported is not a port conflict.
      resolve(error.code !== 'EADDRINUSE');
    });
    server.listen({ port, host: '::' }, () => {
      server.close(() => resolve(true));
    });
  });
}

function getPort(port: number) {
  // adding ipv4 host is necessary as node defaults
  // to using ipv6 host which leads to false positives
  // ref: https://github.com/sindresorhus/get-port/issues/8
  return getIPv4Port({ port, host: '0.0.0.0' }).then(
    (availablePort: number) => {
      if (availablePort !== port) return availablePort;
      return isAvailableOnIPv6(port).then((available: boolean) =>
        available ? port : getIPv4Port({ port: 0, host: '0.0.0.0' })
      );
    }
  );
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
export default {
  getPort,
  portInUsageMessages
};
