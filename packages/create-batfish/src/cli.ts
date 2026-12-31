import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scaffoldDocsProject, type DocsFramework } from './index';

export interface CliIo {
  cwd?: string;
  stdout?: (text: string) => void;
  stderr?: (text: string) => void;
  installDependencies?: (targetDir: string) => boolean;
}

interface ParsedCliArgs {
  directory?: string;
  title?: string;
  framework?: DocsFramework;
  install: boolean;
  help: boolean;
  version: boolean;
  error?: string;
}

const packageRoot = fileURLToPath(new URL('..', import.meta.url));

function readVersion(): string {
  const packageJson = JSON.parse(
    fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8')
  );
  return packageJson.version;
}

function usageText(): string {
  return `Create a simple Batfish documentation site.

Usage
  npm create @israyyo/batfish@latest [directory] [options]

Options
  --title <title>   Site title shown in the header and document title
  --vue             Create a Vue documentation starter (default: React)
  --framework <name>  Framework to use: react or vue
  --install         Install dependencies after creating the project
  -h, --help        Show this help message
  -v, --version     Show the create-batfish version

Examples
  npm create @israyyo/batfish@latest my-docs
  npm create @israyyo/batfish@latest my-docs --title "Acme Docs"
  npm create @israyyo/batfish@latest my-vue-docs --vue
  npm create @israyyo/batfish@latest my-docs --install
`;
}

export function parseArgs(args: string[]): ParsedCliArgs {
  const parsed: ParsedCliArgs = {
    install: false,
    help: false,
    version: false
  };

  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '-h' || arg === '--help') {
      parsed.help = true;
    } else if (arg === '-v' || arg === '--version') {
      parsed.version = true;
    } else if (arg === '--install') {
      parsed.install = true;
    } else if (arg === '--vue') {
      parsed.framework = 'vue';
    } else if (arg === '--framework') {
      const value = args[index + 1];
      if (value !== 'react' && value !== 'vue') {
        parsed.error =
          'Missing or invalid value for --framework. Use react or vue.';
        return parsed;
      }
      parsed.framework = value;
      index++;
    } else if (arg === '--title') {
      const value = args[index + 1];
      if (!value || value.startsWith('-')) {
        parsed.error = 'Missing value for --title.';
        return parsed;
      }
      parsed.title = value;
      index++;
    } else if (arg.startsWith('--title=')) {
      const value = arg.slice('--title='.length);
      if (!value) {
        parsed.error = 'Missing value for --title.';
        return parsed;
      }
      parsed.title = value;
    } else if (arg.startsWith('--framework=')) {
      const value = arg.slice('--framework='.length);
      if (value !== 'react' && value !== 'vue') {
        parsed.error = 'Invalid value for --framework. Use react or vue.';
        return parsed;
      }
      parsed.framework = value;
    } else if (arg === '--') {
      continue;
    } else if (arg.startsWith('-')) {
      parsed.error = `Unknown option: ${arg}`;
      return parsed;
    } else if (parsed.directory === undefined) {
      parsed.directory = arg;
    } else {
      parsed.error = `Unexpected argument: ${arg}`;
      return parsed;
    }
  }

  return parsed;
}

function detectPackageManager(): string {
  const userAgent = process.env.npm_config_user_agent || '';
  if (userAgent.startsWith('pnpm/')) return 'pnpm';
  if (userAgent.startsWith('yarn/')) return 'yarn';
  if (userAgent.startsWith('bun/')) return 'bun';
  return 'npm';
}

function defaultInstallDependencies(targetDir: string): boolean {
  const packageManager = detectPackageManager();
  const result = spawnSync(packageManager, ['install'], {
    cwd: targetDir,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });
  return !result.error && result.status === 0;
}

function formatDirectory(cwd: string, targetDir: string): string {
  const relative = path.relative(cwd, targetDir);
  if (!relative) return '.';
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return targetDir;
  }
  return relative.split(path.sep).join('/');
}

export function runCli(args: string[], io: CliIo = {}): number {
  const cwd = io.cwd || process.cwd();
  const stdout = io.stdout || ((text: string) => console.log(text));
  const stderr = io.stderr || ((text: string) => console.error(text));
  const parsed = parseArgs(args);

  if (parsed.error) {
    stderr(`Error: ${parsed.error}`);
    stderr('');
    stderr(usageText());
    return 2;
  }

  if (parsed.help) {
    stdout(usageText());
    return 0;
  }

  if (parsed.version) {
    stdout(readVersion());
    return 0;
  }

  const targetDir = path.resolve(cwd, parsed.directory || 'batfish-docs');

  let result;
  try {
    result = scaffoldDocsProject({
      targetDir,
      siteTitle: parsed.title,
      framework: parsed.framework
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    stderr(`Error: ${message}`);
    return 1;
  }

  const displayDirectory = formatDirectory(cwd, result.targetDir);
  stdout(
    `Created a Batfish ${
      result.framework === 'vue' ? 'Vue ' : ''
    }docs site in ${displayDirectory}`
  );

  if (parsed.install) {
    stdout('');
    stdout('Installing dependencies...');
    const install = io.installDependencies || defaultInstallDependencies;
    if (!install(result.targetDir)) {
      stderr('');
      stderr(
        'Failed to install dependencies. Run "npm install" manually in the project directory.'
      );
      return 1;
    }
  }

  stdout('');
  stdout('Next steps:');
  stdout(`  cd ${displayDirectory}`);
  if (!parsed.install) {
    stdout('  npm install');
  }
  stdout('  npm run dev');
  stdout('');
  return 0;
}
