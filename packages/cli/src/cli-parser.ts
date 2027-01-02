import type {
  BatfishCliFlagDefinition,
  BatfishCliFlags,
  BatfishParsedCliArgs
} from '@israyyo/batfish-types';

// Lightweight replacement for meow/minimist/yargs-parser. Keeping argument
// parsing local avoids loading a large dependency tree before every command.
const FLAG_DEFINITIONS: Record<string, BatfishCliFlagDefinition> = {
  config: { type: 'string', alias: 'c' },
  verbose: { type: 'boolean', alias: 'V' },
  stats: { type: 'boolean', alias: 's' },
  host: { type: 'string' },
  port: { type: 'number', alias: 'p' },
  strictPort: { type: 'boolean' },
  open: { type: 'string' },
  debug: { type: 'boolean', alias: 'd' },
  target: { type: 'string' },
  dir: { type: 'string' },
  include: { type: 'string', alias: 'i' },
  browsers: { type: 'string', alias: 'b' }
};

const ALIASES: Record<string, string> = {};
Object.keys(FLAG_DEFINITIONS).forEach((name) => {
  const alias = FLAG_DEFINITIONS[name].alias;
  if (alias) ALIASES[alias] = name;
});

function camelCase(name: string): string {
  return name.replace(/-([a-z0-9])/g, (_, character: string) =>
    character.toUpperCase()
  );
}

function parseBoolean(value: string): boolean {
  return value !== 'false' && value !== '0';
}

function isNegativeNumber(value: string): boolean {
  return /^-?\d+(\.\d+)?$/.test(value);
}

function canBeOptionValue(
  value: string | undefined,
  definition: BatfishCliFlagDefinition
): value is string {
  return (
    value !== undefined &&
    (!value.startsWith('-') ||
      (definition.type === 'number' && isNegativeNumber(value)))
  );
}

function parseDefinitionValue(
  definition: BatfishCliFlagDefinition,
  value: string
): string | number {
  if (definition.type === 'number') {
    return value === '' ? NaN : Number(value);
  }
  return value;
}

/**
 * Parse process-style CLI arguments into positional input and typed flags.
 *
 * Supports `--flag value`, `--flag=value`, boolean `--no-flag` negation,
 * grouped short flags, `--` argument terminators, and unknown flags kept on
 * the returned `flags` object.
 *
 * @param argv - Argument list without the executable and script path.
 * @returns {BatfishParsedCliArgs} Positional input and parsed flags.
 * @example
 * ```ts
 * parseCli(['build', '--stats', '-p8080']);
 * // -> { input: ['build'], flags: { stats: true, port: 8080, ... } }
 * ```
 */
function parseCli(argv: string[]): BatfishParsedCliArgs {
  const input: string[] = [];
  const flags: BatfishCliFlags = {
    verbose: false,
    stats: false,
    debug: false
  };

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];

    if (arg === '--') {
      input.push(...argv.slice(i + 1));
      break;
    }

    if (arg.startsWith('--') && arg.length > 2) {
      const equalsIndex = arg.indexOf('=');
      const rawName =
        equalsIndex === -1 ? arg.slice(2) : arg.slice(2, equalsIndex);
      const inlineValue =
        equalsIndex === -1 ? undefined : arg.slice(equalsIndex + 1);

      if (rawName.startsWith('no-') && inlineValue === undefined) {
        flags[camelCase(rawName.slice(3))] = false;
        i += 1;
        continue;
      }

      const canonical = camelCase(rawName);
      const definition = FLAG_DEFINITIONS[canonical];

      if (definition && definition.type === 'boolean') {
        if (inlineValue !== undefined) {
          flags[canonical] = parseBoolean(inlineValue);
        } else if (
          i + 1 < argv.length &&
          (argv[i + 1] === 'true' || argv[i + 1] === 'false')
        ) {
          flags[canonical] = argv[i + 1] === 'true';
          i += 1;
        } else {
          flags[canonical] = true;
        }
        i += 1;
        continue;
      }

      if (definition) {
        let value = inlineValue;
        if (value === undefined) {
          const next = argv[i + 1];
          if (canBeOptionValue(next, definition)) {
            value = next;
            i += 1;
          } else {
            value = '';
          }
        }
        flags[canonical] = parseDefinitionValue(definition, value);
        i += 1;
        continue;
      }

      let value: string | boolean = inlineValue as string;
      if (value === undefined) {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('-')) {
          value = next;
          i += 1;
        } else {
          value = true;
        }
      }
      flags[canonical] = value;
      i += 1;
      continue;
    }

    if (arg.startsWith('-') && arg.length > 1) {
      const body = arg.slice(1);
      for (let j = 0; j < body.length; j += 1) {
        const character = body[j];
        const canonical = ALIASES[character];
        if (!canonical) {
          flags[character] = true;
          continue;
        }
        const definition = FLAG_DEFINITIONS[canonical];
        if (definition.type === 'boolean') {
          flags[canonical] = true;
          continue;
        }
        let value: string;
        if (j + 1 < body.length) {
          value = body.slice(j + 1);
          j = body.length;
        } else {
          const next = argv[i + 1];
          if (canBeOptionValue(next, definition)) {
            value = next;
            i += 1;
          } else {
            value = '';
          }
        }
        flags[canonical] = parseDefinitionValue(definition, value);
        break;
      }
      i += 1;
      continue;
    }

    input.push(arg);
    i += 1;
  }

  return { input, flags };
}

export default parseCli;
