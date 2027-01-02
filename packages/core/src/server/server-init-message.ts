import type { BatfishConfig } from '@israyyo/batfish-types';

import chalk from 'chalk';
import path from 'path';
import address from 'address';
import joinUrlParts from '../shared/utils/join-url-parts';

// Log some things when BrowserSync starts.
// Using this to replace BrowserSync's regular logging to ensure the
// base is included and users know where to go.g
export type ServerInitMessageMode = 'development' | 'static';

function isWildcardHost(host: string): boolean {
  return host === '0.0.0.0' || host === '::' || host === '[::]';
}

function formatHostForUrl(host: string): string {
  return host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
}

function serverInitMessage(
  batfishConfig: BatfishConfig,
  actualPort: number,
  mode: ServerInitMessageMode = 'development'
) {
  const configuredHost =
    mode === 'development' && typeof batfishConfig.host === 'string'
      ? batfishConfig.host.trim()
      : '';
  const usesWildcardHost = !configuredHost || isWildcardHost(configuredHost);
  const displayHost = usesWildcardHost
    ? 'localhost'
    : formatHostForUrl(configuredHost);
  const localUrl = joinUrlParts(
    `http://${displayHost}:${actualPort}`,
    batfishConfig.base,
    ''
  );
  const chevron = chalk.green.bold('>');
  const isStatic = mode === 'static';
  let result = isStatic
    ? `Static preview server ready.`
    : `Development server ready.`;
  result += `\n  ${chevron} Access your site at ${chalk.bold.magenta.underline(
    localUrl
  )}`;

  const ip = usesWildcardHost ? address.ip() : undefined;
  if (ip) {
    const externalUrl = joinUrlParts(
      `http://${ip}:${actualPort}`,
      batfishConfig.base,
      ''
    );
    result += `\n  ${chevron} Available externally at ${chalk.magenta(
      externalUrl
    )}`;
  }

  const filesLocation = path.relative(process.cwd(), batfishConfig.outDir);
  result += `\n  ${chevron} ${
    isStatic ? 'Serving built files from' : 'Compiled files are in'
  } ${chalk.cyan(filesLocation)}`;
  return result;
}

export default serverInitMessage;
