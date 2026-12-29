'use strict';

import fs from 'fs';
import path from 'path';
import stripAnsi from 'strip-ansi';
import { execSync } from 'child_process';

// Read the output of batfish --help and write it to a doc.
const repositoryRoot = path.resolve(__dirname, '../../..');
const output = execSync(
  `"${process.execPath}" "${path.join(
    repositoryRoot,
    'bin/batfish.js'
  )}" --help`
).toString();

const tidyOutput = stripAnsi(
  output.replace(/\n[ ]{2}/g, '\n').replace(/(^\r?\n+|\r?\n+$)/g, '')
);

const docs = `# The Batfish CLI

The following is output by \`batfish --help\`:

\`\`\`
${tidyOutput}
\`\`\`
`;

fs.writeFileSync(path.join(repositoryRoot, 'docs/cli.md'), docs);
