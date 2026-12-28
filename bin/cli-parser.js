'use strict';

// Lightweight replacement for meow/minimist/yargs-parser. Keeping argument
// parsing local avoids loading a large dependency tree before every command.

const FLAG_DEFINITIONS = {
  config: { type: 'string', alias: 'c' },
  verbose: { type: 'boolean', alias: 'V' },
  stats: { type: 'boolean', alias: 's' },
  port: { type: 'number', alias: 'p' },
  debug: { type: 'boolean', alias: 'd' },
  target: { type: 'string' },
  dir: { type: 'string' },
  include: { type: 'string', alias: 'i' },
  browsers: { type: 'string', alias: 'b' }
};

const ALIASES = {};
Object.keys(FLAG_DEFINITIONS).forEach((name) => {
  const alias = FLAG_DEFINITIONS[name].alias;
  if (alias) ALIASES[alias] = name;
});

function camelCase(name) {
  return name.replace(/-([a-z0-9])/g, (_, character) =>
    character.toUpperCase()
  );
}

function parseBoolean(value) {
  return value !== 'false' && value !== '0';
}

function isNegativeNumber(value) {
  return /^-?\d+(\.\d+)?$/.test(value);
}

function parseCli(argv) {
  const input = [];
  const flags = {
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

      const definition = FLAG_DEFINITIONS[rawName];
      const canonical = definition ? rawName : camelCase(rawName);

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
          if (
            next !== undefined &&
            (!next.startsWith('-') ||
              (definition.type === 'number' && isNegativeNumber(next)))
          ) {
            value = next;
            i += 1;
          } else {
            value = '';
          }
        }
        flags[canonical] =
          definition.type === 'number'
            ? value === ''
              ? NaN
              : Number(value)
            : value;
        i += 1;
        continue;
      }

      let value = inlineValue;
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
        let value;
        if (j + 1 < body.length) {
          value = body.slice(j + 1);
          j = body.length;
        } else {
          const next = argv[i + 1];
          if (
            next !== undefined &&
            (!next.startsWith('-') ||
              (definition.type === 'number' && isNegativeNumber(next)))
          ) {
            value = next;
            i += 1;
          } else {
            value = '';
          }
        }
        flags[canonical] =
          definition.type === 'number'
            ? value === ''
              ? NaN
              : Number(value)
            : value;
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

module.exports = parseCli;
